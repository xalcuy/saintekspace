const mysql = require('mysql2/promise'), crypto = require('crypto');
let pool;
const db = () => pool || (pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: +process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'saintekspace',
  connectionLimit: 3,
  dateStrings: true,
  ssl: process.env.DB_SSL
    ? (process.env.DB_CA ? { ca: process.env.DB_CA.replace(/\\n/g, '\n') } : { rejectUnauthorized: false })
    : undefined
}));
const q = async (s, a = []) => (await db().query(s, a))[0];
const out = (d, s = 200) => ({ statusCode: s, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
const SEC = process.env.SECRET || 'dev-secret', sha = s => crypto.createHash('sha256').update(s).digest('hex');
const mac = b => crypto.createHmac('sha256', SEC).update(b).digest('base64url');
const sign = o => { const b = Buffer.from(JSON.stringify(o)).toString('base64url'); return b + '.' + mac(b); };
const verify = t => {
  const [b, s] = (t || '').split('.');
  if (!b || s !== mac(b)) return;
  const o = JSON.parse(Buffer.from(b, 'base64url'));
  return o.exp > Date.now() ? o : undefined;
};

class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Cek bentrok otomatis: jadwal kuliah + pengajuan lain (ruangan), stok periode (barang)
async function bentrok(b, excl = 0, checkPastDate = true) {
  const [a] = await q(`SELECT a.*,k.jenis FROM aset a JOIN kategori k ON k.id=a.id_kategori WHERE a.id=?`, [b.aset]);
  if (!a || a.status !== 'Tersedia') return 'Aset tidak tersedia';
  if (checkPastDate && b.tgl < new Date().toISOString().slice(0, 10)) return 'Tanggal sudah lewat';
  if (a.jenis === 'ruangan') {
    if (!b.jam_selesai || b.jam_mulai >= b.jam_selesai) return 'Jam selesai harus setelah jam mulai';
    if (+b.jumlah > a.kapasitas) return `Jumlah peserta melebihi kapasitas (${a.kapasitas})`;
    const k = await q(`SELECT matkul FROM jadwal_kuliah WHERE id_aset=? AND hari=WEEKDAY(?)+1 AND mulai<? AND ?<selesai`, [a.id, b.tgl, b.jam_selesai, b.jam_mulai]);
    if (k.length) return 'Bentrok dengan jadwal kuliah: ' + k[0].matkul;
    const t = await q(`SELECT id FROM transaksi WHERE id_aset=? AND tgl=? AND status IN('Menunggu','Disetujui') AND id<>? AND jam_mulai<? AND ?<jam_selesai`, [a.id, b.tgl, excl, b.jam_selesai, b.jam_mulai]);
    if (t.length) return 'Bentrok dengan pengajuan lain pada waktu yang sama';
  } else {
    if (!b.tgl_kembali || b.tgl_kembali < b.tgl) return 'Tanggal kembali tidak valid';
    const [u] = await q(`SELECT COALESCE(SUM(jumlah),0) n FROM transaksi WHERE id_aset=? AND status IN('Menunggu','Disetujui') AND id<>? AND tgl<=? AND tgl_kembali>=?`, [a.id, excl, b.tgl_kembali, b.tgl]);
    if (+u.n + +b.jumlah > a.stok || b.jumlah < 1) return `Stok tidak cukup (sisa ${a.stok - u.n} unit pada periode itu)`;
  }
}

exports.handler = async (e) => {
  const m = e.httpMethod;
  const cleanPath = (e.path || '').replace(/^.*\/(api|\.netlify\/functions\/api)\//, '').replace(/\/$/, '');
  const [p, id] = cleanPath.split('/');
  const qs = e.queryStringParameters || {};
  let b = {};
  if (e.body) {
    try { b = JSON.parse(e.body); } catch { return out({ error: 'Format JSON tidak valid' }, 400); }
  }

  try {
    if (m === 'POST' && p === 'login') {
      const [r] = await q(`SELECT id,nama,role,username,prodi FROM users WHERE username=? AND password=?`, [b.username, sha(b.password || '')]);
      if (!r) throw new AppError('Username atau password salah', 400);
      return out({ token: sign({ id: r.id, role: r.role, exp: Date.now() + 864e5 }), user: r });
    }

    const u = verify((e.headers.authorization || '').slice(7));
    if (!u) return out({ error: 'Silakan login kembali' }, 401);
    const only = (...r) => { if (!r.includes(u.role)) throw new AppError('Anda tidak punya hak akses', 403); };

    if (m === 'GET' && p === 'aset') {
      return out(await q(
        `SELECT a.*,g.nama gedung,k.nama kategori,k.jenis FROM aset a JOIN gedung g ON g.id=a.id_gedung JOIN kategori k ON k.id=a.id_kategori ORDER BY k.jenis,a.id`
      ));
    }

    if (m === 'POST' && p === 'aset') {
      only('admin');
      if (!(b.nama || '').trim() || !b.id_gedung || !b.id_kategori) {
        throw new AppError('Nama aset, gedung, dan kategori wajib diisi', 400);
      }
      const kode = (b.kode || '').trim() || `AST-${Date.now().toString().slice(-6)}`;
      try {
        const [res] = await db().query(
          `INSERT INTO aset(kode,nama,id_gedung,id_kategori,kapasitas,stok,status,kondisi,gambar) VALUES(?,?,?,?,?,?,?,?,?)`,
          [
            kode,
            b.nama.trim(),
            +b.id_gedung,
            +b.id_kategori,
            b.kapasitas ?? null,
            b.stok ?? 1,
            b.status || 'Tersedia',
            b.kondisi || 'Baik',
            b.gambar || null
          ]
        );
        return out({ ok: 1, id: res.insertId, kode }, 201);
      } catch (err) {
        if (err && err.code === 'ER_BAD_FIELD_ERROR') {
          const [res] = await db().query(
            `INSERT INTO aset(kode,nama,id_gedung,id_kategori,kapasitas,stok,status,kondisi) VALUES(?,?,?,?,?,?,?,?)`,
            [
              kode,
              b.nama.trim(),
              +b.id_gedung,
              +b.id_kategori,
              b.kapasitas ?? null,
              b.stok ?? 1,
              b.status || 'Tersedia',
              b.kondisi || 'Baik'
            ]
          );
          return out({ ok: 1, id: res.insertId, kode }, 201);
        }
        throw err;
      }
    }

    if (m === 'PUT' && p === 'aset') {
      only('admin');
      await q(`UPDATE aset SET stok=?,status=?,kondisi=? WHERE id=?`, [b.stok, b.status, b.kondisi, id]);
      return out({ ok: 1 });
    }

    if (m === 'GET' && p === 'jadwal') {
      const asetId = qs.aset || qs.id_aset;
      const tgl = qs.tgl || new Date().toISOString().slice(0, 10);
      if (!asetId) return out({ kuliah: [], pengajuan: [] });
      return out({
        kuliah: await q(
          `SELECT TIME_FORMAT(mulai,'%H:%i') mulai,TIME_FORMAT(selesai,'%H:%i') selesai,matkul FROM jadwal_kuliah WHERE id_aset=? AND hari=WEEKDAY(?)+1`,
          [asetId, tgl]
        ),
        pengajuan: await q(
          `SELECT TIME_FORMAT(jam_mulai,'%H:%i') mulai,TIME_FORMAT(jam_selesai,'%H:%i') selesai,status FROM transaksi WHERE id_aset=? AND tgl=? AND status IN('Menunggu','Disetujui')`,
          [asetId, tgl]
        )
      });
    }

    if (m === 'GET' && p === 'transaksi') {
      await q(`UPDATE transaksi t JOIN aset a ON a.id=t.id_aset JOIN kategori k ON k.id=a.id_kategori SET t.status='Selesai' WHERE k.jenis='ruangan' AND t.status='Disetujui' AND TIMESTAMP(t.tgl,t.jam_selesai)<NOW()`);
      return out(await q(
        `SELECT t.*,TIME_FORMAT(t.jam_mulai,'%H:%i') jm,TIME_FORMAT(t.jam_selesai,'%H:%i') js,a.nama aset,k.jenis,us.nama pemohon,pg.kondisi kondisi_kembali
         FROM transaksi t JOIN aset a ON a.id=t.id_aset JOIN kategori k ON k.id=a.id_kategori JOIN users us ON us.id=t.id_user LEFT JOIN pengembalian pg ON pg.id_transaksi=t.id
         ${u.role === 'peminjam' ? 'WHERE t.id_user=' + +u.id : ''} ORDER BY t.tgl DESC,t.id DESC LIMIT 200`
      ));
    }

    if (m === 'POST' && p === 'transaksi') {
      only('peminjam', 'admin');
      if (!b.aset || !b.tgl || !b.jam_mulai || !(b.keperluan || '').trim()) throw new AppError('Lengkapi semua isian wajib', 400);
      const err = await bentrok(b, 0, true);
      if (err) throw new AppError(err, 400);
      await q(
        `INSERT INTO transaksi(id_user,id_aset,tgl,tgl_kembali,jam_mulai,jam_selesai,jumlah,keperluan)VALUES(?,?,?,?,?,?,?,?)`,
        [u.id, b.aset, b.tgl, b.tgl_kembali || null, b.jam_mulai, b.jam_selesai || null, b.jumlah || 1, b.keperluan.trim()]
      );
      return out({ ok: 1 }, 201);
    }

    if (m === 'PUT' && p === 'transaksi') {
      only('admin');
      if (!['Disetujui', 'Ditolak'].includes(b.status)) throw new AppError('Status tidak valid', 400);
      if (b.status === 'Ditolak' && !(b.catatan || '').trim()) throw new AppError('Penolakan wajib disertai catatan', 400);
      const [t] = await q(`SELECT * FROM transaksi WHERE id=?`, [id]);
      if (!t || t.status !== 'Menunggu') throw new AppError('Pengajuan sudah diproses', 400);
      if (b.status === 'Disetujui') {
        const err = await bentrok({
          aset: t.id_aset,
          tgl: t.tgl,
          tgl_kembali: t.tgl_kembali,
          jam_mulai: t.jam_mulai?.slice(0, 5),
          jam_selesai: t.jam_selesai?.slice(0, 5),
          jumlah: t.jumlah
        }, t.id, false);
        if (err) throw new AppError(err, 400);
      }
      await q(`UPDATE transaksi SET status=?,catatan=? WHERE id=?`, [b.status, b.catatan || null, id]);
      return out({ ok: 1 });
    }

    if (m === 'POST' && p === 'pengembalian') {
      only('admin');
      if (!(b.kondisi || '').trim()) throw new AppError('Kondisi pengembalian wajib diisi', 400);
      const [t] = await q(`SELECT t.id FROM transaksi t JOIN aset a ON a.id=t.id_aset JOIN kategori k ON k.id=a.id_kategori WHERE t.id=? AND t.status='Disetujui' AND k.jenis='barang'`, [id]);
      if (!t) throw new AppError('Hanya peminjaman barang berstatus Disetujui yang dapat dikembalikan', 400);
      await q(`INSERT INTO pengembalian(id_transaksi,kondisi,catatan)VALUES(?,?,?)`, [id, b.kondisi.trim(), b.catatan || null]);
      await q(`UPDATE transaksi SET status='Selesai' WHERE id=?`, [id]);
      return out({ ok: 1 }, 201);
    }

    if (m === 'GET' && p === 'kalender') {
      const bulan = qs.bulan || new Date().toISOString().slice(0, 7);
      return out(await q(
        `SELECT t.id,t.tgl,t.tgl_kembali,TIME_FORMAT(t.jam_mulai,'%H:%i') jm,TIME_FORMAT(t.jam_selesai,'%H:%i') js,t.keperluan,a.nama aset,k.jenis,us.nama pemohon
         FROM transaksi t JOIN aset a ON a.id=t.id_aset JOIN kategori k ON k.id=a.id_kategori JOIN users us ON us.id=t.id_user
         WHERE t.status IN('Disetujui','Selesai') AND DATE_FORMAT(t.tgl,'%Y-%m')=? ORDER BY t.tgl,t.jam_mulai`,
        [bulan]
      ));
    }

    if (m === 'GET' && p === 'laporan') {
      only('admin', 'pimpinan');
      return out({
        gedung: await q(`SELECT g.nama n,COUNT(*) v FROM transaksi t JOIN aset a ON a.id=t.id_aset JOIN gedung g ON g.id=a.id_gedung WHERE t.status IN('Disetujui','Selesai') GROUP BY g.nama ORDER BY v DESC`),
        aset: await q(`SELECT a.nama n,COUNT(*) v FROM transaksi t JOIN aset a ON a.id=t.id_aset WHERE t.status IN('Disetujui','Selesai') GROUP BY a.nama ORDER BY v DESC LIMIT 6`),
        status: await q(`SELECT status n,COUNT(*) v FROM transaksi GROUP BY status`),
        bulan: await q(`SELECT DATE_FORMAT(tgl,'%Y-%m') n,COUNT(*) v FROM transaksi GROUP BY n ORDER BY n DESC LIMIT 6`),
        kondisi: await q(`SELECT kondisi n,COUNT(*) v FROM pengembalian GROUP BY kondisi`)
      });
    }

    return out({ error: 'Rute tidak ditemukan' }, 404);
  } catch (err) {
    if (err instanceof AppError) return out({ error: err.message }, err.status);
    console.error('API Error:', err);
    return out({ error: err.message || 'Kesalahan server' }, 500);
  }
};
