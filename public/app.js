const $ = s => document.querySelector(s), rp = n => n;
let U = JSON.parse(localStorage.u || 'null'), T = localStorage.t || '', ASET = [], cm = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
const NAV = { peminjam: [['dashboard', 'Dashboard'], ['ruangan', 'Booking Ruangan'], ['barang', 'Peminjaman Barang'], ['kalender', 'Kalender'], ['riwayat', 'Riwayat']],
  admin: [['dashboard', 'Dashboard'], ['validasi', 'Validasi & Pengembalian'], ['aset', 'Kelola Aset'], ['kalender', 'Kalender'], ['laporan', 'Laporan']],
  pimpinan: [['dashboard', 'Dashboard'], ['kalender', 'Kalender'], ['laporan', 'Laporan']] };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fd = d => d ? new Date(d + 'T00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
async function api(u, o = {}) {
  const r = await fetch('/api/' + u, { method: o.m || 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + T }, body: o.b && JSON.stringify(o.b) });
  const d = await r.json(); if (r.status === 401 && T) logout(); if (!r.ok) throw Error(d.error || 'Terjadi kesalahan'); return d;
}
const toast = (t, err) => { const e = $('#toast'); e.textContent = t; e.className = 'on' + (err ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => e.className = '', 3200); };
const act = f => async (...a) => { try { await f(...a); } catch (e) { toast(e.message, 1); } };
const logout = () => { U = null; T = ''; localStorage.clear(); location.hash = '#/'; route(); };
function ask(title, fields, ok) {
  $('#dlg').innerHTML = `<form method="dialog"><h3>${title}</h3>${fields}<div class="row"><button class="ghost" value="x">Batal</button><button id="okb" value="y">Simpan</button></div></form>`;
  $('#dlg').showModal(); $('#okb').onclick = act(async ev => { ev.preventDefault(); await ok(); $('#dlg').close(); });
}

/* ---------- router ---------- */
async function route() {
  const h = location.hash.slice(2);
  if (!U) return h === 'masuk' ? login() : landing();
  if (!ASET.length) try { ASET = await api('aset'); } catch (e) { return; }
  const pg = NAV[U.role].some(x => x[0] === h) ? h : 'dashboard';
  $('#root').innerHTML = `<div class="app"><aside class="sb"><div class="logo">Saintek<b>Space</b></div><small>MENU</small>${NAV[U.role].map(([k, l]) => `<a href="#/${k}" class="${k === pg ? 'on' : ''}">${l}</a>`).join('')}
  <div class="me"><b>${esc(U.nama)}</b><span class="mut">${U.role === 'admin' ? 'Admin Sarana Fakultas' : U.role === 'pimpinan' ? 'Pimpinan' : 'Peminjam'}</span><br><button class="ghost sm" style="margin-top:.5rem" onclick="logout()">Keluar</button></div></aside><main id="pg"></main></div>`;
  act(PAGES[pg])();
}
window.onhashchange = route;

/* ---------- landing & login ---------- */
function landing() {
  $('#root').innerHTML = `<div class="land"><div class="lnav"><span>Saintek<b>Space</b></span><button onclick="location.hash='#/masuk'">Masuk</button></div>
  <section class="lhero"><div><h1>Saintek<b>Space</b></h1><p>Satu platform untuk booking ruangan dan peminjaman barang di Fakultas Sains dan Teknologi UIN Walisongo Semarang. Tanpa bentrok jadwal, tanpa kertas.</p>
  <div class="cta"><button onclick="location.hash='#/masuk'">Mulai Sekarang</button><button class="ghost" onclick="document.querySelector('.feats').scrollIntoView({behavior:'smooth'})">Pelajari Lebih Lanjut</button></div></div>
  <div class="stack"><div class="chip"><small>Ruang Kelas 2.6</small><span class="dot"></span>Slot 10:00–12:00 kosong</div><div class="chip"><small>Pengajuan #128</small><span class="dot w"></span>Menunggu validasi admin</div><div class="chip"><small>Senin 08:00</small><span class="dot b"></span>Bentrok jadwal kuliah terdeteksi</div></div></section>
  <section class="feats"><div><b>Cek bentrok otomatis</b><span>Dibandingkan dengan jadwal kuliah dan pengajuan lain.</span></div><div><b>Persetujuan transparan</b><span>Status Menunggu, Disetujui, Ditolak, Selesai.</span></div><div><b>Pengembalian tercatat</b><span>Kondisi barang baik atau rusak tersimpan.</span></div><div><b>Laporan untuk pimpinan</b><span>Rekap per gedung, aset, dan periode.</span></div></section></div>`;
}
function login() {
  $('#root').innerHTML = `<div class="lg"><div class="lgc"><form id="lf"><div class="logo" style="padding:0">Saintek<b>Space</b></div><h2>Selamat Datang!</h2><span class="mut">Silakan masuk ke akun Anda untuk melanjutkan</span>
  <div><label for="un">Username</label><input id="un" autocomplete="username" required></div><div><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" required></div>
  <button>Masuk</button><a href="#/" class="mut">← Kembali ke beranda</a></form><div class="lgs"><b style="font-size:1.3rem">Fasilitas kampus lebih mudah diakses untuk semua.</b>
  <small>Akun demo (password <code>saintek123</code>):<br>Peminjam <code>maha1</code> · Admin <code>petu1</code> · Pimpinan <code>dekan1</code></small></div></div></div>`;
  $('#lf').onsubmit = act(async e => { e.preventDefault(); const r = await api('login', { m: 'POST', b: { username: $('#un').value.trim(), password: $('#pw').value } });
    U = r.user; T = r.token; localStorage.u = JSON.stringify(U); localStorage.t = T; location.hash = '#/dashboard'; route(); });
}

/* ---------- helpers ---------- */
const tag = s => `<span class="tag ${s}">${s}</span>`;
const head = (t, s) => `<h2 class="t">${t}</h2><p class="s">${s}</p>`;
const bars = a => { const mx = Math.max(...a.map(x => +x.v), 1); setTimeout(() => document.querySelectorAll('[data-w]').forEach(e => e.style.width = e.dataset.w + '%'), 50);
  return a.map(x => `<div class="hb"><span>${esc(x.n)}</span><div><i data-w="${x.v / mx * 100}"></i></div><b>${x.v}</b></div>`).join('') || '<span class="mut">Belum ada data</span>'; };
const waktu = t => t.jenis === 'ruangan' ? `${fd(t.tgl)}<br><span class="mut">${t.jm}–${t.js} · ${t.jumlah} orang</span>` : `${fd(t.tgl)} → ${fd(t.tgl_kembali)}<br><span class="mut">ambil ${t.jm} · ${t.jumlah} unit</span>`;

const PAGES = {
  async dashboard() {
    const t = await api('transaksi'), n = s => t.filter(x => x.status === s).length, a = U.role !== 'peminjam';
    const sd = t.filter(x => x.status === 'Disetujui').slice(0, 4);
    $('#pg').innerHTML = head('Halo, ' + esc(U.nama.split(' ')[0]) + ' 👋', 'Ringkasan aktivitas peminjaman fasilitas Fakultas Sains dan Teknologi.') +
      `<div class="kpis"><div class="kpi"><b>${t.filter(x => x.jenis === 'ruangan').length}</b><span>Booking ruangan</span></div><div class="kpi"><b>${t.filter(x => x.jenis === 'barang').length}</b><span>Peminjaman barang</span></div>
      <div class="kpi"><b>${n('Menunggu')}</b><span>${a ? 'Menunggu validasi' : 'Menunggu keputusan'}</span></div><div class="kpi"><b>${n('Disetujui')}</b><span>Disetujui (aktif)</span></div></div>
      <div class="box"><h3 style="margin-bottom:.6rem">Agenda disetujui terdekat</h3>${sd.length ? sd.map(x => `<div class="row" style="padding:.5rem 0;border-top:1px solid var(--line)"><span><b>${esc(x.aset)}</b> <span class="mut">· ${esc(x.keperluan)}</span></span><span>${waktu(x)}</span></div>`).join('') : '<span class="mut">Belum ada agenda.</span>'}</div>`;
  },
  ruangan: () => formPage('ruangan'), barang: () => formPage('barang'),
  async riwayat() { const t = await api('transaksi'); $('#pg').innerHTML = head('Riwayat pengajuan', 'Semua booking dan peminjaman yang pernah Anda ajukan.') + tabel(t); },
  async validasi() { const t = await api('transaksi'); $('#pg').innerHTML = head('Validasi & pengembalian', 'Setujui atau tolak pengajuan, lalu catat pengembalian barang.') + tabel(t, true); },
  async aset() { ASET = await api('aset');
    $('#pg').innerHTML = head('Kelola aset', 'Ubah stok, status, dan kondisi ruangan atau barang.') + `<div class="wrap"><table class="tbl"><tr><th>Kode</th><th>Nama</th><th>Gedung</th><th>Stok</th><th>Kondisi</th><th>Status</th><th></th></tr>${ASET.map(a => `<tr><td>${a.kode}</td><td>${esc(a.nama)}</td><td>${esc(a.gedung)}</td>
    <td><input id="s${a.id}" type="number" min="0" value="${a.stok}" style="width:70px"></td><td><select id="k${a.id}">${['Baik', 'Perlu Cek', 'Rusak'].map(s => `<option ${s === a.kondisi ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
    <td><select id="t${a.id}">${['Tersedia', 'Perawatan', 'Nonaktif'].map(s => `<option ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td><td><button class="sm" onclick="simpanAset(${a.id})">Simpan</button></td></tr>`).join('')}</table></div>`; },
  async kalender() {
    const ym = cm.getFullYear() + '-' + String(cm.getMonth() + 1).padStart(2, '0'), ev = await api('kalender?bulan=' + ym), first = (cm.getDay() + 6) % 7, days = new Date(cm.getFullYear(), cm.getMonth() + 1, 0).getDate();
    let cells = '<i>Sen</i><i>Sel</i><i>Rab</i><i>Kam</i><i>Jum</i><i>Sab</i><i>Min</i>' + '<div></div>'.repeat(first);
    for (let d = 1; d <= days; d++) { const k = ym + '-' + String(d).padStart(2, '0'), e = ev.filter(x => x.tgl === k);
      cells += `<div class="cd" onclick="hari('${k}')" data-d="${k}"><b>${d}</b>${e.slice(0, 2).map(x => `<em>${esc(x.aset)}</em>`).join('')}${e.length > 2 ? `<span class="mut">+${e.length - 2}</span>` : ''}</div>`; }
    window.EV = ev;
    $('#pg').innerHTML = head('Kalender jadwal', 'Booking dan peminjaman yang sudah disetujui.') + `<div class="row" style="margin-bottom:.8rem"><button class="ghost sm" onclick="bulan(-1)">←</button><b>${cm.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</b><button class="ghost sm" onclick="bulan(1)">→</button></div><div class="cal">${cells}</div><div class="box" id="hr" style="margin-top:1rem"><span class="mut">Pilih tanggal untuk melihat detail.</span></div>`;
  },
  async laporan() { const d = await api('laporan');
    $('#pg').innerHTML = head('Laporan penggunaan fasilitas', 'Rekap pengajuan yang disetujui dan selesai.') + `<div class="two"><div class="box"><h3>Per gedung</h3>${bars(d.gedung)}</div><div class="box"><h3>Aset terpopuler</h3>${bars(d.aset)}</div>
    <div class="box"><h3>Pengajuan per status</h3>${bars(d.status)}</div><div class="box"><h3>Pengajuan per bulan</h3>${bars(d.bulan)}<h3 style="margin-top:1rem">Kondisi pengembalian</h3>${bars(d.kondisi)}</div></div>`; }
};
const bulan = d => { cm = new Date(cm.getFullYear(), cm.getMonth() + d, 1); PAGES.kalender(); };
const hari = k => { document.querySelectorAll('.cd').forEach(c => c.classList.toggle('on', c.dataset.d === k)); const e = EV.filter(x => x.tgl === k);
  $('#hr').innerHTML = `<b>${fd(k)}</b>` + (e.map(x => `<div class="row" style="padding:.5rem 0;border-top:1px solid var(--line)"><span><b>${esc(x.aset)}</b> · ${esc(x.keperluan)}<br><span class="mut">${esc(x.pemohon)}</span></span><span>${x.jenis === 'ruangan' ? x.jm + '–' + x.js : 'ambil ' + x.jm}</span></div>`).join('') || '<br><span class="mut">Tidak ada agenda.</span>'); };

/* ---------- tabel pengajuan ---------- */
function tabel(t, adm) {
  if (!t.length) return '<div class="empty">Belum ada pengajuan.</div>';
  return `<div class="wrap"><table class="tbl"><tr><th>Aset</th>${adm ? '<th>Pemohon</th>' : ''}<th>Waktu</th><th>Keperluan</th><th>Status</th>${adm ? '<th>Aksi</th>' : '<th>Catatan</th>'}</tr>${t.map(x => `<tr><td><b>${esc(x.aset)}</b></td>${adm ? `<td>${esc(x.pemohon)}</td>` : ''}<td>${waktu(x)}</td><td>${esc(x.keperluan)}</td>
  <td>${tag(x.status)}${x.kondisi_kembali ? `<br><span class="mut">Kembali: ${x.kondisi_kembali}</span>` : ''}</td>
  <td>${adm ? (x.status === 'Menunggu' ? `<button class="sm ok" onclick="putus(${x.id},'Disetujui')">Setujui</button> <button class="sm bad" onclick="putus(${x.id},'Ditolak')">Tolak</button>` : x.status === 'Disetujui' && x.jenis === 'barang' ? `<button class="sm" onclick="kembali(${x.id})">Catat pengembalian</button>` : esc(x.catatan || '')) : esc(x.catatan || '–')}</td></tr>`).join('')}</table></div>`;
}
const putus = (id, status) => status === 'Disetujui' ? act(async () => { await api('transaksi/' + id, { m: 'PUT', b: { status } }); toast('Pengajuan disetujui'); PAGES.validasi(); })()
  : ask('Tolak pengajuan', '<div><label>Catatan penolakan</label><textarea id="ct" rows="3"></textarea></div>', async () => { await api('transaksi/' + id, { m: 'PUT', b: { status, catatan: $('#ct').value } }); toast('Pengajuan ditolak'); PAGES.validasi(); });
const kembali = id => ask('Catat pengembalian barang', '<div><label>Kondisi barang</label><select id="kd"><option>Baik</option><option>Rusak</option></select></div><div><label>Catatan</label><input id="ct"></div>',
  async () => { await api('pengembalian/' + id, { m: 'POST', b: { kondisi: $('#kd').value, catatan: $('#ct').value } }); toast('Pengembalian tercatat, status Selesai'); PAGES.validasi(); });
const simpanAset = act(async id => { await api('aset/' + id, { m: 'PUT', b: { stok: $('#s' + id).value, kondisi: $('#k' + id).value, status: $('#t' + id).value } }); ASET = await api('aset'); toast('Aset disimpan'); });

/* ---------- form booking / peminjaman ---------- */
function formPage(j) {
  const L = ASET.filter(a => a.jenis === j && a.status === 'Tersedia'), r = j === 'ruangan', today = new Date().toISOString().slice(0, 10);
  $('#pg').innerHTML = head(r ? 'Booking ruangan' : 'Peminjaman barang', r ? 'Pilih ruangan dan tanggal, lihat slot terpakai, lalu ajukan.' : 'Pilih barang, jumlah, dan periode peminjaman.') + `<div class="box"><div class="form">
  <div><label>${r ? 'Ruangan' : 'Barang'}</label><select id="a">${L.map(a => `<option value="${a.id}">${esc(a.nama)} — ${esc(a.gedung)} (${r ? 'kap. ' + a.kapasitas : 'stok ' + a.stok})</option>`).join('')}</select></div>
  <div><label>${r ? 'Tanggal penggunaan' : 'Tanggal pinjam'}</label><input id="d" type="date" min="${today}" value="${today}"></div>
  ${r ? '<div><label>Jam mulai</label><input id="m" type="time" value="10:00"></div><div><label>Jam selesai</label><input id="e" type="time" value="12:00"></div><div><label>Jumlah peserta</label><input id="n" type="number" min="1" value="20"></div>'
    : '<div><label>Tanggal kembali</label><input id="k" type="date" min="' + today + '" value="' + today + '"></div><div><label>Jam pengambilan</label><input id="m" type="time" value="08:00"></div><div><label>Jumlah unit</label><input id="n" type="number" min="1" value="1"></div>'}
  <div style="grid-column:1/-1"><label>${r ? 'Nama kegiatan / keperluan' : 'Keperluan'}</label><input id="p" placeholder="Contoh: Seminar, perkuliahan, presentasi"></div></div>
  ${r ? '<label>Slot terpakai pada tanggal ini</label><div class="slots" id="sl"></div>' : ''}<button id="go">Kirim pengajuan</button></div>`;
  const sl = act(async () => { if (!r) return; const d = await api(`jadwal?aset=${$('#a').value}&tgl=${$('#d').value}`);
    $('#sl').innerHTML = d.kuliah.map(x => `<span class="slot">${x.mulai}–${x.selesai} Kuliah: ${esc(x.matkul)}</span>`).concat(d.pengajuan.map(x => `<span class="slot">${x.mulai}–${x.selesai} Pengajuan ${x.status}</span>`)).join('') || '<span class="slot f">Seluruh hari kosong</span>'; });
  ['a', 'd'].forEach(i => $('#' + i).onchange = sl); sl();
  $('#go').onclick = act(async () => { await api('transaksi', { m: 'POST', b: { aset: $('#a').value, tgl: $('#d').value, tgl_kembali: r ? null : $('#k').value, jam_mulai: $('#m').value, jam_selesai: r ? $('#e').value : null, jumlah: $('#n').value, keperluan: $('#p').value } });
    toast('Pengajuan terkirim, menunggu validasi admin'); location.hash = '#/riwayat'; });
}
route();
