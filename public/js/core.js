/* Inti aplikasi: state, API, util UI, navigasi, dan tema. */
(function () {
    'use strict';

    const App = (window.App = {
        user: null,
        token: null,
        tab: 'beranda',
        theme: 'dark',
        views: {},
        actions: {},
        forms: {},
        changes: {},
        timers: []
    });

    /* ---------- penyimpanan local ---------- */
    function store(op, key, val) {
        try {
            if (op === 'get') return localStorage.getItem(key);
            if (op === 'set') localStorage.setItem(key, val);
            if (op === 'del') localStorage.removeItem(key);
        } catch (_) { /* penyimpanan diblokir */ }
        return null;
    }
    App.store = store;

    // Inisialisasi tema
    App.theme = store('get', 'jimpitan_theme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', App.theme);

    /* ---------- util ---------- */
    App.$ = (s, r) => (r || document).querySelector(s);
    App.esc = (s) =>
        String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    App.rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
    App.today = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    App.ymd = (v) => String(v || '').slice(0, 10);
    App.BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    App.BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    // Format tampilan seragam: dd-mm-yyyy
    App.tglId = (s) => {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
        return m ? `${m[3]}-${m[2]}-${m[1]}` : '-';
    };
    App.tglPanjang = App.tglId;
    // Label filter kumpulan: K1 - 13-01-2026
    App.labelKumpulan = (no, tgl, opt) => {
        let s = `K${no} - ${App.tglId(tgl)}`;
        if (opt && opt.hari_ini) s += ' · hari ini';
        else if (opt && opt.berjalan) s += ' · berjalan';
        else if (opt && opt.belum_tiba) s += ' · belum tiba';
        return s;
    };

    /* ---------- Picker kumpulan modern (ganti <select>) ---------- */
    App.kPickItems = (daftar, tglKey) => (daftar || []).map((x) => {
        const tgl = x[tglKey] || x.mulai || x.tanggal;
        return { value: tgl, no: x.no, tgl, berjalan: !!(x.berjalan || x.hari_ini), hari_ini: !!x.hari_ini, belum_tiba: !!(x.berjalan && !x.hari_ini) };
    });
    App.kPickVal = (id) => {
        const el = document.getElementById(id);
        return el ? (el.dataset.nilai || '') : '';
    };
    App.htmlKPick = (cfg) => {
        const id = cfg.id, change = cfg.change, label = cfg.label || 'Kumpulan RW';
        let items = (cfg.items || []).slice();
        if (cfg.allLabel) items.unshift({ value: '', no: 'Σ', all: true, judul: cfg.allLabel });
        const cur = items.find((x) => x.value === cfg.value) || items[0] || { value: '', no: '–', tgl: '' };
        const tag = (x) => (x.hari_ini ? '<i>hari ini</i>' : x.berjalan || x.belum_tiba ? '<i>berjalan</i>' : '');
        const meta = (x) => x.all
            ? `<span class="k-pick-meta"><b>${App.esc(x.judul || 'Semua periode')}</b></span>`
            : `<span class="k-pick-meta"><b>${App.esc(App.tglId(x.tgl))}</b>${tag(x)}</span>`;
        const badge = (x) => x.all
            ? `<span class="k-pick-badge k-pick-all">Σ</span>`
            : `<span class="k-pick-badge">K${App.esc(x.no)}</span>`;
        return `<div class="k-pick" id="${App.esc(id)}" data-kpick data-nilai="${App.esc(cur.value)}" data-change="${App.esc(change)}">
            <span class="f" id="${App.esc(id)}L">${App.esc(label)}</span>
            <button type="button" class="k-pick-btn" data-act="kPickToggle" aria-expanded="false" aria-haspopup="listbox" aria-labelledby="${App.esc(id)}L">
                ${badge(cur)}${meta(cur)}
                <span class="k-pick-chev" aria-hidden="true"></span>
            </button>
            <div class="k-pick-drop" role="listbox" hidden>
                ${items.map((x) => `<button type="button" role="option" class="k-pick-opt${x.value === cur.value ? ' on' : ''}${x.berjalan || x.hari_ini ? ' walk' : ''}${x.all ? ' all' : ''}" data-act="kPickOpt" data-nilai="${App.esc(x.value)}" aria-selected="${x.value === cur.value ? 'true' : 'false'}">
                    ${badge(x)}${meta(x)}
                </button>`).join('')}
            </div>
        </div>`;
    };
    const tutupKPick = (pick) => {
        if (!pick) return;
        pick.classList.remove('open');
        const drop = pick.querySelector('.k-pick-drop');
        const btn = pick.querySelector('.k-pick-btn');
        if (drop) drop.hidden = true;
        if (btn) btn.setAttribute('aria-expanded', 'false');
    };
    App.actions.kPickToggle = (btn) => {
        const pick = btn.closest('[data-kpick]');
        if (!pick) return;
        const akanBuka = !pick.classList.contains('open');
        document.querySelectorAll('[data-kpick].open').forEach((p) => { if (p !== pick) tutupKPick(p); });
        document.querySelectorAll('[data-dpick].open').forEach(tutupDPick);
        if (!akanBuka) { tutupKPick(pick); return; }
        pick.classList.add('open');
        const drop = pick.querySelector('.k-pick-drop');
        if (drop) {
            drop.hidden = false;
            const on = drop.querySelector('.k-pick-opt.on');
            if (on) requestAnimationFrame(() => on.scrollIntoView({ block: 'nearest' }));
        }
        btn.setAttribute('aria-expanded', 'true');
    };
    App.actions.kPickOpt = (btn) => {
        const pick = btn.closest('[data-kpick]');
        if (!pick) return;
        const val = btn.dataset.nilai;
        pick.dataset.nilai = val;
        const btnMain = pick.querySelector('.k-pick-btn');
        const b1 = btnMain && btnMain.querySelector('.k-pick-badge');
        const m1 = btnMain && btnMain.querySelector('.k-pick-meta');
        const b2 = btn.querySelector('.k-pick-badge');
        const m2 = btn.querySelector('.k-pick-meta');
        if (b1 && b2) b1.innerHTML = b2.innerHTML;
        if (m1 && m2) m1.innerHTML = m2.innerHTML;
        pick.querySelectorAll('.k-pick-opt').forEach((o) => {
            const on = o === btn;
            o.classList.toggle('on', on);
            o.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        tutupKPick(pick);
        const fn = App.changes[pick.dataset.change];
        if (fn) Promise.resolve(fn({ value: val }, null)).catch(App.fail);
    };

    /* ---------- Date picker modern (dd-mm-yyyy) ---------- */
    const pad2 = (n) => String(n).padStart(2, '0');
    const parseYmd = (s) => {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(App.ymd(s));
        return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
    };
    const tutupDPick = (pick) => {
        if (!pick) return;
        pick.classList.remove('open');
        const drop = pick.querySelector('.d-pick-drop');
        const btn = pick.querySelector('.d-pick-btn');
        if (drop) {
            drop.hidden = true;
            drop.style.position = ''; drop.style.left = ''; drop.style.top = '';
            drop.style.width = ''; drop.style.zIndex = '';
        }
        if (btn) btn.setAttribute('aria-expanded', 'false');
    };
    App.dPickVal = (id) => {
        const el = document.getElementById(id);
        return el ? (el.dataset.nilai || '') : '';
    };
    function isiKalenderDPick(pick) {
        const drop = pick.querySelector('.d-pick-drop');
        if (!drop) return;
        const view = pick.dataset.view || (pick.dataset.nilai || App.today()).slice(0, 7);
        const [vy, vm] = view.split('-').map(Number);
        const sel = pick.dataset.nilai || '';
        const min = pick.dataset.min || '';
        const max = pick.dataset.max || '';
        const today = App.today();
        const first = new Date(Date.UTC(vy, vm - 1, 1));
        const offset = (first.getUTCDay() + 6) % 7;
        const days = new Date(Date.UTC(vy, vm, 0)).getUTCDate();
        const cells = [];
        for (let i = 0; i < offset; i++) cells.push('<span class="d-pick-empty"></span>');
        for (let d = 1; d <= days; d++) {
            const ymd = `${vy}-${pad2(vm)}-${pad2(d)}`;
            const disabled = (min && ymd < min) || (max && ymd > max);
            const cls = [
                'd-pick-day',
                ymd === sel ? 'on' : '',
                ymd === today ? 'today' : '',
                disabled ? 'off' : ''
            ].filter(Boolean).join(' ');
            cells.push(disabled
                ? `<span class="${cls}">${d}</span>`
                : `<button type="button" class="${cls}" data-act="dPickDay" data-nilai="${ymd}">${d}</button>`);
        }
        drop.innerHTML = `
            <div class="d-pick-nav">
                <button type="button" class="d-pick-nav-btn" data-act="dPickShift" data-n="-1" aria-label="Bulan sebelumnya">‹</button>
                <b>${App.esc(App.BULAN_ID[vm - 1])} ${vy}</b>
                <button type="button" class="d-pick-nav-btn" data-act="dPickShift" data-n="1" aria-label="Bulan berikutnya">›</button>
            </div>
            <div class="d-pick-week">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((h) => `<span>${h}</span>`).join('')}</div>
            <div class="d-pick-grid">${cells.join('')}</div>
            <div class="d-pick-foot">
                <button type="button" class="btn sm ghost" data-act="dPickClear" ${pick.dataset.required === '1' ? 'disabled' : ''}>Kosongkan</button>
                <button type="button" class="btn sm primary" data-act="dPickToday">Hari ini</button>
            </div>`;
    }
    App.htmlDPick = (cfg) => {
        const id = cfg.id;
        const val = App.ymd(cfg.value || '');
        const label = cfg.label || 'Tanggal';
        const change = cfg.change || '';
        const name = cfg.name || '';
        const min = cfg.min || '';
        const max = cfg.max || '';
        const req = cfg.required ? '1' : '';
        const view = (val || App.today()).slice(0, 7);
        const tampil = val ? App.tglId(val) : 'Pilih tanggal';
        return `<div class="d-pick" id="${App.esc(id)}" data-dpick data-nilai="${App.esc(val)}" data-view="${App.esc(view)}" data-min="${App.esc(min)}" data-max="${App.esc(max)}" data-change="${App.esc(change)}" data-required="${req}">
            ${label ? `<span class="f" id="${App.esc(id)}L">${App.esc(label)}</span>` : ''}
            <button type="button" class="d-pick-btn" data-act="dPickToggle" aria-expanded="false" aria-haspopup="dialog" aria-labelledby="${App.esc(id)}L">
                <span class="d-pick-ico" aria-hidden="true">${App.icon('cal')}</span>
                <span class="d-pick-val${val ? '' : ' kosong'}">${App.esc(tampil)}</span>
                <span class="d-pick-chev" aria-hidden="true"></span>
            </button>
            <div class="d-pick-drop" hidden></div>
            ${name ? `<input type="hidden" name="${App.esc(name)}" value="${App.esc(val)}" ${cfg.required ? 'required' : ''}>` : ''}
        </div>`;
    };
    function posisiDPickDrop(pick) {
        const drop = pick.querySelector('.d-pick-drop');
        const btnEl = pick.querySelector('.d-pick-btn');
        if (!drop || !btnEl) return;
        const dalamDlg = !!pick.closest('dialog');
        if (!dalamDlg) {
            drop.style.position = ''; drop.style.left = ''; drop.style.top = '';
            drop.style.width = ''; drop.style.zIndex = '';
            return;
        }
        const r = btnEl.getBoundingClientRect();
        const w = Math.max(r.width, 280);
        let left = r.left;
        if (left + w > window.innerWidth - 12) left = Math.max(12, window.innerWidth - w - 12);
        let top = r.bottom + 8;
        drop.hidden = false;
        const h = drop.offsetHeight || 320;
        if (top + h > window.innerHeight - 12) top = Math.max(12, r.top - h - 8);
        drop.style.position = 'fixed';
        drop.style.left = left + 'px';
        drop.style.top = top + 'px';
        drop.style.width = w + 'px';
        drop.style.zIndex = '320';
    }
    App.actions.dPickToggle = (btn) => {
        const pick = btn.closest('[data-dpick]');
        if (!pick) return;
        const akanBuka = !pick.classList.contains('open');
        document.querySelectorAll('[data-dpick].open').forEach((p) => { if (p !== pick) tutupDPick(p); });
        document.querySelectorAll('[data-kpick].open').forEach(tutupKPick);
        if (!akanBuka) { tutupDPick(pick); return; }
        if (!pick.dataset.view) pick.dataset.view = (pick.dataset.nilai || App.today()).slice(0, 7);
        isiKalenderDPick(pick);
        pick.classList.add('open');
        const drop = pick.querySelector('.d-pick-drop');
        if (drop) drop.hidden = false;
        posisiDPickDrop(pick);
        btn.setAttribute('aria-expanded', 'true');
    };
    App.actions.dPickShift = (btn) => {
        const pick = btn.closest('[data-dpick]');
        if (!pick) return;
        const n = Number(btn.dataset.n) || 0;
        const [y, m] = (pick.dataset.view || App.today().slice(0, 7)).split('-').map(Number);
        const d = new Date(Date.UTC(y, m - 1 + n, 1));
        pick.dataset.view = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
        isiKalenderDPick(pick);
        posisiDPickDrop(pick);
    };
    function setDPickVal(pick, val) {
        pick.dataset.nilai = val || '';
        if (val) pick.dataset.view = val.slice(0, 7);
        const label = pick.querySelector('.d-pick-val');
        if (label) {
            label.textContent = val ? App.tglId(val) : 'Pilih tanggal';
            label.classList.toggle('kosong', !val);
        }
        const hid = pick.querySelector('input[type="hidden"]');
        if (hid) hid.value = val || '';
        tutupDPick(pick);
        const fn = App.changes[pick.dataset.change];
        if (fn) Promise.resolve(fn({ value: val || '' }, null)).catch(App.fail);
    }
    App.actions.dPickDay = (btn) => {
        const pick = btn.closest('[data-dpick]');
        if (!pick) return;
        setDPickVal(pick, btn.dataset.nilai);
    };
    App.actions.dPickToday = (btn) => {
        const pick = btn.closest('[data-dpick]');
        if (!pick) return;
        let t = App.today();
        if (pick.dataset.min && t < pick.dataset.min) t = pick.dataset.min;
        if (pick.dataset.max && t > pick.dataset.max) t = pick.dataset.max;
        setDPickVal(pick, t);
    };
    App.actions.dPickClear = (btn) => {
        const pick = btn.closest('[data-dpick]');
        if (!pick || pick.dataset.required === '1') return;
        setDPickVal(pick, '');
    };

    document.addEventListener('click', (e) => {
        if (e.target.closest('[data-kpick]')) return;
        if (e.target.closest('[data-dpick]')) return;
        document.querySelectorAll('[data-kpick].open').forEach(tutupKPick);
        document.querySelectorAll('[data-dpick].open').forEach(tutupDPick);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        document.querySelectorAll('[data-kpick].open').forEach(tutupKPick);
        document.querySelectorAll('[data-dpick].open').forEach(tutupDPick);
    });
    App.loading = (t) => `<div class="loading"><span class="small muted">${App.esc(t || 'Memuat data…')}</span></div>`;
    App.can = (...roles) => !!App.user && roles.includes(App.user.role);
    // Izin dikirim server (api/_lib/izin.js) → menu & tombol mengikuti aturan yang sama dengan API
    // Peran "dibatasi RT" (mis. Pengurus RT): data yang tampil hanya milik RT pada akunnya
    App.rtKunci = () => !!(App.user && App.user.batas_rt);
    App.has = (...izin) => !!App.user && Array.isArray(App.user.izin) && izin.some((i) => App.user.izin.includes(i));
    App.ROLE_LABEL = { admin: 'Admin Sistem', bendahara_rw: 'Bendahara RW', bendahara_jimpitan: 'Bendahara Jimpitan', pengurus_rt: 'Pengurus RT', pengurus_tabungan: 'Pengurus Tabungan' };

    const ICONS = {
        home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
        cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><line x1="6" y1="12" x2="6.01" y2="12"/><line x1="18" y1="12" x2="18.01" y2="12"/>',
        alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
        users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
        piggy: '<path d="M19 10c0-3.3-3.1-6-7-6S5 6.7 5 10c0 1.7.8 3.2 2 4.3V18h3v-1.5c.6.1 1.3.2 2 .2s1.4-.1 2-.2V18h3v-3.7c1.2-1.1 2-2.6 2-4.3z"/><path d="M19 10h2v3h-2"/><circle cx="15" cy="9.5" r=".6"/><path d="M10 7.5h3"/>',
        wallet: '<path d="M20 7h-7m7 10h-7M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/><circle cx="16" cy="12" r="1"/>',
        book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
        tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
        out: '<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>',
        cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
        dash: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
        gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
        sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
        moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
        user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
        check: '<polyline points="20 6 9 17 4 12"/>',
        info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
        x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
        search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
        reset: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
        edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
        ban: '<circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>',
        trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
        download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
        more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
        chat: '<path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-4-1L3 21l2-5.5a8.5 8.5 0 0 1-1-4A8.38 8.38 0 0 1 12.5 3 8.38 8.38 0 0 1 21 11.5z"/>'
    };
    App.icon = (n) =>
        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

    /* ---------- API ---------- */
    App.api = async function (path, opts) {
        opts = opts || {};
        const headers = { Accept: 'application/json' };
        if (App.token) headers.Authorization = 'Bearer ' + App.token;
        let body;
        if (opts.body !== undefined) {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(opts.body);
        }
        let res;
        try {
            res = await fetch(path, { method: opts.method || 'GET', headers, body });
        } catch (_) {
            throw new Error('Tidak dapat terhubung ke server.');
        }
        let data = null;
        try { data = await res.json(); } catch (_) { /* bukan JSON */ }
        if (res.status === 401 && App.token) {
            App.logout(true);
            throw new Error('Sesi berakhir. Silakan login kembali.');
        }
        if (!res.ok || !data || data.success === false) {
            if (res.status === 403 && !data) {
                throw new Error('Akses ditolak (HTTP 403). Pastikan aplikasi dibuka melalui alamat server Node.js (misal http://localhost:3333), bukan dibuka langsung sebagai file:// atau subfolder Apache tanpa reverse proxy.');
            }
            throw new Error((data && data.error) || `Permintaan gagal (${res.status}).`);
        }
        return data;
    };

    App.download = async function (path, filename) {
        const res = await fetch(path, { headers: App.token ? { Authorization: 'Bearer ' + App.token } : {} });
        if (!res.ok) throw new Error('Gagal mengunduh berkas.');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    };


    /* ---------- pagination (di sisi tampilan; default: 10 per halaman) ---------- */
    App.pgState = {};
    App.pgRedraw = {};
    App.pgGet = (k) => App.pgState[k] || (App.pgState[k] = { size: '10', page: 1 });
    App.pgReset = (k) => { App.pgGet(k).page = 1; };
    // Potong array sesuai pengaturan; kembalikan { items, bar } (bar = HTML kontrol halaman)
    App.paginate = function (k, arr, opsi) {
        const st = App.pgGet(k);
        const total = arr.length;
        const size = st.size === 'all' ? Math.max(total, 1) : Number(st.size);
        const pages = Math.max(1, Math.ceil(total / size));
        if (st.page > pages) st.page = pages;
        if (st.page < 1) st.page = 1;
        const a = (st.page - 1) * size;
        const items = st.size === 'all' ? arr : arr.slice(a, a + size);
        let bar = '';
        if (total > 10 || String(st.size) !== '10' || (opsi && opsi.selalu)) {
            const opt = [['all', 'Semua'], ['10', '10'], ['15', '15'], ['20', '20']]
                .map(([v, l]) => `<option value="${v}" ${String(st.size) === v ? 'selected' : ''}>${l}</option>`).join('');
            const info = total ? `${a + 1}–${a + items.length} dari ${total}` : '0 data';
            bar = `<div class="pager no-print">
                <label class="pager-size small muted">Tampilkan <select data-change="pgSize" data-pg="${k}" aria-label="Jumlah data per halaman">${opt}</select></label>
                <span class="small muted pager-info">${info}</span>
                ${pages > 1 ? `<div class="pager-nav">
                    <button class="btn sm" data-act="pgGo" data-pg="${k}" data-n="-1" ${st.page <= 1 ? 'disabled' : ''} aria-label="Halaman sebelumnya">‹</button>
                    <span class="small">Hal <b>${st.page}</b>/${pages}</span>
                    <button class="btn sm" data-act="pgGo" data-pg="${k}" data-n="1" ${st.page >= pages ? 'disabled' : ''} aria-label="Halaman berikutnya">›</button></div>` : ''}
            </div>`;
        }
        return { items, bar };
    };
    App.changes.pgSize = (el) => {
        const st = App.pgGet(el.dataset.pg);
        st.size = el.value;
        st.page = 1;
        const fn = App.pgRedraw[el.dataset.pg];
        if (fn) fn();
    };
    App.actions.pgGo = (el) => {
        const st = App.pgGet(el.dataset.pg);
        st.page += Number(el.dataset.n);
        const fn = App.pgRedraw[el.dataset.pg];
        if (fn) fn();
        const v = App.$('#view');
        if (v) v.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    /* ---------- toast (ringkas) & notify popup (utama) & dialog form ---------- */
    const NFY = {
        ok: { title: 'Berhasil', icon: 'check', btn: 'Mengerti' },
        err: { title: 'Terjadi kesalahan', icon: 'alert', btn: 'Tutup' },
        info: { title: 'Informasi', icon: 'info', btn: 'Mengerti' },
        warn: { title: 'Perhatian', icon: 'alert', btn: 'Mengerti' },
        welcome: { title: 'Selamat datang', icon: 'check', btn: 'Mulai' }
    };

    App.toast = function (msg, type) {
        const box = App.$('#toasts');
        if (!box) return;
        const el = document.createElement('div');
        el.className = 'toast ' + (type === 'err' ? 'err' : type === 'warn' ? 'warn' : 'ok');
        const iconSvg = type === 'err' || type === 'warn' ? App.icon('alert') : App.icon('check');
        el.innerHTML = `<span class="toast-ico">${iconSvg}</span><span class="toast-msg">${App.esc(msg)}</span>`;
        box.appendChild(el);
        setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 280); }, type === 'err' ? 5500 : 3200);
    };

    /** Popup notifikasi modern. App.notify(msg) | App.notify(msg, 'err') | App.notify({ type, title, message, button }) */
    App.notify = function (msgOrOpts, type) {
        const opts = msgOrOpts && typeof msgOrOpts === 'object'
            ? msgOrOpts
            : { message: msgOrOpts, type: type || 'info' };
        const kind = opts.type || 'info';
        const meta = NFY[kind] || NFY.info;
        const title = opts.title || meta.title;
        const message = opts.message != null ? String(opts.message) : '';
        const btn = opts.button || meta.btn;
        const root = App.$('#nfyRoot');
        if (!root) { App.toast(message || title, kind === 'err' ? 'err' : 'ok'); return; }
        root.hidden = false;
        root.setAttribute('role', 'alertdialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-labelledby', 'nfyTitle');
        root.innerHTML = `
            <div class="nfy-backdrop" data-act="closeNotify"></div>
            <div class="nfy-card nfy-${App.esc(kind)}" role="document">
                <div class="nfy-glow" aria-hidden="true"></div>
                <div class="nfy-ico" aria-hidden="true">${App.icon(meta.icon)}</div>
                <h3 id="nfyTitle">${App.esc(title)}</h3>
                ${message ? `<p class="nfy-msg">${App.esc(message)}</p>` : ''}
                <div class="nfy-actions">
                    <button type="button" class="btn primary nfy-btn" data-act="closeNotify" autofocus>${App.esc(btn)}</button>
                </div>
            </div>`;
        document.body.classList.add('nfy-open');
        const b = App.$('.nfy-btn', root);
        if (b) setTimeout(() => b.focus(), 40);
        return root;
    };
    App.closeNotify = () => {
        const root = App.$('#nfyRoot');
        if (!root || root.hidden) return;
        const card = App.$('.nfy-card', root);
        if (card) card.classList.add('nfy-out');
        setTimeout(() => {
            root.hidden = true;
            root.innerHTML = '';
            document.body.classList.remove('nfy-open');
        }, 180);
    };
    App.actions.closeNotify = () => App.closeNotify();
    App.fail = (e) => {
        const msg = e && e.message ? e.message : String(e);
        App.notify({ type: 'err', title: 'Terjadi kesalahan', message: msg });
    };

    App.dialog = function (html) {
        const d = App.$('#dlg');
        d.innerHTML = html;
        if (!d.open) d.showModal();
        return d;
    };
    App.closeDialog = () => {
        const d = App.$('#dlg');
        if (d && d.open) d.close();
    };

    /* ---------- navigasi ---------- */
    function tabsFor(user) {
        const t = [{ id: 'beranda', label: 'Beranda', icon: 'home' }];
        if (!user) return t;
        const ada = (i) => App.has(i);
        const G1 = 'Pencatatan', G2 = 'Pantau & Laporan', G3 = 'Data & Sistem';
        if (ada('jimpitan.lihat')) t.push({ id: 'setoran', label: 'Setor Jimpitan', icon: 'cash', group: G1 });
        if (ada('iuran.lihat')) t.push({ id: 'iuran', label: 'Iuran Wajib', icon: 'wallet', group: G1 });
        if (ada('tabungan.lihat')) t.push({ id: 'tabungan', label: 'Tabungan', icon: 'piggy', group: G1 });
        if (ada('sewa.lihat')) t.push({ id: 'pemasukanlain', label: 'Pemasukan Lainnya', icon: 'tag', group: G1 });
        if (ada('pengeluaran.lihat')) t.push({ id: 'pengeluaran', label: 'Pengeluaran', icon: 'out', group: G1 });
        if (ada('jimpitan.lihat')) {
            t.push({ id: 'kalender', label: 'Kalender', icon: 'cal', group: G2 });
            t.push({ id: 'tunggakan', label: 'Tunggakan', icon: 'alert', group: G2 });
        }
        if (ada('kas.lihat')) t.push({ id: 'kas', label: 'Buku Kas', icon: 'book', group: G2 });
        if (ada('laporan.lihat')) t.push({ id: 'laporan', label: 'Laporan', icon: 'chart', group: G2 });
        if (ada('warga.lihat')) t.push({ id: 'warga', label: 'Warga', icon: 'users', group: G3 });
        if (ada('sistem.kelola')) t.push({ id: 'pengaturan', label: 'Pengaturan', icon: 'gear', group: G3 });
        return t;
    }

    /* ---------- sidebar: terbuka / ciut (ikon saja) / tersembunyi; di HP berupa laci ---------- */
    const SB = (App.sidebar = {
        mode: 'open',                                   // open | mini | hidden (desktop)
        drawer: false,                                  // laci terbuka (HP)
        mq: window.matchMedia ? window.matchMedia('(max-width: 900px)') : { matches: false },
        load() { const v = store('get', 'ekas_sidebar'); if (['open', 'mini', 'hidden'].includes(v)) this.mode = v; },
        save() { store('set', 'ekas_sidebar', this.mode); },
        mobile() { return !!this.mq.matches; },
        ada() { return !!App.user; },                   // tamu hanya punya Beranda → tanpa sidebar
        apply() {
            const b = document.body;
            const ada = this.ada();
            b.classList.toggle('no-sb', !ada);
            b.classList.toggle('sb-open', ada && !this.mobile() && this.mode === 'open');
            b.classList.toggle('sb-mini', ada && !this.mobile() && this.mode === 'mini');
            b.classList.toggle('sb-hidden', ada && !this.mobile() && this.mode === 'hidden');
            b.classList.toggle('sb-drawer', ada && this.mobile() && this.drawer);
            const tampil = this.mobile() ? this.drawer : this.mode !== 'hidden';
            const btn = App.$('#sbToggle');
            if (btn) btn.setAttribute('aria-expanded', String(!!tampil));
            const bd = App.$('#sbBackdrop');
            if (bd) bd.setAttribute('aria-hidden', String(!(this.mobile() && this.drawer)));
            this.ukurTopbar();
        },
        ukurTopbar() {
            const t = App.$('#topbar');
            if (t) document.documentElement.style.setProperty('--topbar-h', t.offsetHeight + 'px');
        },
        toggle() {                                      // tombol ☰ di topbar
            if (this.mobile()) { this.drawer = !this.drawer; }
            else { this.mode = this.mode === 'hidden' ? 'open' : 'hidden'; this.save(); }
            this.apply();
        },
        mini() {                                        // tombol ciutkan di dasar sidebar
            if (this.mobile()) { this.drawer = false; }
            else { this.mode = this.mode === 'mini' ? 'open' : 'mini'; this.save(); }
            this.apply();
        },
        tutup() { if (this.drawer) { this.drawer = false; this.apply(); } }
    });
    SB.load();
    const tbEl = document.getElementById('topbar');
    if (tbEl && window.ResizeObserver) new ResizeObserver(() => SB.ukurTopbar()).observe(tbEl);
    App.actions.sbToggle = () => SB.toggle();
    App.actions.sbMini = () => SB.mini();
    App.actions.sbClose = () => SB.tutup();
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (App.$('#nfyRoot') && !App.$('#nfyRoot').hidden) { App.closeNotify(); return; }
        SB.tutup();
    });
    window.addEventListener('resize', () => { if (!SB.mobile()) SB.drawer = false; SB.apply(); });

    App.go = function (tab) {
        App.tab = tab;
        try { history.replaceState(null, '', '#' + tab); } catch (_) { /* abaikan */ }
        SB.drawer = false;                              // HP: tutup laci setelah memilih menu
        App.render();
    };

    /* Render user area & theme toggle */
    App.renderUserArea = function () {
        const ua = App.$('#userArea');
        if (!ua) return;
        const themeBtn = `<button class="theme-btn" data-act="toggleTheme" title="${App.theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}" aria-label="Ganti mode tampilan">${App.icon(App.theme === 'light' ? 'moon' : 'sun')}</button>`;
        if (App.user) {
            const initial = (App.user.nama || 'U').slice(0, 1).toUpperCase();
            ua.innerHTML = `
                <div class="user-chip">
                    <div class="user-avatar">${App.esc(initial)}</div>
                    <div class="user-info">
                        <b>${App.esc(App.user.nama)}</b>
                        <span>${App.esc(App.user.role_nama || App.ROLE_LABEL[App.user.role] || App.user.role)}${App.user.rt ? ' · RT ' + App.esc(App.user.rt) : ''}</span>
                    </div>
                </div>
                ${themeBtn}
                <button class="btn sm ghost" data-act="logout" title="Keluar dari akun">Keluar</button>`;
        } else {
            ua.innerHTML = `
                ${themeBtn}
                <button class="btn sm primary" data-act="loginDialog">Masuk</button>`;
        }
    };

    App.render = async function () {
        App.timers.forEach(clearInterval);
        App.timers = [];
        const tabs = tabsFor(App.user);
        if (!tabs.some((t) => t.id === App.tab)) App.tab = 'beranda';

        let grup = null;
        App.$('#tabs').innerHTML = tabs.map((t) => {
            const head = t.group && t.group !== grup ? `<div class="nav-group">${App.esc(t.group)}</div>` : (!t.group && grup ? '<div class="nav-sep"></div>' : '');
            grup = t.group || null;
            return head + `<button class="nav-item ${t.id === App.tab ? 'active' : ''}" data-act="go" data-tab="${t.id}" title="${App.esc(t.label)}" ${t.id === App.tab ? 'aria-current="page"' : ''}>${App.icon(t.icon)}<span class="nav-label">${App.esc(t.label)}</span></button>`;
        }).join('');

        App.renderUserArea();
        SB.apply();

        const root = App.$('#view');
        const view = App.views[App.tab];
        root.innerHTML = App.loading();
        try {
            await view(root);
        } catch (e) {
            root.innerHTML = `<div class="card empty">${App.esc(e.message || 'Terjadi kesalahan.')}</div>`;
        }
    };

    /* ---------- login / logout ---------- */
    App.actions.loginDialog = () => {
        const d = App.dialog(`
            <div class="dlg-auth">
                <div class="dlg-auth-head">
                    <div class="dlg-auth-mark" aria-hidden="true">${App.icon('wallet')}</div>
                    <div>
                        <h3>Masuk E-Kas</h3>
                        <p class="small muted">Gunakan akun pengurus untuk mengelola kas RW.</p>
                    </div>
                </div>
                <form data-form="login" autocomplete="on">
                    <div class="form-grid">
                        <div class="full"><label class="f" for="lu">Username</label><input id="lu" name="username" autocomplete="username" required maxlength="50" placeholder="Username akun"></div>
                        <div class="full"><label class="f" for="lp">Password</label><input id="lp" name="password" type="password" autocomplete="current-password" required maxlength="200" placeholder="••••••••"></div>
                    </div>
                    <div class="dlg-actions">
                        <button type="button" class="btn" data-act="closeDialog">Batal</button>
                        <button type="submit" class="btn primary">Masuk</button>
                    </div>
                </form>
            </div>`);
        setTimeout(() => App.$('#lu', d) && App.$('#lu', d).focus(), 40);
    };
    App.actions.closeDialog = () => App.closeDialog();

    App.forms.login = async (f) => {
        const btn = App.$('button[type=submit]', f);
        btn.disabled = true;
        try {
            const r = await App.api('/api/auth/login', {
                method: 'POST',
                body: { username: f.username.value, password: f.password.value }
            });
            App.token = r.token;
            App.user = r.user;
            store('set', 'jimpitan_token', r.token);
            App.closeDialog();
            const peran = r.user.role_nama || App.ROLE_LABEL[r.user.role] || r.user.role;
            App.notify({
                type: 'welcome',
                title: 'Selamat datang',
                message: `Halo, ${r.user.nama}. Anda masuk sebagai ${peran}${r.user.rt ? ' · RT ' + r.user.rt : ''}.`,
                button: 'Mulai'
            });
            // Semua peran (admin, bendahara, RT) langsung ke Beranda/Dashboard setelah login.
            App.tab = 'beranda';
            App.render();
        } catch (e) {
            App.notify({
                type: 'err',
                title: 'Gagal masuk',
                message: (e && e.message) ? e.message : 'Username atau password tidak sesuai.',
                button: 'Coba lagi'
            });
            btn.disabled = false;
            const pw = App.$('#lp', f);
            if (pw) { pw.focus(); pw.select(); }
        }
    };

    App.logout = function (silent) {
        App.token = null;
        App.user = null;
        store('del', 'jimpitan_token');
        App.tab = 'beranda';
        if (!silent) {
            App.notify({ type: 'info', title: 'Anda telah keluar', message: 'Sesi berakhir. Silakan masuk lagi bila ingin mengelola data.', button: 'Tutup' });
        }
        App.render();
    };
    App.actions.logout = () => App.logout(false);
    App.actions.go = (el) => App.go(el.dataset.tab);

    /* ---------- Ganti Mode Tema ---------- */
    App.actions.toggleTheme = () => {
        App.theme = App.theme === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', App.theme);
        store('set', 'jimpitan_theme', App.theme);
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = App.theme === 'light' ? '#f3f7f7' : '#071012';
        App.renderUserArea();
        window.dispatchEvent(new Event('resize'));
    };

    /* ---------- delegasi event ---------- */
    document.addEventListener('click', (e) => {
        const t = e.target.closest('[data-act]');
        if (!t) return;
        if (t.tagName === 'A' && t.getAttribute('href') && t.getAttribute('target') !== '_blank') e.preventDefault();
        const fn = App.actions[t.dataset.act];
        if (fn) {
            Promise.resolve(fn(t, e)).catch(App.fail);
        }
    });
    document.addEventListener('submit', (e) => {
        const f = e.target.closest('form[data-form]');
        if (!f) return;
        e.preventDefault();
        const fn = App.forms[f.dataset.form];
        if (fn) Promise.resolve(fn(f, e)).catch(App.fail);
    });
    document.addEventListener('change', (e) => {
        const t = e.target.closest('[data-change]');
        if (!t) return;
        const fn = App.changes[t.dataset.change];
        if (fn) Promise.resolve(fn(t, e)).catch(App.fail);
    });
    document.addEventListener('input', (e) => {
        const t = e.target.closest('[data-input]');
        if (!t) return;
        const fn = App.changes[t.dataset.input];
        if (fn) fn(t, e);
    });

    /* ---------- mulai ---------- */
    App.start = async function () {
        const hash = location.hash.replace('#', '');
        if (hash) App.tab = hash === 'sewa' ? 'pemasukanlain' : hash;
        App.token = store('get', 'jimpitan_token');
        if (App.token) {
            try {
                const r = await App.api('/api/me');
                App.user = r.user;
            } catch (_) {
                App.token = null;
                store('del', 'jimpitan_token');
            }
        }
        App.render();
        // judul dari pengaturan publik
        try {
            const r = await App.api('/api/pengaturan');
            if (r.pengaturan.nama_web) App.$('#brandTitle').textContent = r.pengaturan.nama_web;
            if (r.pengaturan.subjudul) App.$('#brandSub').textContent = r.pengaturan.subjudul;
        } catch (_) { /* gunakan teks bawaan */ }
    };
})();
