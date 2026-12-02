(() => {
  const root = document.getElementById('root') || document.body;
  const state = {
    token: localStorage.getItem('ss_token') || '',
    user: JSON.parse(localStorage.getItem('ss_user') || 'null'),
    aset: [],
    transaksi: [],
    jadwal: { kuliah: [], pengajuan: [] },
    kalender: [],
    laporan: null,
    error: '',
    info: ''
  };

  // Fallback SVG sederhana (kelas & kamera) jika gambar belum diisi atau gagal dimuat
  const fallbackImg = (jenis = 'ruangan', nama = '') => {
    const isKamera = /kamera|camera/i.test(nama) || jenis === 'barang';
    const label = isKamera ? 'Kamera / Barang' : 'Ruang Kelas';
    const svg = isKamera
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="220" viewBox="0 0 400 220"><rect width="400" height="220" fill="#eef4ff"/><rect x="115" y="65" width="170" height="105" rx="14" fill="#1d4ed8"/><rect x="155" y="45" width="70" height="24" rx="6" fill="#2563eb"/><circle cx="200" cy="118" r="34" fill="#dbeafe"/><circle cx="200" cy="118" r="18" fill="#1e3a8a"/><text x="200" y="198" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#1e3a8a">${label}</text></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="220" viewBox="0 0 400 220"><rect width="400" height="220" fill="#f0fdf4"/><rect x="70" y="42" width="260" height="108" rx="10" fill="#dcfce7" stroke="#16a34a" stroke-width="4"/><rect x="95" y="62" width="120" height="14" rx="4" fill="#15803d"/><rect x="95" y="88" width="180" height="10" rx="4" fill="#86efac"/><rect x="95" y="108" width="140" height="10" rx="4" fill="#86efac"/><text x="200" y="188" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="700" fill="#166534">${label}</text></svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  };

  const esc = (s = '') =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const api = async (path, opts = {}) => {
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const res = await fetch(`/api/${path.replace(/^\/+/, '')}`, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) {
        state.token = '';
        state.user = null;
        localStorage.removeItem('ss_token');
        localStorage.removeItem('ss_user');
        location.hash = '#/masuk';
      }
      throw new Error(data.error || `Request gagal (${res.status})`);
    }
    return data;
  };

  const getRoute = () => (location.hash || '#/ruangan').replace(/^#/, '').split('?')[0];

  const loadData = async () => {
    const route = getRoute();
    if (!state.token && route !== '/masuk') {
      location.hash = '#/masuk';
      return;
    }
    if (!state.token) return;
    try {
      state.aset = await api('aset');
      if (route === '/ruangan') {
        const firstRoom = state.aset.find(a => a.jenis === 'ruangan') || state.aset[0];
        const tgl = document.getElementById('tgl-ruangan')?.value || new Date().toISOString().slice(0, 10);
        const asetId = document.getElementById('pilih-ruangan')?.value || firstRoom?.id;
        if (asetId) {
          state.jadwal = await api(`jadwal?aset=${encodeURIComponent(asetId)}&tgl=${encodeURIComponent(tgl)}`);
        }
      } else if (route === '/transaksi') {
        state.transaksi = await api('transaksi');
      } else if (route === '/kalender') {
        const bulan = document.getElementById('pilih-bulan')?.value || new Date().toISOString().slice(0, 7);
        state.kalender = await api(`kalender?bulan=${encodeURIComponent(bulan)}`);
      } else if (route === '/laporan' && ['admin', 'pimpinan'].includes(state.user?.role)) {
        state.laporan = await api('laporan');
      }
    } catch (err) {
      state.error = err.message;
    }
  };

  const renderAssetCards = (items, allowManage = false) => {
    if (!items.length) return `<p class="s">Belum ada data aset.</p>`;
    return `
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:1rem;margin-top:1rem;">
        ${items.map(a => {
          const imgSrc = a.gambar ? esc(a.gambar) : fallbackImg(a.jenis, a.nama);
          return `
            <div class="box" style="margin:0;overflow:hidden;display:flex;flex-direction:column;gap:.6rem;">
              <img
                src="${imgSrc}"
                alt="${esc(a.nama)}"
                onerror="this.onerror=null;this.src='${fallbackImg(a.jenis, a.nama)}';"
                style="width:100%;height:150px;object-fit:cover;border-radius:8px;background:#f1f5f9;"
              />
              <div>
                <strong>${esc(a.nama)}</strong>
                <div class="s">${esc(a.gedung || '')} • ${esc(a.kategori || a.jenis || '')}</div>
              </div>
              <div class="s">
                ${a.jenis === 'ruangan'
                  ? `Kapasitas: <b>${esc(a.kapasitas ?? '-')}</b>`
                  : `Stok: <b>${esc(a.stok ?? 0)}</b>`} • Kondisi: <b>${esc(a.kondisi || 'Baik')}</b> • Status: <b>${esc(a.status || 'Tersedia')}</b>
              </div>
              ${allowManage ? `
                <div style="display:flex;gap:.4rem;margin-top:auto;">
                  <button type="button" data-edit-aset="${a.id}" style="padding:.35rem .6rem;font-size:.8rem;">Ubah Status/Stok</button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  };

  const renderNav = () => {
    const r = getRoute();
    const link = (href, label) =>
      `<a href="#${href}" class="${r === href ? 'active' : ''}" style="margin-right:.75rem;">${label}</a>`;
    return `
      <header style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.75rem;padding:1rem 1.5rem;border-bottom:1px solid #e2e8f0;background:#fff;">
        <div style="display:flex;align-items:center;gap:1rem;flex-wrap:wrap;">
          <strong style="font-size:1.15rem;">Saintek<span style="color:#2563eb;">Space</span></strong>
          <nav>
            ${link('/ruangan', 'Booking Ruangan')}
            ${link('/aset', 'Katalog & Kelola Aset')}
            ${link('/transaksi', 'Transaksi')}
            ${link('/kalender', 'Kalender')}
            ${['admin', 'pimpinan'].includes(state.user?.role) ? link('/laporan', 'Laporan') : ''}
          </nav>
        </div>
        <div style="display:flex;align-items:center;gap:.6rem;">
          <span class="s">${esc(state.user?.nama || state.user?.username || '')} (${esc(state.user?.role || '')})</span>
          <button type="button" id="btn-logout">Keluar</button>
        </div>
      </header>
    `;
  };

  const renderLogin = () => `
    <div style="max-width:420px;margin:4rem auto;padding:2rem;background:#fff;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="margin-bottom:.25rem;">Saintek<span style="color:#2563eb;">Space</span></h2>
      <p class="s" style="margin-bottom:1.25rem;">Silakan masuk ke akun Anda untuk melanjutkan.</p>
      ${state.error ? `<div style="color:#b91c1c;background:#fef2f2;padding:.6rem .8rem;border-radius:8px;margin-bottom:1rem;">${esc(state.error)}</div>` : ''}
      <form id="form-login" style="display:grid;gap:.8rem;">
        <div>
          <label>Username</label>
          <input name="username" required autocomplete="username" style="width:100%;padding:.55rem;" />
        </div>
        <div>
          <label>Password</label>
          <input name="password" type="password" required autocomplete="current-password" style="width:100%;padding:.55rem;" />
        </div>
        <button type="submit" style="padding:.65rem;background:#2563eb;color:#fff;border:0;border-radius:8px;cursor:pointer;">Masuk</button>
      </form>
    </div>
  `;

  const renderRuangan = () => {
    const rooms = state.aset.filter(a => a.jenis === 'ruangan');
    const selectedId = document.getElementById('pilih-ruangan')?.value || rooms[0]?.id || '';
    const selectedRoom = rooms.find(r => String(r.id) === String(selectedId)) || rooms[0];
    const tglVal = document.getElementById('tgl-ruangan')?.value || new Date().toISOString().slice(0, 10);

    return `
      <main class="pg" style="max-width:960px;margin:1.5rem auto;padding:0 1rem;">
        <h2>Booking ruangan</h2>
        <p class="s">Pilih ruangan dan tanggal, lihat slot terpakai, lalu ajukan.</p>
        ${state.error ? `<div style="color:#b91c1c;background:#fef2f2;padding:.6rem .8rem;border-radius:8px;margin:.75rem 0;">${esc(state.error)}</div>` : ''}
        ${state.info ? `<div style="color:#166534;background:#f0fdf4;padding:.6rem .8rem;border-radius:8px;margin:.75rem 0;">${esc(state.info)}</div>` : ''}
        <div class="box" style="display:grid;gap:1rem;">
          ${selectedRoom ? `
            <div style="display:flex;gap:1rem;align-items:center;flex-wrap:wrap;">
              <img
                src="${selectedRoom.gambar ? esc(selectedRoom.gambar) : fallbackImg('ruangan', selectedRoom.nama)}"
                alt="${esc(selectedRoom.nama)}"
                onerror="this.onerror=null;this.src='${fallbackImg('ruangan', selectedRoom.nama)}';"
                style="width:220px;height:130px;object-fit:cover;border-radius:8px;"
              />
              <div>
                <strong>${esc(selectedRoom.nama)}</strong>
                <div class="s">${esc(selectedRoom.gedung || '')} • Kapasitas ${esc(selectedRoom.kapasitas || '-')} orang</div>
              </div>
            </div>
          ` : ''}
          <form id="form-booking" class="form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:.9rem;">
            <div>
              <label>Ruangan</label>
              <select id="pilih-ruangan" name="aset" style="width:100%;padding:.5rem;">
                ${rooms.map(r => `<option value="${r.id}" ${String(r.id) === String(selectedId) ? 'selected' : ''}>${esc(r.nama)} — ${esc(r.gedung || '')}</option>`).join('')}
              </select>
            </div>
            <div>
              <label>Tanggal penggunaan</label>
              <input id="tgl-ruangan" name="tgl" type="date" value="${esc(tglVal)}" required style="width:100%;padding:.5rem;" />
            </div>
            <div>
              <label>Jam mulai</label>
              <input name="jam_mulai" type="time" value="10:00" required style="width:100%;padding:.5rem;" />
            </div>
            <div>
              <label>Jam selesai</label>
              <input name="jam_selesai" type="time" value="12:00" required style="width:100%;padding:.5rem;" />
            </div>
            <div>
              <label>Jumlah peserta</label>
              <input name="jumlah" type="number" min="1" value="20" required style="width:100%;padding:.5rem;" />
            </div>
            <div style="grid-column:1/-1;">
              <label>Nama kegiatan / keperluan</label>
              <input name="keperluan" placeholder="Contoh: Seminar, perkuliahan, presentasi" required style="width:100%;padding:.5rem;" />
            </div>
            <div style="grid-column:1/-1;">
              <div class="s" style="margin-bottom:.4rem;"><strong>Slot terpakai pada tanggal ini:</strong></div>
              <ul style="margin-left:1.2rem;">
                ${(state.jadwal.kuliah || []).map(k => `<li>Kuliah ${esc(k.mulai)}–${esc(k.selesai)}: ${esc(k.matkul)}</li>`).join('')}
                ${(state.jadwal.pengajuan || []).map(p => `<li>Pengajuan ${esc(p.mulai)}–${esc(p.selesai)} (${esc(p.status)})</li>`).join('')}
                ${!(state.jadwal.kuliah?.length || state.jadwal.pengajuan?.length) ? `<li class="s">Belum ada jadwal/pengajuan tercatat.</li>` : ''}
              </ul>
            </div>
            <div style="grid-column:1/-1;">
              <button type="submit" style="padding:.6rem 1.2rem;background:#2563eb;color:#fff;border:0;border-radius:8px;cursor:pointer;">Ajukan Booking</button>
            </div>
          </form>
        </div>
      </main>
    `;
  };

  const renderAset = () => {
    const isAdmin = state.user?.role === 'admin';
    const gedungList = [...new Map(state.aset.filter(a => a.id_gedung).map(a => [a.id_gedung, a.gedung || `Gedung #${a.id_gedung}`])).entries()];
    const kategoriList = [...new Map(state.aset.filter(a => a.id_kategori).map(a => [a.id_kategori, `${a.kategori || 'Kategori'} (${a.jenis || ''})`])).entries()];

    return `
      <main class="pg" style="max-width:1040px;margin:1.5rem auto;padding:0 1rem;">
        <h2>Katalog & Kelola Aset</h2>
        <p class="s">Daftar ruangan kelas dan barang/kamera tersedia.</p>
        ${state.error ? `<div style="color:#b91c1c;background:#fef2f2;padding:.6rem .8rem;border-radius:8px;margin:.75rem 0;">${esc(state.error)}</div>` : ''}
        ${state.info ? `<div style="color:#166534;background:#f0fdf4;padding:.6rem .8rem;border-radius:8px;margin:.75rem 0;">${esc(state.info)}</div>` : ''}

        ${isAdmin ? `
          <div class="box" style="margin-bottom:1.25rem;">
            <h3 style="margin-bottom:.75rem;">Tambah Aset Baru (Petugas)</h3>
            <form id="form-tambah-aset" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.8rem;">
              <div>
                <label>Nama Aset</label>
                <input name="nama" placeholder="Contoh: Ruang Kelas 3.1 / Kamera DSLR" required style="width:100%;padding:.5rem;" />
              </div>
              <div>
                <label>Gedung (ID)</label>
                ${gedungList.length
                  ? `<select name="id_gedung" required style="width:100%;padding:.5rem;">${gedungList.map(([id, nama]) => `<option value="${id}">${esc(nama)}</option>`).join('')}</select>`
                  : `<input name="id_gedung" type="number" min="1" value="1" required style="width:100%;padding:.5rem;" />`}
              </div>
              <div>
                <label>Kategori (ID)</label>
                ${kategoriList.length
                  ? `<select name="id_kategori" required style="width:100%;padding:.5rem;">${kategoriList.map(([id, nama]) => `<option value="${id}">${esc(nama)}</option>`).join('')}</select>`
                  : `<input name="id_kategori" type="number" min="1" value="1" required style="width:100%;padding:.5rem;" />`}
              </div>
              <div>
                <label>Kapasitas (untuk ruangan)</label>
                <input name="kapasitas" type="number" min="0" placeholder="Opsional, misal 40" style="width:100%;padding:.5rem;" />
              </div>
              <div>
                <label>Stok (untuk barang/kamera)</label>
                <input name="stok" type="number" min="0" value="1" required style="width:100%;padding:.5rem;" />
              </div>
              <div>
                <label>Kondisi</label>
                <select name="kondisi" style="width:100%;padding:.5rem;">
                  <option value="Baik">Baik</option>
                  <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                </select>
              </div>
              <div>
                <label>Status</label>
                <select name="status" style="width:100%;padding:.5rem;">
                  <option value="Tersedia">Tersedia</option>
                  <option value="Tidak Tersedia">Tidak Tersedia</option>
                </select>
              </div>
              <div>
                <label>Path / URL Gambar</label>
                <input id="input-gambar-url" name="gambar" placeholder="Contoh: /images/kelas.jpg atau https://..." style="width:100%;padding:.5rem;" />
              </div>
              <div>
                <label>Atau Pilih File Gambar</label>
                <input id="input-gambar-file" type="file" accept="image/*" style="width:100%;padding:.35rem;" />
              </div>
              <div style="grid-column:1/-1;">
                <button type="submit" style="padding:.6rem 1.2rem;background:#16a34a;color:#fff;border:0;border-radius:8px;cursor:pointer;">+ Simpan Aset</button>
              </div>
            </form>
          </div>
        ` : ''}

        ${renderAssetCards(state.aset, isAdmin)}
      </main>
    `;
  };

  const renderTransaksi = () => `
    <main class="pg" style="max-width:1040px;margin:1.5rem auto;padding:0 1rem;">
      <h2>Daftar Transaksi</h2>
      ${state.error ? `<div style="color:#b91c1c;background:#fef2f2;padding:.6rem .8rem;border-radius:8px;margin:.75rem 0;">${esc(state.error)}</div>` : ''}
      <div class="box" style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;">
          <thead>
            <tr>
              <th style="text-align:left;padding:.5rem;border-bottom:1px solid #e2e8f0;">Aset</th>
              <th style="text-align:left;padding:.5rem;border-bottom:1px solid #e2e8f0;">Pemohon</th>
              <th style="text-align:left;padding:.5rem;border-bottom:1px solid #e2e8f0;">Tanggal</th>
              <th style="text-align:left;padding:.5rem;border-bottom:1px solid #e2e8f0;">Jam</th>
              <th style="text-align:left;padding:.5rem;border-bottom:1px solid #e2e8f0;">Keperluan</th>
              <th style="text-align:left;padding:.5rem;border-bottom:1px solid #e2e8f0;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${(state.transaksi || []).map(t => `
              <tr>
                <td style="padding:.5rem;border-bottom:1px solid #f1f5f9;">${esc(t.aset)}</td>
                <td style="padding:.5rem;border-bottom:1px solid #f1f5f9;">${esc(t.pemohon)}</td>
                <td style="padding:.5rem;border-bottom:1px solid #f1f5f9;">${esc(t.tgl)}</td>
                <td style="padding:.5rem;border-bottom:1px solid #f1f5f9;">${esc(t.jm || '')}–${esc(t.js || '')}</td>
                <td style="padding:.5rem;border-bottom:1px solid #f1f5f9;">${esc(t.keperluan)}</td>
                <td style="padding:.5rem;border-bottom:1px solid #f1f5f9;">${esc(t.status)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </main>
  `;

  const renderKalender = () => {
    const bulanVal = document.getElementById('pilih-bulan')?.value || new Date().toISOString().slice(0, 7);
    return `
      <main class="pg" style="max-width:1040px;margin:1.5rem auto;padding:0 1rem;">
        <h2>Kalender Penggunaan</h2>
        <div class="box" style="margin-bottom:1rem;">
          <label>Bulan: <input id="pilih-bulan" type="month" value="${esc(bulanVal)}" /></label>
        </div>
        <div class="box">
          <ul style="margin-left:1.2rem;">
            ${(state.kalender || []).map(k => `<li><b>${esc(k.tgl)}</b> (${esc(k.jm || '')}–${esc(k.js || '')}) — ${esc(k.aset)} oleh ${esc(k.pemohon)}: ${esc(k.keperluan)}</li>`).join('')}
            ${!state.kalender?.length ? `<li class="s">Tidak ada jadwal disetujui/selesai pada bulan ini.</li>` : ''}
          </ul>
        </div>
      </main>
    `;
  };

  const renderLaporan = () => `
    <main class="pg" style="max-width:1040px;margin:1.5rem auto;padding:0 1rem;">
      <h2>Laporan</h2>
      <pre class="box" style="overflow:auto;">${esc(JSON.stringify(state.laporan || {}, null, 2))}</pre>
    </main>
  `;

  const render = () => {
    const route = getRoute();
    if (!state.token || route === '/masuk') {
      root.innerHTML = renderLogin();
    } else {
      let body = renderRuangan();
      if (route === '/aset') body = renderAset();
      else if (route === '/transaksi') body = renderTransaksi();
      else if (route === '/kalender') body = renderKalender();
      else if (route === '/laporan') body = renderLaporan();
      root.innerHTML = renderNav() + body;
    }
    bindEvents();
  };

  const bindEvents = () => {
    document.getElementById('btn-logout')?.addEventListener('click', () => {
      state.token = '';
      state.user = null;
      localStorage.removeItem('ss_token');
      localStorage.removeItem('ss_user');
      location.hash = '#/masuk';
      render();
    });

    document.getElementById('form-login')?.addEventListener('submit', async e => {
      e.preventDefault();
      state.error = '';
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
        location.hash = '#/ruangan';
        await loadData();
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    const reloadJadwal = async () => {
      const aset = document.getElementById('pilih-ruangan')?.value;
      const tgl = document.getElementById('tgl-ruangan')?.value;
      if (aset && tgl) {
        state.jadwal = await api(`jadwal?aset=${encodeURIComponent(aset)}&tgl=${encodeURIComponent(tgl)}`);
        render();
      }
    };
    document.getElementById('pilih-ruangan')?.addEventListener('change', reloadJadwal);
    document.getElementById('tgl-ruangan')?.addEventListener('change', reloadJadwal);

    document.getElementById('form-booking')?.addEventListener('submit', async e => {
      e.preventDefault();
      state.error = '';
      state.info = '';
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await api('transaksi', { method: 'POST', body: JSON.stringify(fd) });
        state.info = 'Pengajuan booking berhasil dikirim.';
        await loadData();
        render();
      } catch (err) {
        state.error = err.message;
        render();
      }
    });

    document.getElementById('input-gambar-file')?.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const urlInput = document.getElementById('input-gambar-url');
        if (urlInput) urlInput.value = reader.result;
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('form-tambah-aset')?.addEventListener('submit', async e => {
      e.preventDefault();
      state.error = '';
      state.info = '';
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
        state.info = 'Aset baru berhasil ditambahkan.';
        await loadData();
        render();
      } catch (err) {
        state.error = err.message;
        render();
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
          state.info = 'Aset berhasil diperbarui.';
          await loadData();
          render();
        } catch (err) {
          state.error = err.message;
          render();
        }
      });
    });

    document.getElementById('pilih-bulan')?.addEventListener('change', async () => {
      await loadData();
      render();
    });
  };

  window.addEventListener('hashchange', async () => {
    state.error = '';
    state.info = '';
    await loadData();
    render();
  });

  (async () => {
    await loadData();
    render();
  })();
})();
