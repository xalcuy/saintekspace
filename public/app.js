(() => {
  const root = document.getElementById('root');
  const dlg = document.getElementById('dlg');
  const toastEl = document.getElementById('toast');

  const state = {
    token: localStorage.getItem('ss_token') || '',
    user: JSON.parse(localStorage.getItem('ss_user') || 'null'),
    aset: [],
    transaksi: [],
    jadwal: { kuliah: [], pengajuan: [] },
    kalender: [],
    laporan: null,
    selectedDate: new Date().toISOString().slice(0, 10),
    selectedMonth: new Date().toISOString().slice(0, 7)
  };

  let toastTimer;
  const toast = (msg, isErr = false) => {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = isErr ? 'err on' : 'on';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.className = ''; }, 3200);
  };

  const esc = (s = '') =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Gambar bawaan kelas & kamera (bisa diganti URL/path gambar di folder public/)
  const assetImg = (a = {}) => {
    if (a.gambar) return esc(a.gambar);
    const isKamera = /kamera|camera|dslr|mirrorless|lensa|barang/i.test(`${a.nama || ''} ${a.kategori || ''} ${a.jenis || ''}`);
    const svg = isKamera
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="260" viewBox="0 0 480 260"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#081748"/><stop offset="100%" stop-color="#2563eb"/></linearGradient></defs><rect width="480" height="260" rx="14" fill="url(#bg)"/><rect x="140" y="76" width="200" height="122" rx="18" fill="#ffffff" fill-opacity=".14" stroke="#93c5fd" stroke-width="2"/><rect x="188" y="54" width="84" height="26" rx="8" fill="#60a5fa"/><circle cx="240" cy="138" r="40" fill="#081748" stroke="#60a5fa" stroke-width="6"/><circle cx="240" cy="138" r="18" fill="#60a5fa"/><circle cx="308" cy="102" r="7" fill="#4ade80"/><text x="240" y="232" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="16" font-weight="800" fill="#e2e8f0">KAMERA &amp; PERALATAN</text></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="260" viewBox="0 0 480 260"><defs><linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0e2a85"/><stop offset="100%" stop-color="#1d4ed8"/></linearGradient></defs><rect width="480" height="260" rx="14" fill="url(#bg2)"/><rect x="86" y="52" width="308" height="132" rx="14" fill="#ffffff" fill-opacity=".14" stroke="#93c5fd" stroke-width="2"/><rect x="116" y="78" width="146" height="14" rx="6" fill="#60a5fa"/><rect x="116" y="106" width="228" height="10" rx="5" fill="#dbeafe" fill-opacity=".75"/><rect x="116" y="128" width="184" height="10" rx="5" fill="#dbeafe" fill-opacity=".55"/><rect x="116" y="152" width="90" height="14" rx="7" fill="#22c55e"/><text x="240" y="226" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="16" font-weight="800" fill="#e2e8f0">RUANG KELAS FST</text></svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  };

  const api = async (path, opts = {}) => {
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const res = await fetch(`/api/${path.replace(/^\/+/, '')}`, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && !path.startsWith('login')) {
        state.token = '';
        state.user = null;
        localStorage.removeItem('ss_token');
        localStorage.removeItem('ss_user');
        location.hash = '#/masuk';
      }
      throw new Error(data.error || `Gagal (${res.status})`);
    }
    return data;
  };

  const getRoute = () => {
    const h = location.hash || (state.token ? '#/dashboard' : '#/');
    return h.replace(/^#/, '').split('?')[0] || '/';
  };

  const loadData = async () => {
    const r = getRoute();
    if (r === '/' || r === '/masuk') return;
    if (!state.token) {
      location.hash = '#/masuk';
      return;
    }
    state.aset = await api('aset');
    if (r === '/ruangan') {
      const rooms = state.aset.filter(a => a.jenis === 'ruangan');
      const asetId = document.getElementById('r-aset')?.value || rooms[0]?.id;
      const tgl = document.getElementById('r-tgl')?.value || state.selectedDate;
      state.selectedDate = tgl;
      if (asetId) {
        state.jadwal = await api(`jadwal?aset=${encodeURIComponent(asetId)}&tgl=${encodeURIComponent(tgl)}`);
      }
    } else if (r === '/transaksi' || r === '/dashboard') {
      state.transaksi = await api('transaksi');
    } else if (r === '/kalender') {
      const bln = document.getElementById('k-bln')?.value || state.selectedMonth;
      state.selectedMonth = bln;
      state.kalender = await api(`kalender?bulan=${encodeURIComponent(bln)}`);
    } else if (r === '/laporan' && ['admin', 'pimpinan'].includes(state.user?.role)) {
      state.laporan = await api('laporan');
    }
  };

  const renderLanding = () => `
    <div class="land">
      <header class="lnav">
        <div>Saintek<b>Space</b></div>
        <div style="display:flex;gap:.6rem;">
          <a href="#/masuk"><button class="ghost sm">Masuk</button></a>
        </div>
      </header>
      <section class="lhero">
        <div>
          <h1>Ruang &amp; Alat<br><b>FST</b> Tanpa Ribet.</h1>
          <p>Booking ruangan kuliah dan peminjaman barang/kamera Fakultas Sains dan Teknologi UIN Walisongo Semarang secara terjadwal.</p>
          <div class="cta">
            <a href="#/masuk"><button>Mulai Sekarang</button></a>
            <a href="#/kalender"><button class="ghost">Lihat Kalender</button></a>
          </div>
        </div>
        <div class="stack">
          <div class="chip"><small>Ruang Kelas &amp; Lab</small><div><i class="dot"></i>Jadwal kuliah otomatis terbaca</div></div>
          <div class="chip"><small>Kamera &amp; Barang</small><div><i class="dot w"></i>Cek stok &amp; periode peminjaman</div></div>
          <div class="chip"><small>Persetujuan Cepat</small><div><i class="dot"></i>Status real-time &amp; anti bentrok</div></div>
        </div>
      </section>
      <section class="feats">
        <div><b>Anti Bentrok Jadwal</b><span>Cek otomatis jadwal kuliah dan pengajuan yang sudah masuk.</span></div>
        <div><b>Katalog Visual</b><span>Lihat detail kelas, kapasitas, stok barang, dan kondisi aset.</span></div>
        <div><b>Rekap Transaksi</b><span>Pantau status pengajuan, pengembalian barang, dan laporan.</span></div>
      </section>
    </div>
  `;

  const renderLogin = () => `
    <div class="lg">
      <div class="lgc">
        <form id="f-login">
          <h2>Masuk ke Saintek<b>Space</b></h2>
          <p class="mut">Gunakan akun sivitas akademika atau petugas FST.</p>
          <div>
            <label>Username</label>
            <input name="username" required autocomplete="username" placeholder="Masukkan username" />
          </div>
          <div>
            <label>Password</label>
            <input name="password" type="password" required autocomplete="current-password" placeholder="Masukkan password" />
          </div>
          <button type="submit">Masuk</button>
          <a href="#/" class="mut" style="font-size:.85rem;">&larr; Kembali ke beranda</a>
        </form>
        <div class="lgs">
          <b>SaintekSpace FST</b>
          <small>Satu platform untuk booking ruangan dan peminjaman barang/kamera di Fakultas Sains dan Teknologi UIN Walisongo Semarang.</small>
          <small>Endpoint: <code>/api/login</code></small>
        </div>
      </div>
    </div>
  `;

  const renderSidebar = () => {
    const r = getRoute();
    const role = state.user?.role || '';
    const nav = (path, label) => `<a href="#${path}" class="${r === path ? 'on' : ''}">${label}</a>`;
    return `
      <aside class="sb">
        <div class="logo">Saintek<b>Space</b></div>
        <small>UTAMA</small>
        ${nav('/dashboard', 'Dashboard')}
        ${nav('/ruangan', 'Booking Ruangan')}
        ${nav('/barang', 'Peminjaman Barang')}
        ${nav('/kalender', 'Kalender')}
        <small>KELOLA</small>
        ${nav('/transaksi', 'Transaksi')}
        ${['admin', 'pimpinan'].includes(role) ? nav('/laporan', 'Laporan') : ''}
        <div class="me">
          <b>${esc(state.user?.nama || state.user?.username || 'Pengguna')}</b>
          <span class="mut">${esc(role || 'user')}</span>
          <div style="margin-top:.5rem;"><button type="button" class="ghost sm" id="btn-out">Keluar</button></div>
        </div>
      </aside>
    `;
  };

  const renderDashboard = () => {
    const totalAset = state.aset.length;
    const tersedia = state.aset.filter(a => a.status === 'Tersedia').length;
    const menunggu = state.transaksi.filter(t => t.status === 'Menunggu').length;
    const disetujui = state.transaksi.filter(t => t.status === 'Disetujui').length;
    return `
      <h2 class="t">Dashboard</h2>
      <p class="s">Ringkasan ketersediaan ruangan, kamera/barang, dan pengajuan terbaru.</p>
      <div class="kpis">
        <div class="kpi"><b>${totalAset}</b><span>Total Aset</span></div>
        <div class="kpi"><b>${tersedia}</b><span>Aset Tersedia</span></div>
        <div class="kpi"><b>${menunggu}</b><span>Menunggu Persetujuan</span></div>
        <div class="kpi"><b>${disetujui}</b><span>Disetujui</span></div>
      </div>
      <div class="box">
        <div class="row" style="margin-bottom:.8rem;">
          <b>Aset Terbaru</b>
          ${state.user?.role === 'admin' ? `<button type="button" class="sm" id="btn-open-add">+ Tambah Aset</button>` : ''}
        </div>
        <div class="grid">
          ${state.aset.slice(0, 6).map(a => `
            <div class="card">
              <img src="${assetImg(a)}" alt="${esc(a.nama)}" onerror="this.onerror=null;this.src='${assetImg({ jenis: a.jenis, nama: a.nama })}';" style="width:100%;height:145px;object-fit:cover;border-radius:10px;" />
              <div class="row">
                <b>${esc(a.nama)}</b>
                <span class="tag ${esc(a.status || 'Tersedia')}">${esc(a.status || 'Tersedia')}</span>
              </div>
              <small class="mut">${esc(a.gedung || '')} &bull; ${esc(a.kategori || a.jenis || '')}</small>
              <small class="mut">${a.jenis === 'ruangan' ? `Kapasitas: ${esc(a.kapasitas ?? '-')}` : `Stok: ${esc(a.stok ?? 0)}`} &bull; ${esc(a.kondisi || 'Baik')}</small>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  };

  const renderRuangan = () => {
    const rooms = state.aset.filter(a => a.jenis === 'ruangan');
    const selId = document.getElementById('r-aset')?.value || rooms[0]?.id || '';
    const selRoom = rooms.find(r => String(r.id) === String(selId)) || rooms[0];
    const tgl = document.getElementById('r-tgl')?.value || state.selectedDate;
    const isAdmin = state.user?.role === 'admin';

    return `
      <div class="row">
        <div>
          <h2 class="t">Booking Ruangan</h2>
          <p class="s">Pilih ruangan dan tanggal, lihat slot terpakai, lalu ajukan.</p>
        </div>
        ${isAdmin ? `<button type="button" class="sm" id="btn-open-add">+ Tambah Ruangan</button>` : ''}
      </div>
      <div class="box">
        ${selRoom ? `
          <div class="row" style="justify-content:flex-start;gap:1rem;margin-bottom:1rem;">
            <img src="${assetImg(selRoom)}" alt="${esc(selRoom.nama)}" onerror="this.onerror=null;this.src='${assetImg({ jenis: 'ruangan', nama: selRoom.nama })}';" style="width:220px;height:125px;object-fit:cover;border-radius:10px;" />
            <div>
              <b>${esc(selRoom.nama)}</b>
              <div class="mut">${esc(selRoom.gedung || '')} &bull; Kapasitas ${esc(selRoom.kapasitas ?? '-')} orang</div>
              <span class="tag ${esc(selRoom.status || 'Tersedia')}" style="margin-top:.35rem;">${esc(selRoom.status || 'Tersedia')}</span>
            </div>
          </div>
        ` : ''}
        <form id="f-booking" class="form">
          <div>
            <label>Ruangan</label>
            <select id="r-aset" name="aset">
              ${rooms.map(r => `<option value="${r.id}" ${String(r.id) === String(selId) ? 'selected' : ''}>${esc(r.nama)} — ${esc(r.gedung || '')}</option>`).join('')}
            </select>
          </div>
          <div>
            <label>Tanggal penggunaan</label>
            <input id="r-tgl" name="tgl" type="date" value="${esc(tgl)}" required />
          </div>
          <div>
            <label>Jam mulai</label>
            <input name="jam_mulai" type="time" value="10:00" required />
          </div>
          <div>
            <label>Jam selesai</label>
            <input name="jam_selesai" type="time" value="12:00" required />
          </div>
          <div>
            <label>Jumlah peserta</label>
            <input name="jumlah" type="number" min="1" value="20" required />
          </div>
          <div style="grid-column:1/-1;">
            <label>Nama kegiatan / keperluan</label>
            <input name="keperluan" placeholder="Contoh: Seminar, perkuliahan, presentasi" required />
          </div>
          <div style="grid-column:1/-1;">
            <label>Slot terpakai pada tanggal ini</label>
            <div class="slots">
              ${(state.jadwal.kuliah || []).map(k => `<span class="slot">Kuliah ${esc(k.mulai)}–${esc(k.selesai)} (${esc(k.matkul)})</span>`).join('')}
              ${(state.jadwal.pengajuan || []).map(p => `<span class="slot">${esc(p.mulai)}–${esc(p.selesai)} (${esc(p.status)})</span>`).join('')}
              ${!(state.jadwal.kuliah?.length || state.jadwal.pengajuan?.length) ? `<span class="slot f">Belum ada jadwal terpakai</span>` : ''}
            </div>
          </div>
          <div style="grid-column:1/-1;">
            <button type="submit">Ajukan Booking</button>
          </div>
        </form>
      </div>

      <h3 style="margin:1.4rem 0 .7rem;font-weight:800;">Daftar Ruangan</h3>
      <div class="grid">
        ${rooms.map(r => `
          <div class="card">
            <img src="${assetImg(r)}" alt="${esc(r.nama)}" onerror="this.onerror=null;this.src='${assetImg({ jenis: 'ruangan', nama: r.nama })}';" style="width:100%;height:145px;object-fit:cover;border-radius:10px;" />
            <div class="row">
              <b>${esc(r.nama)}</b>
              <span class="tag ${esc(r.status || 'Tersedia')}">${esc(r.status || 'Tersedia')}</span>
            </div>
            <small class="mut">${esc(r.gedung || '')} &bull; Kapasitas ${esc(r.kapasitas ?? '-')} orang</small>
            ${isAdmin ? `<button type="button" class="ghost sm" data-edit-aset="${r.id}">Ubah Status/Stok</button>` : ''}
          </div>
        `).join('')}
      </div>
    `;
  };

  const renderBarang = () => {
    const items = state.aset.filter(a => a.jenis !== 'ruangan');
    const isAdmin = state.user?.role === 'admin';
    const today = new Date().toISOString().slice(0, 10);

    return `
      <div class="row">
        <div>
          <h2 class="t">Peminjaman Barang</h2>
          <p class="s">Pinjam kamera, proyektor, atau perlengkapan FST sesuai ketersediaan stok.</p>
        </div>
        ${isAdmin ? `<button type="button" class="sm" id="btn-open-add">+ Tambah Barang / Kamera</button>` : ''}
      </div>
      <div class="box" style="margin-bottom:1.2rem;">
        <form id="f-pinjam" class="form">
          <div>
            <label>Barang / Kamera</label>
            <select name="aset">
              ${items.map(i => `<option value="${i.id}">${esc(i.nama)} (Stok: ${esc(i.stok ?? 0)})</option>`).join('')}
            </select>
          </div>
          <div>
            <label>Tanggal mulai</label>
            <input name="tgl" type="date" value="${today}" required />
          </div>
          <div>
            <label>Tanggal kembali</label>
            <input name="tgl_kembali" type="date" value="${today}" required />
          </div>
          <div>
            <label>Jam ambil</label>
            <input name="jam_mulai" type="time" value="09:00" required />
          </div>
          <div>
            <label>Jumlah unit</label>
            <input name="jumlah" type="number" min="1" value="1" required />
          </div>
          <div>
            <label>Keperluan</label>
            <input name="keperluan" placeholder="Contoh: Dokumentasi kegiatan UKM" required />
          </div>
          <div style="grid-column:1/-1;">
            <button type="submit">Ajukan Peminjaman</button>
          </div>
        </form>
      </div>
      <div class="grid">
        ${items.length ? items.map(i => `
          <div class="card">
            <img src="${assetImg(i)}" alt="${esc(i.nama)}" onerror="this.onerror=null;this.src='${assetImg({ jenis: 'barang', nama: i.nama })}';" style="width:100%;height:145px;object-fit:cover;border-radius:10px;" />
            <div class="row">
              <b>${esc(i.nama)}</b>
              <span class="tag ${esc(i.status || 'Tersedia')}">${esc(i.status || 'Tersedia')}</span>
            </div>
            <small class="mut">${esc(i.gedung || '')} &bull; ${esc(i.kategori || 'Barang')}</small>
            <small class="mut">Stok: <b>${esc(i.stok ?? 0)}</b> &bull; Kondisi: ${esc(i.kondisi || 'Baik')}</small>
            ${isAdmin ? `<button type="button" class="ghost sm" data-edit-aset="${i.id}">Ubah Status/Stok</button>` : ''}
          </div>
        `).join('') : `<div class="empty" style="grid-column:1/-1;">Belum ada data barang/kamera.</div>`}
      </div>
    `;
  };

  const renderKalender = () => {
    const bln = document.getElementById('k-bln')?.value || state.selectedMonth;
    const [y, m] = bln.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // Senin = 0

    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(`<div class="cd" style="background:#f8fafc;cursor:default;"></div>`);
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${bln}-${String(d).padStart(2, '0')}`;
      const evs = (state.kalender || []).filter(k => String(k.tgl).slice(0, 10) === ds);
      cells.push(`
        <div class="cd ${ds === state.selectedDate ? 'on' : ''}" data-day="${ds}">
          <b>${d}</b>
          ${evs.slice(0, 2).map(ev => `<em>${esc(ev.aset)}</em>`).join('')}
          ${evs.length > 2 ? `<span class="mut">+${evs.length - 2} lagi</span>` : ''}
        </div>
      `);
    }

    return `
      <h2 class="t">Kalender</h2>
      <p class="s">Jadwal penggunaan ruangan dan barang yang sudah disetujui atau selesai.</p>
      <div class="box" style="margin-bottom:1rem;">
        <div class="row">
          <label style="margin:0;">Bulan: <input id="k-bln" type="month" value="${esc(bln)}" style="width:auto;display:inline-block;margin-left:.4rem;" /></label>
        </div>
      </div>
      <div class="box">
        <div class="cal">
          <i>Sen</i><i>Sel</i><i>Rab</i><i>Kam</i><i>Jum</i><i>Sab</i><i>Min</i>
          ${cells.join('')}
        </div>
      </div>
    `;
  };

  const renderTransaksi = () => {
    const isAdmin = state.user?.role === 'admin';
    return `
      <h2 class="t">Transaksi</h2>
      <p class="s">Daftar pengajuan booking ruangan dan peminjaman barang.</p>
      <div class="wrap">
        <table class="tbl">
          <thead>
            <tr>
              <th>Aset</th>
              <th>Pemohon</th>
              <th>Tanggal</th>
              <th>Waktu</th>
              <th>Keperluan</th>
              <th>Status</th>
              ${isAdmin ? '<th>Aksi</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${(state.transaksi || []).length ? state.transaksi.map(t => `
              <tr>
                <td><b>${esc(t.aset)}</b></td>
                <td>${esc(t.pemohon)}</td>
                <td>${esc(t.tgl)}${t.tgl_kembali ? ` s/d ${esc(t.tgl_kembali)}` : ''}</td>
                <td>${esc(t.jm || '')}${t.js ? `–${esc(t.js)}` : ''}</td>
                <td>${esc(t.keperluan)}</td>
                <td><span class="tag ${esc(t.status)}">${esc(t.status)}</span></td>
                ${isAdmin ? `
                  <td>
                    ${t.status === 'Menunggu' ? `
                      <button type="button" class="ok sm" data-act="Disetujui" data-id="${t.id}">Setujui</button>
                      <button type="button" class="bad sm" data-act="Ditolak" data-id="${t.id}">Tolak</button>
                    ` : t.status === 'Disetujui' && t.jenis === 'barang' ? `
                      <button type="button" class="sm" data-kembali="${t.id}">Kembalikan</button>
                    ` : `<span class="mut">-</span>`}
                  </td>
                ` : ''}
              </tr>
            `).join('') : `<tr><td colspan="${isAdmin ? 7 : 6}" class="empty">Belum ada transaksi.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  };

  const renderLaporan = () => {
    const rep = state.laporan || {};
    const bars = (rows = []) => {
      const max = Math.max(1, ...rows.map(r => +r.v || 0));
      if (!rows.length) return `<p class="mut">Belum ada data.</p>`;
      return rows.map(r => {
        const pct = Math.round(((+r.v || 0) / max) * 100);
        return `
          <div class="hb">
            <span>${esc(r.n)}</span>
            <div><i style="width:${pct}%"></i></div>
            <b>${esc(r.v)}</b>
          </div>
        `;
      }).join('');
    };
    return `
      <h2 class="t">Laporan</h2>
      <p class="s">Rekap penggunaan aset, status transaksi, dan kondisi pengembalian.</p>
      <div class="two">
        <div class="box"><b>Per Gedung</b>${bars(rep.gedung)}</div>
        <div class="box"><b>Aset Terbanyak Dipakai</b>${bars(rep.aset)}</div>
        <div class="box"><b>Berdasarkan Status</b>${bars(rep.status)}</div>
        <div class="box"><b>Kondisi Pengembalian</b>${bars(rep.kondisi)}</div>
      </div>
    `;
  };

  const openAddAssetDialog = () => {
    if (!dlg) return;
    const gedungOpts = [...new Map(state.aset.filter(a => a.id_gedung).map(a => [a.id_gedung, a.gedung || `Gedung #${a.id_gedung}`])).entries()];
    const katOpts = [...new Map(state.aset.filter(a => a.id_kategori).map(a => [a.id_kategori, `${a.kategori || 'Kategori'} (${a.jenis || ''})`])).entries()];

    dlg.innerHTML = `
      <form id="f-add-aset" method="dialog">
        <h3 style="font-weight:800;">Tambah Aset Baru</h3>
        <div>
          <label>Nama Aset</label>
          <input name="nama" required placeholder="Contoh: Ruang Kelas 2.7 / Kamera Canon EOS" />
        </div>
        <div>
          <label>Gedung</label>
          ${gedungOpts.length
            ? `<select name="id_gedung" required>${gedungOpts.map(([id, nm]) => `<option value="${id}">${esc(nm)}</option>`).join('')}</select>`
            : `<input name="id_gedung" type="number" min="1" value="1" required />`}
        </div>
        <div>
          <label>Kategori</label>
          ${katOpts.length
            ? `<select name="id_kategori" required>${katOpts.map(([id, nm]) => `<option value="${id}">${esc(nm)}</option>`).join('')}</select>`
            : `<input name="id_kategori" type="number" min="1" value="1" required />`}
        </div>
        <div class="form" style="margin:0;gap:.6rem;">
          <div>
            <label>Kapasitas (ruangan)</label>
            <input name="kapasitas" type="number" min="0" placeholder="Misal 35" />
          </div>
          <div>
            <label>Stok (barang)</label>
            <input name="stok" type="number" min="0" value="1" required />
          </div>
        </div>
        <div class="form" style="margin:0;gap:.6rem;">
          <div>
            <label>Kondisi</label>
            <select name="kondisi">
              <option value="Baik">Baik</option>
              <option value="Perlu Perbaikan">Perlu Perbaikan</option>
            </select>
          </div>
          <div>
            <label>Status</label>
            <select name="status">
              <option value="Tersedia">Tersedia</option>
              <option value="Tidak Tersedia">Tidak Tersedia</option>
            </select>
          </div>
        </div>
        <div>
          <label>Path / URL Gambar</label>
          <input id="dlg-img-url" name="gambar" placeholder="/images/kelas.jpg atau /images/kamera.jpg" />
        </div>
        <div>
          <label>Atau Pilih File Gambar</label>
          <input id="dlg-img-file" type="file" accept="image/*" />
        </div>
        <div class="row" style="margin-top:.4rem;">
          <button type="button" class="ghost" id="dlg-cancel">Batal</button>
          <button type="submit" class="ok">Simpan Aset</button>
        </div>
      </form>
    `;

    dlg.showModal();

    document.getElementById('dlg-cancel')?.addEventListener('click', () => dlg.close());
    document.getElementById('dlg-img-file')?.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const inp = document.getElementById('dlg-img-url');
        if (inp) inp.value = reader.result;
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('f-add-aset')?.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await api('aset', {
          method: 'POST',
          body: JSON.stringify({
            nama: fd.nama,
            id_gedung: +fd.id_gedung,
            id_kategori: +fd.id_kategori,
            kapasitas: fd.kapasitas ? +fd.kapasitas : null,
            stok: fd.stok !== '' ? +fd.stok : 1,
            kondisi: fd.kondisi,
            status: fd.status,
            gambar: (fd.gambar || '').trim() || null
          })
        });
        dlg.close();
        toast('Aset baru berhasil ditambahkan');
        await loadData();
        render();
      } catch (err) {
        toast(err.message, true);
      }
    });
  };

  const render = () => {
    const r = getRoute();
    if (r === '/') {
      root.innerHTML = renderLanding();
    } else if (r === '/masuk' || !state.token) {
      root.innerHTML = renderLogin();
    } else {
      let page = renderDashboard();
      if (r === '/ruangan') page = renderRuangan();
      else if (r === '/barang') page = renderBarang();
      else if (r === '/kalender') page = renderKalender();
      else if (r === '/transaksi') page = renderTransaksi();
      else if (r === '/laporan') page = renderLaporan();
      root.innerHTML = `<div class="app">${renderSidebar()}<main>${page}</main></div>`;
    }
    bindEvents();
  };

  const bindEvents = () => {
    document.getElementById('f-login')?.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api('login', {
          method: 'POST',
          body: JSON.stringify({ username: fd.get('username'), password: fd.get('password') })
        });
        state.token = res.token;
        state.user = res.user;
        localStorage.setItem('ss_token', res.token);
        localStorage.setItem('ss_user', JSON.stringify(res.user));
        location.hash = '#/dashboard';
        toast(`Selamat datang, ${res.user.nama || res.user.username}`);
        await loadData();
        render();
      } catch (err) {
        toast(err.message, true);
      }
    });

    document.getElementById('btn-out')?.addEventListener('click', () => {
      state.token = '';
      state.user = null;
      localStorage.removeItem('ss_token');
      localStorage.removeItem('ss_user');
      location.hash = '#/masuk';
      render();
    });

    document.getElementById('btn-open-add')?.addEventListener('click', openAddAssetDialog);

    const reloadJadwal = async () => {
      const aset = document.getElementById('r-aset')?.value;
      const tgl = document.getElementById('r-tgl')?.value;
      if (aset && tgl) {
        state.selectedDate = tgl;
        state.jadwal = await api(`jadwal?aset=${encodeURIComponent(aset)}&tgl=${encodeURIComponent(tgl)}`);
        render();
      }
    };
    document.getElementById('r-aset')?.addEventListener('change', reloadJadwal);
    document.getElementById('r-tgl')?.addEventListener('change', reloadJadwal);

    document.getElementById('f-booking')?.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await api('transaksi', { method: 'POST', body: JSON.stringify(fd) });
        toast('Pengajuan booking ruangan berhasil dikirim');
        await loadData();
        render();
      } catch (err) {
        toast(err.message, true);
      }
    });

    document.getElementById('f-pinjam')?.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await api('transaksi', { method: 'POST', body: JSON.stringify(fd) });
        toast('Pengajuan peminjaman barang berhasil dikirim');
        await loadData();
        render();
      } catch (err) {
        toast(err.message, true);
      }
    });

    document.querySelectorAll('[data-edit-aset]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const item = state.aset.find(a => String(a.id) === btn.dataset.editAset);
        if (!item) return;
        const stok = prompt('Stok baru:', item.stok ?? 1);
        if (stok === null) return;
        const status = prompt('Status (Tersedia / Tidak Tersedia):', item.status || 'Tersedia');
        if (status === null) return;
        const kondisi = prompt('Kondisi:', item.kondisi || 'Baik');
        if (kondisi === null) return;
        try {
          await api(`aset/${item.id}`, {
            method: 'PUT',
            body: JSON.stringify({ stok: +stok, status, kondisi })
          });
          toast('Aset diperbarui');
          await loadData();
          render();
        } catch (err) {
          toast(err.message, true);
        }
      });
    });

    document.querySelectorAll('[data-act]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const status = btn.dataset.act;
        const id = btn.dataset.id;
        let catatan = '';
        if (status === 'Ditolak') {
          catatan = prompt('Alasan penolakan:') || '';
          if (!catatan.trim()) return toast('Catatan penolakan wajib diisi', true);
        }
        try {
          await api(`transaksi/${id}`, { method: 'PUT', body: JSON.stringify({ status, catatan }) });
          toast(`Transaksi ${status.toLowerCase()}`);
          await loadData();
          render();
        } catch (err) {
          toast(err.message, true);
        }
      });
    });

    document.querySelectorAll('[data-kembali]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.kembali;
        const kondisi = prompt('Kondisi barang saat dikembalikan (misal: Baik):', 'Baik');
        if (!kondisi) return;
        const catatan = prompt('Catatan tambahan (opsional):', '') || '';
        try {
          await api(`pengembalian/${id}`, { method: 'POST', body: JSON.stringify({ kondisi, catatan }) });
          toast('Barang ditandai sudah dikembalikan');
          await loadData();
          render();
        } catch (err) {
          toast(err.message, true);
        }
      });
    });

    document.getElementById('k-bln')?.addEventListener('change', async () => {
      await loadData();
      render();
    });

    document.querySelectorAll('[data-day]').forEach(el => {
      el.addEventListener('click', () => {
        state.selectedDate = el.dataset.day;
        render();
      });
    });
  };

  window.addEventListener('hashchange', async () => {
    try {
      await loadData();
    } catch (err) {
      toast(err.message, true);
    }
    render();
  });

  (async () => {
    try {
      await loadData();
    } catch (err) {
      toast(err.message, true);
    }
    render();
  })();
})();
