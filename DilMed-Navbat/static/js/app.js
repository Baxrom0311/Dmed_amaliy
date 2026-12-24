/* DilMed-Navbat — barcha oynalar (bemor, shifokor, admin, tablo) va yo'naltirish */
(function () {
  const { icon, esc, $, $$, fmtDate, fmtFull, fmtDT, iso, parseD, initials, age, status, role, toast, modal, confirmBox, field, select, WD, WD_SHORT, WEEK } = UI;
  const root = document.getElementById('app');
  let ME = null;          // kirgan foydalanuvchi
  let timer = null;       // jonli yangilanish taymeri
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };
  const BLOOD = ['', 'O(I) Rh+', 'O(I) Rh−', 'A(II) Rh+', 'A(II) Rh−', 'B(III) Rh+', 'B(III) Rh−', 'AB(IV) Rh+', 'AB(IV) Rh−'];

  /* ================= YO'NALTIRISH ================= */
  const ROUTES = {
    patient: [
      [/^#?\/?$/, pHome], [/^#\/doctors(?:\?h=(\d+))?$/, pDoctors], [/^#\/doctors\/(\d+)$/, pBook],
      [/^#\/appointments$/, pAppointments], [/^#\/history$/, pHistory], [/^#\/profile$/, pProfile], [/^#\/notifications$/, pNotifs]
    ],
    doctor: [
      [/^#?\/?$/, dToday], [/^#\/requests$/, dRequests], [/^#\/schedule$/, dSchedule], [/^#\/patients$/, dPatients],
      [/^#\/patients\/(\d+)$/, dPatient], [/^#\/profile$/, sProfile], [/^#\/notifications$/, sNotifs]
    ],
    admin: [
      [/^#?\/?$/, aDash], [/^#\/doctors$/, aDoctors], [/^#\/users$/, aUsers], [/^#\/departments$/, aDepartments],
      [/^#\/appointments$/, aAppointments], [/^#\/audit$/, aAudit], [/^#\/profile$/, sProfile]
    ]
  };

  async function route() {
    clearInterval(timer); timer = null;
    const h = location.hash || '#/';
    const board = h.match(/^#\/board(?:\/(\d+))?$/);
    if (board) return vBoard(board[1]);
    if (!ME) {
      try { ME = (await API.get('/auth/me')).user || null; } catch (e) { ME = null; }
    }
    if (!ME) return vAuth(h === '#/register' ? 'register' : 'login');
    if (h === '#/login' || h === '#/register') return go('#/');
    const list = ROUTES[ME.role] || [];
    for (const [re, fn] of list) {
      const m = h.match(re);
      if (m) {
        try { await fn(...m.slice(1)); }
        catch (e) {
          if (e.status === 401) { ME = null; return vAuth('login'); }
          console.error(e); toast(e.message, true);
        }
        window.scrollTo(0, 0);
        return;
      }
    }
    go('#/');
  }
  window.addEventListener('hashchange', route);

  async function logout() {
    try { await API.post('/auth/logout'); } catch (e) { /* */ }
    ME = null; go('#/login');
  }

  /* ================= KIRISH / RO'YXATDAN O'TISH ================= */
  function vAuth(mode) {
    document.title = 'Kirish — DilMed-Navbat';
    root.innerHTML = `<div class="auth">
      <aside class="auth-side">
        <div class="brand"><span class="logo inv"><i></i></span><span>DilMed-<b>Navbat</b></span></div>
        <div class="auth-copy">
          <span class="pill"><i></i>Bitta kirish — uch xil oyna</span>
          <h1>Shifoxonada navbat kutmang — navbat sizni kutsin</h1>
          <p>Login va parolingizni kiriting. Tizim kimligingizni o'zi aniqlaydi va faqat sizga kerakli oynani ochadi.</p>
        </div>
        <div class="role-cards">
          <div class="role-card"><span class="rc-ico sun">${icon('ticket')}</span><b>Bemor</b><span>Chiptasi, navbati, shifokorlar va kasallik tarixi</span></div>
          <div class="role-card"><span class="rc-ico white">${icon('steth')}</span><b>Shifokor</b><span>Bugungi qabul, so'rovlar, ish vaqti va xulosalar</span></div>
          <div class="role-card"><span class="rc-ico night">${icon('shield')}</span><b>Admin</b><span>Shifokorlar, foydalanuvchilar, bo'limlar va jurnal</span></div>
        </div>
      </aside>
      <main class="auth-main"><div class="auth-box">
        <h2 class="display">${mode === 'login' ? 'Xush kelibsiz' : "Ro'yxatdan o'tish"}</h2>
        <p class="muted" style="margin:0">${mode === 'login' ? 'Davom etish uchun hisobingizga kiring.' : "Bemor sifatida hisob yarating — bu bir daqiqa oladi."}</p>
        <div class="tabs"><button type="button" class="${mode === 'login' ? 'on' : ''}" data-m="login">Kirish</button><button type="button" class="${mode === 'register' ? 'on' : ''}" data-m="register">Ro'yxatdan o'tish</button></div>
        <div class="form-msg bad hidden" id="amsg"></div>
        ${mode === 'login' ? `
        <form id="af" novalidate>
          <div class="field"><label>Login</label><div class="input-ico">${icon('user')}<input class="input" name="login" autocomplete="username" placeholder="Loginingiz" required></div></div>
          <div class="field"><label>Parol</label><div class="input-ico">${icon('lock')}<input class="input" type="password" name="password" autocomplete="current-password" placeholder="••••••••" required></div></div>
          <button class="btn btn-primary btn-block" style="height:52px;margin-top:6px">Kirish ${icon('arrow')}</button>
        </form>
        <div class="notice" style="margin:16px 0 0">${icon('info')}<span>Shifokor va admin hisoblarini shifoxona ma'muriyati beradi. Ro'yxatdan o'tish faqat bemorlar uchun.</span></div>
        <div class="demo"><div style="margin-bottom:6px" class="muted">Sinov hisoblari (bosing — o'zi to'ldiriladi):</div>
          <div class="demo-row" data-l="bemor" data-p="Bemor2026!"><span>Bemor</span><b>bemor / Bemor2026!</b></div>
          <div class="demo-row" data-l="shifokor" data-p="Shifokor2026!"><span>Shifokor</span><b>shifokor / Shifokor2026!</b></div>
          <div class="demo-row" data-l="admin" data-p="Admin2026!"><span>Admin</span><b>admin / Admin2026!</b></div>
        </div>` : `
        <form id="af" novalidate>
          ${field("To'liq ism (F.I.Sh.)", 'full_name', '', 'text', 'required placeholder="Masalan: Dilfuza Kamoladdinova"')}
          <div class="grid-2">${field('Telefon', 'phone', '', 'tel', 'placeholder="+998 90 123 45 67" required')}${field("Tug'ilgan sana", 'birth_date', '', 'date', 'required')}</div>
          <div class="grid-2">${field('Login', 'login', '', 'text', 'autocomplete="username" placeholder="kamida 3 belgi" required')}${field('Parol', 'password', '', 'password', 'autocomplete="new-password" placeholder="kamida 6 belgi" required')}</div>
          ${select('Jinsi', 'gender', [['ayol', 'Ayol'], ['erkak', 'Erkak']], 'ayol')}
          <button class="btn btn-primary btn-block" style="height:50px;margin-top:4px">Hisob yaratish ${icon('arrow')}</button>
          <p class="tiny muted" style="text-align:center;margin-top:14px">Shifokor va admin hisoblarini shifoxona ma'muriyati yaratadi.</p>
        </form>`}
      </div></main></div>`;
    $$('.tabs button').forEach((b) => b.onclick = () => go(b.dataset.m === 'login' ? '#/login' : '#/register'));
    $$('.demo-row').forEach((r) => r.onclick = () => { $('[name=login]').value = r.dataset.l; $('[name=password]').value = r.dataset.p; });
    $('#af').onsubmit = async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target).entries());
      const msg = $('#amsg'), btn = $('#af button'); btn.disabled = true; msg.classList.add('hidden');
      try {
        const r = await API.post(mode === 'login' ? '/auth/login' : '/auth/register', data);
        ME = r.user;
        toast(`Xush kelibsiz, ${ME.full_name.split(' ')[0]}!`);
        go('#/');
      } catch (err) { msg.textContent = err.message; msg.classList.remove('hidden'); btn.disabled = false; }
    };
  }

  /* ================= BEMOR: KARKAS ================= */
  function pShell(active, inner) {
    document.title = 'DilMed-Navbat';
    const nav = [['#/', 'Bosh sahifa', 'home'], ['#/doctors', 'Shifokorlar', 'doctors'], ['#/appointments', 'Navbatlarim', 'appointments'], ['#/history', 'Kasallik tarixi', 'history']];
    root.innerHTML = `<header class="topbar"><div class="wrap">
        <a href="#/" class="brand"><span class="logo"><i></i></span><span>DilMed-<b>Navbat</b></span></a>
        <nav class="nav">${nav.map(([h, t, k]) => `<a href="${h}" class="${active === k ? 'on' : ''}">${t}</a>`).join('')}</nav>
        <div class="top-right">
          <a href="#/notifications" class="icon-btn" title="Bildirishnomalar">${icon('bell')}<span class="dot hidden" id="ndot"></span></a>
          <button class="ticket-btn" id="myTicket">${icon('ticket')}Mening chiptam</button>
          <div class="user-chip" id="uchip"><span class="avatar">${esc(initials(ME.full_name))}</span>${esc(ME.full_name.split(' ')[0])}</div>
        </div></div></header>
      <div id="view">${inner}</div>
      <footer class="footer"><div class="wrap"><span>© 2026 DilMed-Navbat. Shifoxonalar uchun elektron navbat tizimi.</span><span>Navbat olish bepul va tezkor.</span></div></footer>`;
    $('#myTicket').onclick = showMyTicket;
    $('#uchip').onclick = (e) => {
      e.stopPropagation();
      const old = $('.menu'); if (old) return old.remove();
      const m = document.createElement('div'); m.className = 'menu';
      m.innerHTML = `<div style="padding:10px 12px 8px"><b>${esc(ME.full_name)}</b><div class="tiny muted">@${esc(ME.login)} · Bemor</div></div><hr>
        <a href="#/profile">${icon('user')}Profil</a><a href="#/history">${icon('heart')}Kasallik tarixi</a>
        <a href="#/appointments">${icon('cal')}Navbatlarim</a><a href="#/notifications">${icon('bell')}Bildirishnomalar</a><hr>
        <button id="lo">${icon('logout')}Chiqish</button>`;
      $('#uchip').appendChild(m);
      $('#lo', m).onclick = logout;
      setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }));
    };
    API.get('/notifications/unread').then((r) => { if (r.count > 0) $('#ndot')?.classList.remove('hidden'); }).catch(() => {});
  }

  function ticketCard(t) {
    if (!t) return `<div class="ticket ticket-empty">
        <div class="ticket-top"><span>Sizning chiptangiz</span><span class="badge b-gray">Faol navbat yo'q</span></div>
        <div class="ticket-no">— — —</div><div class="ticket-sep"></div>
        <h4>Hozircha navbatingiz yo'q</h4><div class="meta">Shifokorni tanlang va bir necha soniyada chipta oling.</div>
        <div class="ticket-actions"><a class="btn btn-primary btn-sm" href="#/doctors">Navbat olish ${icon('arrow', 'sm')}</a></div></div>`;
    const today = t.date === t.today;
    let badge;
    if (t.status === 'in_progress') badge = '<span class="badge b-green">Sizni chaqirishdi!</span>';
    else if (t.status === 'pending') badge = '<span class="badge b-amber">Tasdiq kutilmoqda</span>';
    else if (t.status === 'cancel_requested') badge = "<span class=\"badge b-blue\">Bekor so'ralgan</span>";
    else if (!today) badge = `<span class="badge b-teal">${fmtDate(t.date)}</span>`;
    else badge = `<span class="badge b-sun">${t.ahead === 0 ? 'Navbatingiz keldi' : t.ahead + ' kishi qoldi'}</span>`;
    const wait = t.status === 'in_progress' ? `Xonaga kiring: ${esc(t.room)}-xona`
      : today ? `Taxminiy kutish: ~${t.wait_min} daqiqa` : `${fmtDate(t.date, true)}, soat ${esc(t.time)}`;
    const strip = queueStrip(t, today);
    return `<div class="ticket">
        <div class="ticket-top"><span>Sizning chiptangiz</span>${badge}</div>
        <div class="ticket-no">${esc(t.ticket)}</div>
        ${strip}
        <div class="ticket-sep"></div>
        <div class="ticket-foot"><div><h4>${esc(t.specialty)} · ${esc(t.room)}-xona</h4><div class="meta">${esc(t.doctor)} · ${today ? 'bugun' : fmtDate(t.date)} ${esc(t.time)}</div></div>
          ${today && t.status === 'confirmed' ? `<div class="wait"><span>Taxminiy kutish</span><b>~${t.wait_min} daq</b></div>` : `<div class="wait"><span>${t.status === 'in_progress' ? 'Xonaga kiring' : 'Holat'}</span><b class="sm">${t.status === 'in_progress' ? esc(t.room) + '-xona' : status(t.status)}</b></div>`}</div></div>
      ${today && t.now_serving ? `<div class="now-card"><span>Hozir qabulda</span><b>${esc(t.now_serving)}</b></div>` : ''}`;
  }

  // Navbat qatori: hozir qabuldagi chiptadan siznikigacha (ko'pi bilan 5 ta katak)
  function queueStrip(t, today) {
    if (!today || !t.now_serving || t.status !== 'confirmed') return '';
    const cur = parseInt(t.now_serving, 10), me = parseInt(t.ticket, 10);
    if (!(me > cur)) return '';
    const pad = (n) => String(n).padStart(3, '0');
    let cells = [];
    if (me - cur <= 4) for (let n = cur; n <= me; n++) cells.push(n);
    else cells = [cur, cur + 1, null, me - 1, me];
    return `<div class="qstrip" aria-label="Navbat: ${pad(cur)} qabulda, ${t.ahead} kishi sizdan oldin, ${esc(t.ticket)} siz">
        ${cells.map((n) => n === null ? '<span class="gap">…</span>' : `<span class="${n === cur ? 'now' : n === me ? 'me' : ''}">${pad(n)}</span>`).join('')}</div>
      <div class="qstrip-lbl"><span>Qabulda</span><span>Siz</span></div>`;
  }

  async function showMyTicket() {
    const r = await API.get('/patient/home');
    const t = r.ticket;
    modal({
      title: 'Mening chiptam', sub: t ? `${esc(t.doctor)} · ${esc(t.hospital)}` : '', ok: t ? "Navbatlarimga o'tish" : 'Navbat olish', cancel: 'Yopish',
      body: `<div class="ticket-wrap" style="max-width:none;margin-bottom:30px">${ticketCard(t)}</div>`
    }).then((x) => { if (x) go(t ? '#/appointments' : '#/doctors'); });
  }

  /* ---------- Bemor: bosh sahifa ---------- */
  async function pHome() {
    const r = await API.get('/patient/home');
    pShell('home', `
      <section class="hero"><div class="wrap">
        <div>
          <span class="pill"><i></i>Salom, ${esc(ME.full_name.split(' ')[0])}!${r.ticket && r.ticket.date === r.ticket.today ? ' Bugun navbatingiz bor' : ''}</span>
          <h1>Shifoxonada navbat kutmang — navbat sizni kutsin</h1>
          <p class="lead">Uydan chiqmasdan shifokorga navbat oling va navbatingiz qachon kelishini jonli kuzating.</p>
          <div class="actions"><a class="btn btn-white" href="#/doctors">Navbat olish ${icon('arrow')}</a>${r.hospitals[0] ? `<a class="btn btn-outline-w" style="height:50px" href="#/board/${r.ticket ? r.ticket.hospital_id : r.hospitals[0].id}" target="_blank">${icon('tv')}Navbat tablosi</a>` : ''}</div>
        </div>
        <div class="ticket-wrap" id="tw">${ticketCard(r.ticket)}</div>
      </div></section>
      ${statusBlock(r.ticket)}
      <section class="wrap info-cards">${infoCards(r)}</section>
      <section class="section" style="padding-bottom:20px"><div class="wrap">
        <div class="sec-head"><div><h2>Tez navbat olish</h2><p>Bugun bo'sh vaqti bor shifokorlar</p></div>
          <a class="btn btn-ghost" href="#/doctors">Barcha shifokorlar ${icon('arrow')}</a></div>
        <div class="doc-grid" id="quick"><div class="card empty" style="grid-column:1/-1">Yuklanmoqda…</div></div>
      </div></section>
      <section class="section" style="background:linear-gradient(180deg,#f6fcfb,#f2f9f7)"><div class="wrap">
        <h2>Qanday ishlaydi</h2>
        <div class="steps">
          ${[['steth', '01', 'Shifokorni tanlang', "Shifoxona, bo'lim va shifokorni tanlang — har birida nechta kishi kutayotgani ko'rinadi."],
            ['ticket', '02', 'Chipta oling', "Qulay kun va vaqtni belgilang. Shifokor tasdiqlaydi — javob bermasa, qabuldan 1 soat oldin chipta o'zi tasdiqlanadi."],
            ['phone', '03', 'Jonli kuzating', "Navbatingiz yaqinlashganini shu sahifada ko'rib, o'z vaqtida yetib keling."]]
            .map(([i, n, t, d]) => `<div class="card step"><div class="top"><span class="sq-ico">${icon(i)}</span><span class="num">${n}</span></div><h3>${t}</h3><p>${d}</p></div>`).join('')}
        </div>
      </div></section>
      <section class="section" style="background:var(--mint);padding-bottom:70px"><div class="wrap">
        <div class="sec-head"><div><h2>Shifoxonani tanlang</h2><p>Navbat olish uchun kerakli shifoxonani oching.</p></div>
          <div class="search">${icon('search')}<input class="input" id="hq" placeholder="Shifoxona nomi yoki manzili"></div></div>
        <div class="hosp-grid" id="hl"></div>
      </div></section>`);
    const draw = (q) => {
      const list = r.hospitals.filter((h) => !q || (h.name + ' ' + h.address).toLowerCase().includes(q.toLowerCase()));
      $('#hl').innerHTML = list.map((h) => `<div class="card hosp"><h3>${esc(h.name)}</h3>
        <div class="info-row">${icon('pin')}${esc(h.address)}</div><div class="info-row">${icon('clock')}${esc(h.hours)}</div>
        <div class="info-row">${icon('call')}${esc(h.phone)}</div>
        <div class="acts"><a class="btn btn-primary" href="#/doctors?h=${h.id}">Navbat olish ${icon('arrow')}</a>
        <a class="btn btn-ghost" href="#/board/${h.id}" target="_blank">${icon('tv')}Navbat tablosi</a></div></div>`).join('')
        || `<div class="card empty" style="grid-column:1/-1">Hech narsa topilmadi.</div>`;
    };
    draw('');
    $('#hq').oninput = (e) => draw(e.target.value.trim());
    quickDoctors();
    timer = setInterval(async () => {
      try {
        const x = await API.get('/patient/home');
        const tw = $('#tw'); if (tw) tw.innerHTML = ticketCard(x.ticket);
        const sb = $('#sblock'); if (sb) sb.outerHTML = statusBlock(x.ticket);
      } catch (e) { /* */ }
    }, 15000);
  }

  // "Navbatingiz holati" — 4 bosqich
  function statusBlock(t) {
    if (!t) return '<div id="sblock"></div>';
    const today = t.date === t.today;
    const st = t.status;
    const steps = [
      ['Chipta olindi', fmtDT(t.created_at), 'done'],
      st === 'pending' ? ['Shifokor tasdig\'i', 'Javob bo\'lmasa, qabuldan 1 soat oldin o\'zi tasdiqlanadi', 'cur'] : st === 'cancel_requested' ? ["Bekor so'ralgan", 'Javob bo\'lmasa, qabuldan 1 soat oldin o\'zi qabul qilinadi', 'cur'] : ['Shifokor tasdiqladi', 'Tasdiqlangan', 'done'],
      st === 'in_progress' ? ['Navbat keldi', 'Sizni chaqirishdi', 'done']
        : st === 'confirmed' && today ? ['Navbatda kutyapsiz', t.ahead ? `Oldingizda ${t.ahead} kishi` : 'Navbatingiz keldi', 'cur']
        : ['Navbatda kutish', today ? '—' : fmtDate(t.date, true), 'next'],
      st === 'in_progress' ? ['Qabulda', `${esc(t.room)}-xonaga kiring`, 'cur'] : ['Qabulga kirish', 'Chaqirilganda xabar keladi', 'next']
    ];
    return `<section class="wrap" id="sblock"><div class="card card-pad status-card">
        <div class="card-head"><h3>Navbatingiz holati</h3><span class="small muted">Sahifa har 15 soniyada o'zi yangilanadi</span></div>
        <ol class="steps4">${steps.map(([h, s2, k]) => `<li class="${k}"><i></i><b>${h}</b><span>${s2}</span></li>`).join('')}</ol></div></section>`;
  }

  function infoCards(r) {
    const n = r.next, rec = r.last_record, m = r.medical || {};
    const medTxt = [m.blood_type, m.allergies ? m.allergies : ''].filter(Boolean).join(' · ') || "Qon guruhi va allergiyani kiriting";
    return `
      <a class="card info-card" href="#/appointments"><span class="sq-ico">${icon('cal')}</span><span class="lbl">Keyingi navbat</span>
        <b>${n ? `${esc(n.specialty)} · ${fmtDate(n.date)}, ${esc(n.time)}` : "Boshqa navbat yo'q"}</b><span class="go">${n ? status(n.status).replace(/<[^>]+>/g, '') : 'Navbatlarim'} →</span></a>
      <a class="card info-card" href="#/history"><span class="sq-ico red">${icon('heart')}</span><span class="lbl">Oxirgi xulosa</span>
        <b>${rec ? esc(rec.diagnosis || rec.title || 'Yozuv') : "Hali xulosa yo'q"}</b><span class="go">Kasallik tarixini ochish →</span></a>
      <a class="card info-card" href="#/profile"><span class="sq-ico amber">${icon('drop')}</span><span class="lbl">Tibbiy ma'lumot</span>
        <b>${esc(medTxt)}</b><span class="go">Profilni tahrirlash →</span></a>`;
  }

  // Bugun bo'sh vaqti bor 3 ta shifokor
  async function quickDoctors() {
    const box = $('#quick'); if (!box) return;
    try {
      const docs = await API.get('/doctors');
      const today = iso(new Date());
      const open = docs.filter((d) => d.accepting && d.active !== 0);
      const res = [];
      for (const d of open) {
        if (res.length >= 3) break;
        const sl = await API.get(`/doctors/${d.id}/slots?date=${today}`).catch(() => null);
        const free = sl && sl.working ? sl.slots.filter((x) => x.free).map((x) => x.time) : [];
        if (free.length) res.push([d, free.slice(0, 3)]);
      }
      if (!$('#quick')) return;
      $('#quick').innerHTML = res.map(([d, fr]) => `<div class="card doc">
          <div class="doc-top"><span class="avatar md">${esc(initials(d.full_name))}</span><div><h3>${esc(d.full_name)}</h3><div class="small muted">${esc(d.specialty)} · ${esc(d.room)}-xona</div></div></div>
          <div class="slot-chips">${fr.map((x) => `<a href="#/doctors/${d.id}">${x}</a>`).join('')}</div>
          <a class="btn btn-primary" href="#/doctors/${d.id}">Navbat olish ${icon('arrow')}</a></div>`).join('')
        || `<div class="card empty" style="grid-column:1/-1">Bugun bo'sh vaqt qolmadi. <a href="#/doctors" style="color:var(--teal-600);font-weight:600">Boshqa kunga navbat oling</a></div>`;
    } catch (e) { box.innerHTML = ''; }
  }

  /* ---------- Bemor: shifokorlar ---------- */
  async function pDoctors(hid) {
    const [hosps, deps, docs] = await Promise.all([API.get('/hospitals'), API.get('/departments'), API.get('/doctors')]);
    let H = hid ? Number(hid) : (hosps[0] && hosps[0].id), D = 0, Q = '';
    pShell('doctors', `<div class="page"><div class="wrap">
      <div class="page-head"><div><h1>Shifokorni tanlang</h1><p>Bo'limni tanlang va o'zingizga qulay shifokorga navbat oling.</p></div>
        <div style="display:flex;gap:10px">${hosps.length > 1 ? `<select class="select" id="hs" style="width:260px">${hosps.map((h) => `<option value="${h.id}" ${h.id === H ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select>` : ''}
        <div class="search" style="width:280px">${icon('search')}<input class="input" id="dq" placeholder="Shifokor yoki mutaxassislik"></div></div></div>
      <div class="filters" id="fl"></div><div class="doc-grid" id="dl"></div></div></div>`);
    const draw = () => {
      const myDeps = deps.filter((d) => d.hospital_id === H);
      $('#fl').innerHTML = `<button class="chip ${D === 0 ? 'on' : ''}" data-d="0">Barchasi</button>` +
        myDeps.map((d) => `<button class="chip ${D === d.id ? 'on' : ''}" data-d="${d.id}">${esc(d.name)} <em>${d.doctors}</em></button>`).join('');
      $$('#fl .chip').forEach((c) => c.onclick = () => { D = Number(c.dataset.d); draw(); });
      const list = docs.filter((d) => d.hospital_id === H && (!D || d.department_id === D) &&
        (!Q || (d.full_name + ' ' + d.specialty + ' ' + d.department).toLowerCase().includes(Q)));
      $('#dl').innerHTML = list.map((d) => `<div class="card doc">
          <div class="doc-top"><span class="avatar md">${esc(initials(d.full_name))}</span><div><h3>${esc(d.full_name)}</h3><div class="small muted">${esc(d.specialty)}</div></div></div>
          <div class="doc-stats"><div><b>${d.queue_today}</b><span>bugun navbat</span></div><div><b>${esc(d.room)}</b><span>xona</span></div><div><b>${d.experience} yil</b><span>tajriba</span></div></div>
          ${d.accepting ? '' : `<div class="closed">${icon('info', 'sm')}<span>Hozir yozilish yopiq: ${esc(d.not_accepting_reason || 'sabab ko\'rsatilmagan')}</span></div>`}
          <a class="btn ${d.accepting ? 'btn-primary' : 'btn-ghost'}" href="#/doctors/${d.id}">${d.accepting ? 'Navbat olish' : "Batafsil ko'rish"} ${icon('arrow')}</a></div>`).join('')
        || `<div class="card empty" style="grid-column:1/-1"><span class="sq-ico">${icon('steth')}</span>Bu bo'limda shifokor topilmadi.</div>`;
    };
    draw();
    $('#dq').oninput = (e) => { Q = e.target.value.trim().toLowerCase(); draw(); };
    const hs = $('#hs'); if (hs) hs.onchange = () => { H = Number(hs.value); D = 0; draw(); };
  }

  /* ---------- Bemor: bron qilish ---------- */
  async function pBook(id) {
    const d = await API.get('/doctors/' + id);
    const days = []; const t0 = parseD(d.today);
    for (let i = 0; i < 14; i++) { const x = new Date(t0); x.setDate(t0.getDate() + i); days.push(x); }
    const workW = new Set(d.schedule.filter((s) => s.active).map((s) => s.weekday));
    let day = iso(days.find((x) => workW.has(x.getDay() || 7)) || days[0]), time = null;
    pShell('doctors', `<div class="page"><div class="wrap">
      <div class="crumbs"><a href="#/doctors?h=${d.hospital_id}">Shifokorlar</a>/<span>${esc(d.full_name)}</span></div>
      <div class="page-head"><div><h1>Navbat olish</h1><p>Kun va vaqtni tanlang. Shifokor tasdiqlagach chiptangiz faollashadi.</p></div></div>
      <div class="book">
        <div class="card doc-profile"><span class="avatar lg">${esc(initials(d.full_name))}</span><h3 style="font-size:20px">${esc(d.full_name)}</h3>
          <div class="muted">${esc(d.specialty)}</div>
          <div class="rows"><div class="kv"><span>Shifoxona</span><b>${esc(d.hospital)}</b></div><div class="kv"><span>Bo'lim</span><b>${esc(d.department)}</b></div>
          <div class="kv"><span>Xona</span><b>${esc(d.room)}</b></div><div class="kv"><span>Tajriba</span><b>${d.experience} yil</b></div><div class="kv"><span>Qabul davomiyligi</span><b>${d.slot_minutes} daqiqa</b></div></div>
          ${d.bio ? `<p class="small muted" style="text-align:left;margin:14px 0 0">${esc(d.bio)}</p>` : ''}
          <div class="week-sched"><div class="small" style="color:var(--ink);font-weight:600;margin-bottom:4px">Ish vaqti</div>
          ${WEEK.map((w) => { const s = d.schedule.find((x) => x.weekday === w.n); return `<div><span>${w.name[0].toUpperCase() + w.name.slice(1)}</span><b>${s && s.active ? `${s.start} – ${s.end}` : '<span class="muted" style="font-weight:400">dam olish</span>'}</b></div>`; }).join('')}</div>
        </div>
        <div class="card card-pad" id="bk"></div>
      </div></div></div>`);
    if (!d.accepting) {
      $('#bk').innerHTML = `<div class="empty"><span class="sq-ico">${icon('info')}</span><h3 style="color:var(--ink);margin-bottom:8px">Shifokor hozir yangi bemor qabul qilmayapti</h3>
        <p>Sabab: <b>${esc(d.not_accepting_reason || "ko'rsatilmagan")}</b></p><a class="btn btn-ghost" href="#/doctors">Boshqa shifokorni tanlash</a></div>`;
      return;
    }
    const draw = async () => {
      const s = await API.get(`/doctors/${id}/slots?date=${day}`);
      $('#bk').innerHTML = `<div class="card-head"><h3>1. Kunni tanlang</h3></div>
        <div class="days">${days.map((x) => { const k = iso(x); const off = !workW.has(x.getDay() || 7);
          return `<button class="day ${k === day ? 'on' : ''} ${off ? 'off' : ''}" data-k="${k}"><span>${WD_SHORT[x.getDay()]}</span><b>${x.getDate()}</b><span>${UI.MONTHS[x.getMonth()].slice(0, 3)}</span></button>`; }).join('')}</div>
        <div class="card-head"><h3>2. Vaqtni tanlang</h3><span class="muted small">${fmtDate(day, true)}</span></div>
        ${s.working ? `<div class="legend"><span><i></i>Bo'sh</span><span><i style="background:var(--teal-600);border-color:var(--teal-600)"></i>Tanlangan</span><span><i style="background:#f1f5f4"></i>Band</span></div>
          <div class="slots">${s.slots.map((x) => `<button class="slot ${x.time === time ? 'on' : ''}" data-t="${x.time}" ${x.free ? '' : 'disabled'}>${x.time}</button>`).join('')}</div>`
          : `<div class="notice">${icon('info')}<span>${esc(s.reason || 'Bu kun shifokor ishlamaydi.')}</span></div>`}
        <div class="card-head" style="margin-top:6px"><h3>3. Shikoyatingiz</h3><span class="muted small">ixtiyoriy</span></div>
        <textarea class="textarea" id="cmp" placeholder="Masalan: 3 kundan beri bosh og'rig'i, harorat 37.5"></textarea>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:22px;gap:16px">
          <span class="muted small">${time ? `Tanlandi: <b style="color:var(--ink)">${fmtDate(day, true)}, ${time}</b>` : 'Vaqt hali tanlanmagan'}</span>
          <button class="btn btn-primary" id="bb" ${time && s.working ? '' : 'disabled'}>Chipta olish ${icon('ticket')}</button></div>`;
      $$('.day').forEach((b) => b.onclick = () => { day = b.dataset.k; time = null; draw(); });
      $$('.slot').forEach((b) => b.onclick = () => { const c = $('#cmp').value; time = b.dataset.t; draw().then(() => { $('#cmp').value = c; }); });
      const bb = $('#bb'); if (bb) bb.onclick = async () => {
        bb.disabled = true;
        try {
          const a = await API.post('/patient/appointments', { doctor_id: Number(id), date: day, time, complaint: $('#cmp').value });
          toast(`Chipta olindi: ${a.ticket}. Shifokor javob bermasa, qabuldan 1 soat oldin avtomatik tasdiqlanadi.`);
          go('#/');
        } catch (e) { toast(e.message, true); bb.disabled = false; }
      };
    };
    draw();
  }

  /* ---------- Bemor: navbatlarim ---------- */
  async function pAppointments() {
    const list = await API.get('/patient/appointments');
    let tab = 'active';
    pShell('appointments', `<div class="page"><div class="wrap">
      <div class="page-head"><div><h1>Navbatlarim</h1><p>Barcha chiptalaringiz: faol navbatlar va tarix.</p></div><a class="btn btn-primary" href="#/doctors">${icon('plus')}Yangi navbat</a></div>
      <div class="seg"><button data-t="active" class="on">Faol</button><button data-t="history">Tarix</button></div>
      <div class="card" id="al"></div></div></div>`);
    const ACTIVE = ['pending', 'confirmed', 'cancel_requested', 'in_progress'];
    const draw = () => {
      $$('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
      const rows = list.filter((a) => (tab === 'active') === ACTIVE.includes(a.status));
      $('#al').innerHTML = rows.map((a) => `<div class="appt">
          <div class="appt-no"><b>${esc(a.ticket)}</b><span>chipta</span></div>
          <div><h4>${esc(a.doctor)} <span class="muted" style="font-weight:400">· ${esc(a.specialty)}</span></h4>
            <div class="meta"><span>${icon('cal', 'sm')}${fmtDate(a.date, true)}</span><span>${icon('clock', 'sm')}${esc(a.time)}</span><span>${icon('pin', 'sm')}${esc(a.room)}-xona, ${esc(a.hospital)}</span></div>
            ${a.complaint ? `<div class="note">Shikoyat: ${esc(a.complaint)}</div>` : ''}
            ${a.reject_reason ? `<div class="note red">Rad etish sababi: ${esc(a.reject_reason)}</div>` : ''}
            ${a.cancel_reason ? `<div class="note">Bekor qilish sababi: ${esc(a.cancel_reason)}</div>` : ''}
            ${a.cancel_reply ? `<div class="note red">Shifokor javobi: ${esc(a.cancel_reply)}</div>` : ''}</div>
          <div class="acts">${status(a.status)}${['pending', 'confirmed'].includes(a.status) ? `<button class="btn btn-danger btn-sm" data-c="${a.id}" data-s="${a.status}">${icon('x', 'sm')}Bekor qilish</button>` : ''}</div>
        </div>`).join('') || `<div class="empty"><span class="sq-ico">${icon('ticket')}</span>${tab === 'active' ? "Faol navbatlaringiz yo'q." : "Tarix hozircha bo'sh."}</div>`;
      $$('[data-c]').forEach((b) => b.onclick = async () => {
        const confirmed = b.dataset.s === 'confirmed';
        const r = await modal({
          title: 'Navbatni bekor qilish', ok: confirmed ? "So'rov yuborish" : 'Bekor qilish', okClass: 'btn-danger', cancel: 'Orqaga',
          sub: confirmed ? 'Navbat tasdiqlangan, shuning uchun bekor qilishga shifokor rozilik beradi. Sababini yozing. Shifokor qabuldan 1 soat oldingacha javob bermasa, so\'rovingiz avtomatik qabul qilinadi.' : "Navbat hali tasdiqlanmagan — u darhol bekor qilinadi.",
          body: field('Sabab', 'reason', '', 'textarea', `placeholder="Masalan: ishdan chiqa olmayman" ${confirmed ? 'required' : ''}`),
          onOk: (f) => API.post(`/patient/appointments/${b.dataset.c}/cancel`, f)
        });
        if (r) { toast(confirmed ? "So'rov shifokorga yuborildi" : 'Navbat bekor qilindi'); pAppointments(); }
      });
    };
    $$('.seg button').forEach((b) => b.onclick = () => { tab = b.dataset.t; draw(); });
    draw();
  }

  /* ---------- Bemor: kasallik tarixi ---------- */
  function recordCard(r) {
    return `<div class="tl ${r.own ? 'own' : ''}"><div class="card">
      <div class="tl-head"><div><h4>${esc(r.diagnosis || r.title)}</h4><div class="small muted">${fmtFull(r.date)} · ${r.own ? "O'zim qo'shgan yozuv" : `${esc(r.doctor)}, ${esc(r.specialty)}`}</div></div>
      <div style="display:flex;gap:6px;align-items:center">${r.own ? '<span class="badge b-amber">Shaxsiy</span>' : '<span class="badge b-teal">Shifokor xulosasi</span>'}
      ${r.own && r.can_delete ? `<button class="btn btn-ghost btn-sm" data-del="${r.id}" title="O'chirish">${icon('trash', 'sm')}</button>` : ''}</div></div>
      <dl>${r.complaints ? `<dt>Shikoyat</dt><dd>${esc(r.complaints)}</dd>` : ''}${r.treatment ? `<dt>Davolash</dt><dd>${esc(r.treatment)}</dd>` : ''}${r.notes ? `<dt>${r.own ? 'Izoh' : 'Tavsiya'}</dt><dd>${esc(r.notes)}</dd>` : ''}</dl>
    </div></div>`;
  }
  async function pHistory() {
    const [recs, prof] = await Promise.all([API.get('/patient/records'), API.get('/profile')]);
    pShell('history', `<div class="page"><div class="wrap">
      <div class="page-head"><div><h1>Kasallik tarixi</h1><p>Shifokor xulosalari va o'zingiz qo'shgan yozuvlar. Buni faqat siz va shifokoringiz ko'radi.</p></div>
        <button class="btn btn-primary" id="addr">${icon('plus')}Yozuv qo'shish</button></div>
      <div class="profile">
        <div>
          <div class="card card-pad" style="margin-bottom:20px"><div class="card-head"><h3>Tibbiy ma'lumot</h3><a class="small" style="color:var(--teal-600);font-weight:600" href="#/profile">Tahrirlash</a></div>
            <div class="kv"><span>Qon guruhi</span><b>${esc(prof.blood_type || '—')}</b></div>
            <div class="kv"><span>Yoshi</span><b>${prof.birth_date ? age(prof.birth_date) + ' yosh' : '—'}</b></div>
            <div class="kv"><span>Allergiya</span><b>${esc(prof.allergies || "yo'q")}</b></div>
            <div class="kv"><span>Surunkali kasalliklar</span><b>${esc(prof.chronic || "yo'q")}</b></div></div>
          <div class="card card-pad"><div class="kv"><span>Jami yozuvlar</span><b>${recs.length}</b></div>
            <div class="kv"><span>Shifokor xulosalari</span><b>${recs.filter((r) => !r.own).length}</b></div>
            <div class="kv"><span>Oxirgi tashrif</span><b>${recs.find((r) => !r.own) ? fmtFull(recs.find((r) => !r.own).date) : '—'}</b></div></div>
        </div>
        <div class="timeline">${recs.map(recordCard).join('') || `<div class="card empty"><span class="sq-ico">${icon('file')}</span>Hozircha yozuvlar yo'q. Qabuldan so'ng shifokor xulosasi shu yerda paydo bo'ladi.</div>`}</div>
      </div></div></div>`);
    $('#addr').onclick = async () => {
      const r = await modal({
        title: "Shaxsiy yozuv qo'shish", sub: "Masalan, boshqa klinikada olingan tashxis yoki uydagi kuzatuv.",
        body: `<div class="grid-2">${field('Sana', 'date', iso(new Date()), 'date', 'required')}${field('Sarlavha / tashxis', 'title', '', 'text', 'required placeholder="Masalan: Gripp"')}</div>${field('Izoh', 'notes', '', 'textarea', 'placeholder="Qanday davolandingiz, qanday dori ichdingiz"')}`,
        onOk: (f) => API.post('/patient/records', f)
      });
      if (r) { toast("Yozuv qo'shildi"); pHistory(); }
    };
    $$('[data-del]').forEach((b) => b.onclick = async () => {
      if (await confirmBox("Yozuvni o'chirasizmi?", "Bu amalni ortga qaytarib bo'lmaydi.", "O'chirish", 'btn-danger')) {
        await API.del('/patient/records/' + b.dataset.del); toast("O'chirildi"); pHistory();
      }
    });
  }

  /* ---------- Profil (bemor uchun to'liq) ---------- */
  function profileForm(p, full) {
    return `<form id="pf" novalidate>
      <div class="grid-2">${field("To'liq ism", 'full_name', p.full_name, 'text', 'required')}${field('Telefon', 'phone', p.phone, 'tel')}</div>
      ${full ? `<div class="grid-2">${field("Tug'ilgan sana", 'birth_date', p.birth_date, 'date')}${select('Jinsi', 'gender', [['ayol', 'Ayol'], ['erkak', 'Erkak']], p.gender)}</div>
      ${field('Manzil', 'address', p.address)}
      <div class="grid-2">${select('Qon guruhi', 'blood_type', BLOOD.map((b) => [b, b || "Noma'lum"]), p.blood_type)}${field('Allergiya', 'allergies', p.allergies, 'text', 'placeholder="Masalan: penitsillin"')}</div>
      ${field('Surunkali kasalliklar', 'chronic', p.chronic, 'text', 'placeholder="Masalan: gipertoniya"')}` : ''}
      <div style="display:flex;justify-content:flex-end"><button class="btn btn-primary">${icon('save')}Saqlash</button></div></form>`;
  }
  function passForm() {
    return `<form id="pw" novalidate><div class="grid-3">${field('Joriy parol', 'old', '', 'password', 'required autocomplete="current-password"')}${field('Yangi parol', 'new', '', 'password', 'required autocomplete="new-password"')}${field('Yangi parolni takrorlang', 'new2', '', 'password', 'required autocomplete="new-password"')}</div>
      <div style="display:flex;justify-content:flex-end"><button class="btn btn-ghost">${icon('key')}Parolni yangilash</button></div></form>`;
  }
  function bindProfile(after) {
    $('#pf').onsubmit = async (e) => {
      e.preventDefault();
      try { const r = await API.put('/profile', Object.fromEntries(new FormData(e.target).entries())); ME = r.user; toast('Profil saqlandi'); after(); }
      catch (err) { toast(err.message, true); }
    };
    $('#pw').onsubmit = async (e) => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target).entries());
      if (f.new !== f.new2) return toast('Yangi parollar mos emas', true);
      try { await API.post('/profile/password', f); toast('Parol yangilandi'); e.target.reset(); } catch (err) { toast(err.message, true); }
    };
  }
  async function pProfile() {
    const p = await API.get('/profile');
    pShell('', `<div class="page"><div class="wrap">
      <div class="page-head"><div><h1>Profil</h1><p>Shaxsiy va tibbiy ma'lumotlaringiz. Shifokor qabulda shularni ko'radi.</p></div></div>
      <div class="profile">
        <div class="card p-card"><span class="avatar lg">${esc(initials(p.full_name))}</span><h3>${esc(p.full_name)}</h3><div class="muted small">@${esc(p.login)}</div>
          <div class="med-tags">${role(p.role)}${p.blood_type ? `<span class="badge b-red">${icon('drop', 'sm')}${esc(p.blood_type)}</span>` : ''}</div>
          <div style="margin-top:18px"><div class="kv"><span>Telefon</span><b>${esc(p.phone || '—')}</b></div><div class="kv"><span>Yoshi</span><b>${p.birth_date ? age(p.birth_date) : '—'}</b></div>
          <div class="kv"><span>Ro'yxatdan o'tgan</span><b>${fmtFull(p.created_at)}</b></div></div></div>
        <div><div class="card card-pad" style="margin-bottom:20px"><div class="card-head"><h3>Shaxsiy ma'lumotlar</h3></div>${profileForm(p, true)}</div>
          <div class="card card-pad"><div class="card-head"><h3>Parolni o'zgartirish</h3></div>${passForm()}</div></div>
      </div></div></div>`);
    bindProfile(pProfile);
  }

  function notifList(list) {
    return list.map((n) => `<div class="notif ${n.read ? '' : 'unread'}"><span class="sq-ico">${icon(n.kind === 'bad' ? 'alert' : n.kind === 'good' ? 'check' : 'bell')}</span>
      <div><p>${esc(n.text)}</p><span class="tiny muted">${fmtDT(n.created_at)}</span></div></div>`).join('')
      || `<div class="empty"><span class="sq-ico">${icon('bell')}</span>Bildirishnomalar yo'q.</div>`;
  }
  async function pNotifs() {
    const list = await API.get('/notifications');
    pShell('', `<div class="page"><div class="wrap" style="max-width:860px">
      <div class="page-head"><div><h1>Bildirishnomalar</h1><p>Navbatingiz holati o'zgarganda shu yerda xabar paydo bo'ladi.</p></div></div>
      <div class="card">${notifList(list)}</div></div></div>`);
    API.post('/notifications/read').catch(() => {});
  }

  /* ================= ISH OYNASI KARKASI (shifokor, admin) ================= */
  function sShell(active, title, sub, inner, right = '') {
    document.title = `${title} — DilMed-Navbat`;
    const items = ME.role === 'doctor'
      ? [['Asosiy', [['#/', 'Bugungi qabul', 'grid', 'today'], ['#/requests', "So'rovlar", 'inbox', 'requests'], ['#/schedule', 'Ish vaqti', 'cal', 'schedule'], ['#/patients', 'Bemorlarim', 'users', 'patients']]],
         ['Hisob', [['#/notifications', 'Bildirishnomalar', 'bell', 'notifs'], ['#/profile', 'Profil', 'user', 'profile']]]]
      : [['Boshqaruv', [['#/', 'Umumiy holat', 'grid', 'dash'], ['#/appointments', 'Navbatlar', 'list', 'appointments'], ['#/doctors', 'Shifokorlar', 'steth', 'doctors'],
          ['#/users', 'Foydalanuvchilar', 'users', 'users'], ['#/departments', "Shifoxona va bo'limlar", 'building', 'departments']]],
         ['Tizim', [['#/audit', 'Amallar jurnali', 'shield', 'audit'], ['#/profile', 'Profil', 'user', 'profile']]]];
    const sub2 = ME.role === 'doctor' ? `${esc(ME.specialty || 'Shifokor')}${ME.room ? ' · ' + esc(ME.room) + '-xona' : ''}` : 'Administrator';
    root.innerHTML = `<div class="app ${ME.role === 'admin' ? 'is-admin' : 'is-doctor'}"><aside class="side">
        <a href="#/" class="brand"><span class="logo"><i></i></span><span>DilMed-<b>Navbat</b></span></a>
        <div class="side-user"><span class="avatar">${esc(initials(ME.full_name))}</span><div style="min-width:0"><b>${esc(ME.full_name)}</b><span>${sub2}</span></div></div>
        ${items.map(([lbl, arr]) => `<div class="side-label">${lbl}</div>` + arr.map(([h, t, i, k]) => `<a href="${h}" class="${active === k ? 'on' : ''}">${icon(i)}${t}<span class="count hidden" data-c="${k}"></span></a>`).join('')).join('')}
        <button class="side-out" id="lo">${icon('logout')}Chiqish</button></aside>
      <main class="main"><div class="main-top"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="main-acts">${right}</div></div><div id="view">${inner}</div></main></div>`;
    $('#lo').onclick = logout;
    if (ME.role === 'doctor') API.get('/doctor/counts').then((c) => {
      const el = $('[data-c=requests]'); if (el && c.requests > 0) { el.textContent = c.requests; el.classList.remove('hidden'); }
      const n = $('[data-c=notifs]'); if (n && c.notifications > 0) { n.textContent = c.notifications; n.classList.remove('hidden'); }
    }).catch(() => {});
  }
  const stat = (ic, val, lbl, tone = '') => `<div class="card stat"><div class="row"><span>${lbl}</span><span class="sq-ico" style="${tone}">${icon(ic)}</span></div><b>${val}</b></div>`;

  /* ================= SHIFOKOR ================= */
  async function finishModal(a) {
    const r = await modal({
      title: `Qabulni yakunlash · ${a.ticket}`, sub: `${esc(a.patient)} — xulosa bemorning kasallik tarixiga yoziladi.`, ok: 'Yakunlash', wide: true,
      body: `${field('Shikoyat', 'complaints', a.complaint || '', 'text')}${field('Tashxis', 'diagnosis', '', 'text', 'required placeholder="Masalan: O\'tkir respirator infeksiya"')}
        ${field('Davolash / dorilar', 'treatment', '', 'textarea', 'placeholder="Paratsetamol 500 mg, kuniga 3 mahal, 5 kun"')}${field('Tavsiya', 'notes', '', 'text', 'placeholder="Ko\'p suyuqlik, 5 kundan keyin qayta ko\'rik"')}`,
      onOk: (f) => API.post(`/doctor/appointments/${a.id}/finish`, f)
    });
    if (r) toast('Qabul yakunlandi, xulosa saqlandi');
    return r;
  }
  const act = async (id, what, body, msg) => { try { await API.post(`/doctor/appointments/${id}/${what}`, body); if (msg) toast(msg); return true; } catch (e) { toast(e.message, true); return false; } };

  async function dToday() {
    const [t, rq] = await Promise.all([API.get('/doctor/today'), API.get('/doctor/requests')]);
    const c = t.current, cr = rq.cancel_requests[0];
    const since = c && c.called_at ? Math.max(0, Math.round((Date.now() - new Date(c.called_at.replace(' ', 'T')).getTime()) / 60000)) : null;
    const rows = [...t.queue.map((a) => ({ a, k: 'q' })), ...t.pending.filter((a) => a.date === t.date).map((a) => ({ a, k: 'p' })),
      ...rq.cancel_requests.filter((a) => a.date === t.date).map((a) => ({ a, k: 'c' }))].sort((x, y) => x.a.time.localeCompare(y.a.time));
    const accPill = t.doctor.accepting
      ? `<span class="acc-pill on"><i></i>Yozilish ochiq</span><button class="btn btn-ghost" id="accBtn">Yozilishni yopish</button>`
      : `<span class="acc-pill off" title="${esc(t.doctor.not_accepting_reason || '')}"><i></i>Yozilish yopiq</span><button class="btn btn-ghost" id="accBtn">Yozilishni ochish</button>`;
    sShell('today', 'Bugungi qabul', `${fmtDate(t.date, true)} · ${esc(t.doctor.room)}-xona`, `
      <div class="kpis">
        <div class="kpi"><span>Bugun jami</span><b>${t.stats.total}</b></div>
        <div class="kpi"><span>Qabul qilindi</span><b class="teal">${t.stats.done}</b></div>
        <div class="kpi"><span>Navbatda</span><b class="amber">${t.stats.waiting}</b></div>
        <div class="kpi"><span>Kelmadi</span><b class="red">${t.stats.no_show || 0}</b></div></div>
      ${t.doctor.accepting ? '' : `<div class="notice">${icon('info')}<span>Yangi yozilish yopiq. Sabab: <b>${esc(t.doctor.not_accepting_reason || '—')}</b></span></div>`}
      <div class="dgrid">
        <section class="now-panel">${c ? `
          <div class="np-head"><span>Hozir qabulda</span>${since !== null ? `<span class="np-since">${since < 1 ? 'Hozirgina chaqirildi' : since + ' daqiqadan beri'}</span>` : ''}</div>
          <div class="np-who"><span class="np-no">${esc(c.ticket)}</span><div><b>${esc(c.patient)}</b><span>${c.patient_birth ? age(c.patient_birth) + ' yosh · ' : ''}${esc(c.time)}${c.complaint ? ' · ' + esc(c.complaint) : ''}</span></div></div>
          <label class="np-lbl">Tashxis va xulosa<textarea id="dx" rows="3" placeholder="Tashxis, dorilar va tavsiya"></textarea></label>
          <div class="np-acts"><button class="btn btn-sun" id="fin">${t.queue.length ? 'Yakunlash va keyingisi' : 'Yakunlash'}</button>
<button class="btn btn-outline-w" id="ns">Kelmadi</button></div>
          <div class="np-links"><a class="np-link" href="#/patients/${c.patient_id}">${icon('file', 'sm')}Kasallik tarixini ochish</a>
            <button class="np-link" id="more">${icon('edit', 'sm')}To'liq xulosa (dorilar, tavsiya)</button></div>`
        : `<div class="np-head"><span>Hozir qabulda hech kim yo'q</span></div>
          <div class="np-who"><span class="np-no">${t.queue.length ? esc(t.queue[0].ticket) : '—'}</span><div><b>${t.queue.length ? esc(t.queue[0].patient) : "Navbat bo'sh"}</b><span>${t.queue.length ? 'Keyingi bemor · ' + esc(t.queue[0].time) : 'Tasdiqlangan navbat qolmadi'}</span></div></div>
          <div class="np-acts"><button class="btn btn-sun" id="nx" ${t.queue.length ? '' : 'disabled'}>${icon('mic')}Keyingi bemorni chaqirish</button>
            <a class="btn btn-outline-w" href="#/board/${t.doctor.hospital_id}" target="_blank">${icon('tv')}Tablo</a></div>`}
        </section>
        <section class="card card-pad"><div class="card-head"><h3>Navbat ro'yxati</h3><span class="badge b-teal">${rows.length} ta</span></div>
          ${rows.map(({ a, k }) => `<div class="qline"><span class="ql-no">${esc(a.ticket)}</span><span class="ql-t">${esc(a.time)}</span><b>${esc(a.patient)}</b>${a.late ? '<span class="badge b-amber" title="Vaqti o\'tdi, hali chaqirilmagan">Kechikdi</span>' : status(a.status)}
            ${k === 'q' ? `<button class="btn ${!c && a === t.queue[0] ? 'btn-primary' : 'btn-ghost'} btn-sm" data-call="${a.id}" ${c ? 'disabled' : ''}>Chaqirish</button>`
              : k === 'p' ? `<button class="btn btn-ghost btn-sm" data-ok="${a.id}">Tasdiqlash</button>`
              : `<a class="btn btn-ghost btn-sm" href="#/requests">Javob berish</a>`}</div>`).join('') || '<div class="empty">Bugun navbat yo\'q.</div>'}
          ${t.pending.length > rows.filter((r) => r.k === 'p').length ? `<a class="small" style="display:block;margin-top:12px;color:var(--teal-600);font-weight:600" href="#/requests">Boshqa kunlarga ${t.pending.length - rows.filter((r) => r.k === 'p').length} ta yangi so'rov →</a>` : ''}
        </section></div>
      ${cr ? `<section class="card card-pad cr-card"><div class="card-head"><h3>Bekor qilish so'rovi</h3><span class="small muted">${esc(cr.ticket)} · ${esc(cr.patient)} · ${fmtDate(cr.date)} ${esc(cr.time)}</span></div>
        <div class="cr-reason"><span class="muted">Bemor sababi:</span> “${esc(cr.cancel_reason || '—')}”</div>
        <div class="small muted">Qabuldan ${t.auto_min / 60} soat oldingacha javob bermasangiz, so'rov avtomatik qabul qilinadi.</div>
        <div class="field"><label>Javobingiz (rad etsangiz majburiy)</label><input class="input" id="crr" placeholder="Masalan: tahlil natijalari tayyor, bugun kelishingiz kerak"></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary" id="crOk">Bekor qilishga rozi</button><button class="btn btn-danger" id="crNo">Sabab bilan rad etish</button>
          ${rq.cancel_requests.length > 1 ? `<a class="btn btn-ghost" href="#/requests">Yana ${rq.cancel_requests.length - 1} ta so'rov</a>` : ''}</div></section>` : ''}`,
      `${accPill}<button class="btn btn-ghost" id="rf" title="Yangilash">${icon('refresh')}</button>`);
    $('#rf').onclick = dToday;
    if (c) {
      const finish = async (callNext) => {
        const dx = $('#dx').value.trim();
        if (dx.length < 2) { toast('Tashxis va xulosani yozing', true); $('#dx').focus(); return; }
        try {
          await API.post(`/doctor/appointments/${c.id}/finish`, { diagnosis: dx, complaints: c.complaint || '' });
          toast('Qabul yakunlandi, xulosa saqlandi');
          if (callNext && t.queue.length) await act(t.queue[0].id, 'call', {}, `${t.queue[0].ticket} chaqirildi`);
        } catch (e) { toast(e.message, true); }
        dToday();
      };
      $('#fin').onclick = () => finish(true);
      $('#more').onclick = async () => { if (await finishModal(c)) dToday(); };
      $('#ns').onclick = async () => { if (await confirmBox('Bemor kelmadimi?', `${esc(c.ticket)} — ${esc(c.patient)} "kelmadi" deb belgilanadi.`, 'Ha, kelmadi', 'btn-danger') && await act(c.id, 'noshow', {}, 'Belgilandi')) dToday(); };
    } else if ($('#nx')) $('#nx').onclick = async () => { if (await act(t.queue[0].id, 'call', {}, `${t.queue[0].ticket} chaqirildi`)) dToday(); };
    $$('[data-call]').forEach((b) => b.onclick = async () => { if (await act(b.dataset.call, 'call', {}, 'Bemor chaqirildi')) dToday(); });
    $$('[data-ok]').forEach((b) => b.onclick = async () => { if (await act(b.dataset.ok, 'confirm', {}, 'Tasdiqlandi')) dToday(); });
    if (cr) {
      $('#crOk').onclick = async () => { if (await act(cr.id, 'cancel-decision', { approve: true }, 'Navbat bekor qilindi')) dToday(); };
      $('#crNo').onclick = async () => {
        const reply = $('#crr').value.trim();
        if (reply.length < 3) { toast('Rad etish sababini yozing', true); $('#crr').focus(); return; }
        if (await act(cr.id, 'cancel-decision', { approve: false, reply }, 'Javob yuborildi')) dToday();
      };
    }
    $('#accBtn').onclick = async () => {
      if (!t.doctor.accepting) { await API.put('/doctor/accepting', { accepting: true }); toast('Yozilish ochildi'); return dToday(); }
      const r = await modal({ title: 'Yangi yozilishni yopish', sub: "Bemorlar shifokor kartasida shu sababni ko'radi. Mavjud navbatlar saqlanadi.", ok: 'Yopish', okClass: 'btn-danger',
        body: field('Sabab', 'reason', '', 'text', 'required placeholder="Masalan: malaka oshirish kursida, 15-yanvargacha"'),
        onOk: (f) => { if (!f.reason.trim()) throw new Error('Sababni yozing'); return API.put('/doctor/accepting', { accepting: false, reason: f.reason }); } });
      if (r) { toast('Yozilish yopildi'); dToday(); }
    };
    timer = setInterval(() => { const dx = $('#dx'); if (!$('.modal-bg') && !(dx && dx.value) && !($('#crr') && $('#crr').value)) dToday(); }, 30000);
  }

  async function dRequests() {
    const r = await API.get('/doctor/requests');
    let tab = 'pending';
    sShell('requests', "So'rovlar", "Navbat so'rovlarini tasdiqlang yoki sababini ko'rsatib rad eting. Qabuldan 1 soat oldingacha javob berilmagan so'rov avtomatik qabul qilinadi.",
      `<div class="seg"><button data-t="pending">Yangi navbatlar (${r.pending.length})</button><button data-t="cancel">Bekor qilish so'rovlari (${r.cancel_requests.length})</button></div><div class="card" id="rl"></div>`);
    const draw = () => {
      $$('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
      const list = tab === 'pending' ? r.pending : r.cancel_requests;
      $('#rl').innerHTML = list.map((a) => `<div class="appt"><div class="appt-no"><b>${esc(a.ticket)}</b><span>chipta</span></div>
        <div><h4>${esc(a.patient)} <span class="muted" style="font-weight:400">· ${a.patient_birth ? age(a.patient_birth) + ' yosh' : ''} ${a.patient_phone ? '· ' + esc(a.patient_phone) : ''}</span></h4>
          <div class="meta"><span>${icon('cal', 'sm')}${fmtDate(a.date, true)}</span><span>${icon('clock', 'sm')}${esc(a.time)}</span><span>${icon('clock', 'sm')}so'rov: ${fmtDT(a.created_at)}</span></div>
          ${a.complaint ? `<div class="note">Shikoyat: ${esc(a.complaint)}</div>` : ''}${tab === 'cancel' ? `<div class="note red">Bemor sababi: ${esc(a.cancel_reason)}</div>` : ''}</div>
        <div class="acts">${tab === 'pending'
          ? `<button class="btn btn-danger btn-sm" data-rej="${a.id}">${icon('x', 'sm')}Rad etish</button><button class="btn btn-primary btn-sm" data-ok="${a.id}">${icon('check', 'sm')}Tasdiqlash</button>`
          : `<button class="btn btn-ghost btn-sm" data-cno="${a.id}">Rad etish</button><button class="btn btn-primary btn-sm" data-cok="${a.id}">${icon('check', 'sm')}Bekor qilishga rozi</button>`}</div></div>`).join('')
        || `<div class="empty"><span class="sq-ico">${icon('inbox')}</span>So'rovlar yo'q.</div>`;
      $$('[data-ok]').forEach((b) => b.onclick = async () => { if (await act(b.dataset.ok, 'confirm', {}, 'Navbat tasdiqlandi')) dRequests(); });
      $$('[data-rej]').forEach((b) => b.onclick = async () => {
        const x = await modal({ title: "Navbatni rad etish", sub: "Bemor sababni bildirishnomada ko'radi.", ok: 'Rad etish', okClass: 'btn-danger',
          body: select('Sabab', 'preset', ['Bu vaqtda qabul qila olmayman', 'Boshqa mutaxassisga murojaat qiling', "Kun to'liq band", 'Boshqa sabab'], '') + field('Izoh', 'reason', '', 'text', 'placeholder="Qo\'shimcha izoh (ixtiyoriy)"'),
          onOk: (f) => API.post(`/doctor/appointments/${b.dataset.rej}/reject`, { reason: f.preset === 'Boshqa sabab' ? (f.reason || f.preset) : f.preset + (f.reason ? '. ' + f.reason : '') }) });
        if (x) { toast('Rad etildi'); dRequests(); }
      });
      $$('[data-cok]').forEach((b) => b.onclick = async () => { if (await act(b.dataset.cok, 'cancel-decision', { approve: true }, 'Navbat bekor qilindi')) dRequests(); });
      $$('[data-cno]').forEach((b) => b.onclick = async () => {
        const x = await modal({ title: "Bekor qilishni rad etish", sub: "Navbat kuchida qoladi. Bemorga nima uchun rad etganingizni yozing.", ok: 'Rad etish', okClass: 'btn-danger',
          body: field('Sabab', 'reply', '', 'textarea', 'required placeholder="Masalan: tahlil natijalari tayyor, qabulga kelishingiz shart"'),
          onOk: (f) => { if (!f.reply.trim()) throw new Error('Sababni yozing'); return API.post(`/doctor/appointments/${b.dataset.cno}/cancel-decision`, { approve: false, reply: f.reply }); } });
        if (x) { toast('Javob yuborildi'); dRequests(); }
      });
    };
    $$('.seg button').forEach((b) => b.onclick = () => { tab = b.dataset.t; draw(); });
    draw();
  }

  async function dSchedule() {
    const s = await API.get('/doctor/schedule');
    sShell('schedule', 'Ish vaqti', "Haftalik jadval, qabul davomiyligi va dam olish kunlari. Bemorlar faqat shu vaqtlarga yozila oladi.", `
      <div class="two"><div class="card card-pad"><div class="card-head"><h3>Haftalik jadval</h3>${select('', 'slot', [[10, '10 daqiqa'], [15, '15 daqiqa'], [20, '20 daqiqa'], [30, '30 daqiqa'], [45, '45 daqiqa'], [60, '60 daqiqa']], s.slot_minutes, 'id="slot" style="width:160px"').replace('<label></label>', '').replace('class="field"', 'class="field" style="margin:0"')}</div>
        <div class="sched-row" style="padding-top:0;color:var(--muted);font-size:13px"><span>Kun</span><span>Ishlaydi</span><span>Boshlanishi</span><span>Tugashi</span></div>
        ${WEEK.map((w) => { const d = s.days.find((x) => x.weekday === w.n) || { start: '09:00', end: '17:00', active: false };
          return `<div class="sched-row ${d.active ? '' : 'off'}" data-w="${w.n}"><b style="text-transform:capitalize">${w.name}</b><label class="switch"><input type="checkbox" ${d.active ? 'checked' : ''}><span></span></label>
          <input class="input" type="time" value="${d.start}" step="300"><input class="input" type="time" value="${d.end}" step="300"></div>`; }).join('')}
        <div style="display:flex;justify-content:flex-end;margin-top:18px"><button class="btn btn-primary" id="sv">${icon('save')}Jadvalni saqlash</button></div></div>
      <div>
        <div class="card card-pad" style="margin-bottom:20px"><div class="card-head"><h3>Yangi bemor qabul qilish</h3><label class="switch"><input type="checkbox" id="acc" ${s.accepting ? 'checked' : ''}><span></span></label></div>
          <p class="muted small" style="margin-top:-6px">O'chirsangiz, bemorlar yangi navbat ola olmaydi va siz yozgan sababni ko'radi.</p>
          <div class="field"><label>Sabab (yopiq bo'lsa)</label><input class="input" id="rsn" value="${esc(s.not_accepting_reason || '')}" placeholder="Masalan: ta'tilda, 10-yanvargacha"></div>
          <button class="btn btn-ghost btn-block" id="sva">Holatni saqlash</button></div>
        <div class="card card-pad"><div class="card-head"><h3>Dam olish kunlari</h3><button class="btn btn-light btn-sm" id="ado">${icon('plus', 'sm')}Qo'shish</button></div>
          ${s.day_offs.map((d) => `<div class="q-row"><span class="sq-ico" style="width:42px;height:42px">${icon('cal')}</span><div class="who"><b>${fmtFull(d.date)}</b><span>${esc(d.reason || '—')}</span></div><button class="btn btn-ghost btn-sm" data-rm="${d.id}">${icon('trash', 'sm')}</button></div>`).join('')
            || '<div class="empty" style="padding:20px">Rejalashtirilgan dam olish kuni yo\'q.</div>'}
          <p class="tiny muted" style="margin:10px 0 0">Dam olish kuniga navbat olgan bemorlar bo'lsa, ular bekor qilinadi va xabar oladi.</p></div>
      </div></div>`);
    $$('.sched-row[data-w] input[type=checkbox]').forEach((c) => c.onchange = () => c.closest('.sched-row').classList.toggle('off', !c.checked));
    $('#sv').onclick = async () => {
      const days = $$('.sched-row[data-w]').map((r) => { const i = $$('input', r); return { weekday: Number(r.dataset.w), active: i[0].checked, start: i[1].value, end: i[2].value }; });
      try { await API.put('/doctor/schedule', { slot_minutes: Number($('#slot').value), days }); toast('Jadval saqlandi'); } catch (e) { toast(e.message, true); }
    };
    $('#sva').onclick = async () => {
      const on = $('#acc').checked, reason = $('#rsn').value.trim();
      if (!on && !reason) return toast('Yopish sababini yozing', true);
      await API.put('/doctor/accepting', { accepting: on, reason }); toast('Saqlandi');
    };
    $('#ado').onclick = async () => {
      const r = await modal({ title: "Dam olish kuni qo'shish", body: field('Sana', 'date', '', 'date', 'required') + field('Sabab', 'reason', '', 'text', 'placeholder="Masalan: konferensiya"'),
        onOk: (f) => API.post('/doctor/dayoffs', f) });
      if (r) { toast(r.cancelled ? `Qo'shildi. ${r.cancelled} ta navbat bekor qilindi.` : "Qo'shildi"); dSchedule(); }
    };
    $$('[data-rm]').forEach((b) => b.onclick = async () => { await API.del('/doctor/dayoffs/' + b.dataset.rm); toast("O'chirildi"); dSchedule(); });
  }

  async function dPatients() {
    const list = await API.get('/doctor/patients');
    sShell('patients', 'Bemorlarim', "Sizga navbat olgan bemorlar. Kasallik tarixini faqat o'z bemorlaringiz uchun ko'rasiz.",
      `<div class="toolbar"><div class="search">${icon('search')}<input class="input" id="q" placeholder="Ism yoki telefon"></div></div><div class="card table-card"><table class="table"><thead><tr><th>Bemor</th><th>Telefon</th><th>Yoshi</th><th>Tashriflar</th><th>Oxirgi navbat</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`);
    const draw = (q) => {
      $('#tb').innerHTML = list.filter((p) => !q || (p.full_name + p.phone).toLowerCase().includes(q)).map((p) => `<tr>
        <td><div class="who"><span class="avatar">${esc(initials(p.full_name))}</span><b>${esc(p.full_name)}</b></div></td><td>${esc(p.phone || '—')}</td><td>${p.birth_date ? age(p.birth_date) : '—'}</td>
        <td>${p.visits}</td><td>${fmtFull(p.last_visit)}</td><td class="acts"><a class="btn btn-light btn-sm" href="#/patients/${p.id}">${icon('file', 'sm')}Kasallik tarixi</a></td></tr>`).join('')
        || '<tr><td colspan="6"><div class="empty">Bemor topilmadi.</div></td></tr>';
    };
    draw(''); $('#q').oninput = (e) => draw(e.target.value.trim().toLowerCase());
  }

  async function dPatient(id) {
    const r = await API.get('/doctor/patients/' + id);
    const p = r.patient;
    sShell('patients', esc(p.full_name), `<a href="#/patients" style="color:var(--teal-600);font-weight:600">← Bemorlarim</a>`, `
      <div class="profile"><div class="card p-card"><span class="avatar lg">${esc(initials(p.full_name))}</span><h3>${esc(p.full_name)}</h3><div class="muted small">${esc(p.phone || '')}</div>
        <div class="med-tags">${p.blood_type ? `<span class="badge b-red">${icon('drop', 'sm')}${esc(p.blood_type)}</span>` : ''}<span class="badge b-teal">${p.gender === 'erkak' ? 'Erkak' : 'Ayol'}</span></div>
        <div style="margin-top:18px"><div class="kv"><span>Yoshi</span><b>${p.birth_date ? age(p.birth_date) + ' yosh' : '—'}</b></div><div class="kv"><span>Manzil</span><b>${esc(p.address || '—')}</b></div>
        <div class="kv"><span>Allergiya</span><b style="color:${p.allergies ? 'var(--red)' : 'inherit'}">${esc(p.allergies || "yo'q")}</b></div><div class="kv"><span>Surunkali</span><b>${esc(p.chronic || "yo'q")}</b></div></div>
        <div style="text-align:left;margin-top:20px"><div class="small" style="font-weight:600;margin-bottom:6px">Sizdagi navbatlar</div>
        ${r.appointments.map((a) => `<div class="kv"><span>${esc(a.ticket)} · ${fmtDate(a.date)}</span>${status(a.status)}</div>`).join('')}</div></div>
      <div><div class="card-head"><h3>Kasallik tarixi</h3><span class="muted small">${r.records.length} ta yozuv</span></div>
        <div class="timeline">${r.records.map(recordCard).join('') || '<div class="card empty">Yozuvlar yo\'q.</div>'}</div></div></div>`);
  }

  async function sProfile() {
    const p = await API.get('/profile');
    sShell('profile', 'Profil', "Ism, telefon va parolingiz.", `<div class="profile"><div class="card p-card"><span class="avatar lg">${esc(initials(p.full_name))}</span><h3>${esc(p.full_name)}</h3>
      <div class="muted small">@${esc(p.login)}</div><div class="med-tags">${role(p.role)}</div>
      ${p.role === 'doctor' ? `<div style="margin-top:18px"><div class="kv"><span>Mutaxassislik</span><b>${esc(p.specialty)}</b></div><div class="kv"><span>Bo'lim</span><b>${esc(p.department)}</b></div><div class="kv"><span>Xona</span><b>${esc(p.room)}</b></div></div>` : ''}</div>
      <div><div class="card card-pad" style="margin-bottom:20px"><div class="card-head"><h3>Shaxsiy ma'lumotlar</h3></div>${profileForm(p, false)}</div>
      <div class="card card-pad"><div class="card-head"><h3>Parolni o'zgartirish</h3></div>${passForm()}</div></div></div>`);
    bindProfile(sProfile);
  }
  async function sNotifs() {
    const list = await API.get('/notifications');
    sShell('notifs', 'Bildirishnomalar', '', `<div class="card" style="max-width:860px">${notifList(list)}</div>`);
    API.post('/notifications/read').catch(() => {});
  }

  /* ================= ADMIN ================= */
  async function aDash() {
    const [s, docs] = await Promise.all([API.get('/admin/stats'), API.get('/admin/doctors')]);
    const deps = s.by_department.slice(0, 6), max = Math.max(1, ...deps.map((d) => d.count));
    const accepting = docs.filter((d) => d.active && d.accepting).length;
    const top = docs.filter((d) => d.active).sort((x, y) => y.queue_today - x.queue_today).slice(0, 6);
    const dot = (a) => /finish|confirm|approve|create|book/.test(a) ? 'teal' : /cancel|reject|noshow|block/.test(a) ? 'amber' : 'gray';
    sShell('dash', 'Umumiy holat', `${fmtDate(s.date, true)} · bugungi ko'rsatkichlar`, `
      <div class="kpis">
        <div class="kpi hl"><span>Bugungi navbatlar</span><b>${s.today}</b><em>${s.done_today} tasi qabul qilindi</em></div>
        <div class="kpi"><span>Shifokorlar</span><b>${s.doctors}</b><em>${accepting} tasi qabul qilyapti</em></div>
        <div class="kpi"><span>Bemorlar</span><b>${s.patients}</b><em>Ro'yxatdan o'tganlar</em></div>
        <div class="kpi"><span>Bekor so'rovlari</span><b class="amber">${s.cancel_requests}</b><em>Shifokor javobini kutyapti</em></div></div>
      <div class="dgrid admin">
        <section class="card card-pad"><div class="card-head"><h3>Bo'limlar bandligi</h3><a href="#/appointments" class="small" style="color:var(--teal-600);font-weight:600">Navbatlar →</a></div>
          ${deps.map((d) => `<div class="bar"><div><span>${esc(d.name)}</span><b>${d.count}</b></div><i><em style="width:${Math.max(2, (d.count / max) * 100)}%"></em></i></div>`).join('')}</section>
        <section class="card card-pad"><div class="card-head"><h3>Shifokorlar</h3><a href="#/doctors" class="small" style="color:var(--teal-600);font-weight:600">Hammasi →</a></div>
          <div class="tbl-wrap"><table class="table tbl"><thead><tr><th>Shifokor</th><th>Bo'lim</th><th style="text-align:right">Bugun</th><th>Holat</th></tr></thead><tbody>
          ${top.map((d) => `<tr><td><b>${esc(d.full_name)}</b></td><td class="muted">${esc(d.specialty)}</td><td style="text-align:right">${d.queue_today}</td>
            <td>${d.accepting ? '<span class="badge b-teal">Qabul qilyapti</span>' : `<span class="badge b-amber" title="${esc(d.not_accepting_reason || '')}">Yozilish yopiq</span>`}</td></tr>`).join('')}
          </tbody></table></div></section></div>
      <section class="card card-pad"><div class="card-head"><h3>So'nggi amallar</h3><a href="#/audit" class="small" style="color:var(--teal-600);font-weight:600">Jurnal →</a></div>
        ${s.recent.map((l) => `<div class="logline"><span class="t">${esc(String(l.created_at).slice(11, 16))}</span><i class="${dot(l.action)}"></i><span><b>${esc(l.user)}</b> ${esc(l.details)}</span></div>`).join('') || '<div class="empty">Hali amal yo\'q.</div>'}</section>`,
      `<a class="btn btn-primary" href="#/doctors">${icon('plus')}Shifokor qo'shish</a>`);
  }


  async function aDoctors() {
    const [docs, deps] = await Promise.all([API.get('/admin/doctors'), API.get('/departments')]);
    sShell('doctors', 'Shifokorlar', "Shifokor hisoblarini yarating, tahrirlang va bloklang.", `
      <div class="toolbar"><div class="search">${icon('search')}<input class="input" id="q" placeholder="Ism, mutaxassislik, login"></div></div>
      <div class="card table-card"><table class="table"><thead><tr><th>Shifokor</th><th>Bo'lim</th><th>Xona</th><th>Login</th><th>Qabul</th><th>Holat</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`,
      `<button class="btn btn-primary" id="add">${icon('plus')}Shifokor qo'shish</button>`);
    const form = (d = {}) => `<div class="grid-2">${field("To'liq ism", 'full_name', d.full_name, 'text', 'required')}${field('Telefon', 'phone', d.phone)}</div>
      <div class="grid-2">${field('Login', 'login', d.login, 'text', 'required')}${field(d.id ? 'Yangi parol (ixtiyoriy)' : 'Parol', 'password', '', 'text', d.id ? 'placeholder="o\'zgartirmaslik uchun bo\'sh qoldiring"' : 'required')}</div>
      <div class="grid-2">${select("Bo'lim", 'department_id', deps.map((x) => [x.id, `${x.name} — ${x.hospital}`]), d.department_id)}${field('Mutaxassislik', 'specialty', d.specialty, 'text', 'required placeholder="Terapevt"')}</div>
      <div class="grid-3">${field('Xona', 'room', d.room, 'text', 'required')}${field('Tajriba (yil)', 'experience', d.experience || 0, 'number', 'min="0"')}${select('Qabul (daq.)', 'slot_minutes', [10, 15, 20, 30, 45, 60], d.slot_minutes || 20)}</div>
      ${field("Qisqacha ma'lumot", 'bio', d.bio, 'textarea')}`;
    const draw = (q) => {
      $('#tb').innerHTML = docs.filter((d) => !q || (d.full_name + d.specialty + d.login).toLowerCase().includes(q)).map((d) => `<tr>
        <td><div class="who"><span class="avatar">${esc(initials(d.full_name))}</span><div><b>${esc(d.full_name)}</b><div class="tiny muted">${esc(d.specialty)}</div></div></div></td>
        <td>${esc(d.department)}</td><td>${esc(d.room)}</td><td class="muted">@${esc(d.login)}</td>
        <td>${d.accepting ? '<span class="badge b-green">Ochiq</span>' : `<span class="badge b-amber" title="${esc(d.not_accepting_reason)}">Yopiq</span>`}</td>
        <td>${d.active ? '<span class="badge b-teal">Faol</span>' : '<span class="badge b-red">Bloklangan</span>'}</td>
        <td class="acts"><button class="btn btn-ghost btn-sm" data-e="${d.id}">${icon('edit', 'sm')}</button><button class="btn ${d.active ? 'btn-danger' : 'btn-light'} btn-sm" data-b="${d.id}">${d.active ? 'Bloklash' : 'Faollashtirish'}</button></td></tr>`).join('')
        || '<tr><td colspan="7"><div class="empty">Topilmadi.</div></td></tr>';
      $$('[data-e]').forEach((b) => b.onclick = async () => {
        const d = docs.find((x) => x.id == b.dataset.e);
        if (await modal({ title: 'Shifokorni tahrirlash', wide: true, body: form(d), onOk: (f) => API.put('/admin/doctors/' + d.id, f) })) { toast('Saqlandi'); aDoctors(); }
      });
      $$('[data-b]').forEach((b) => b.onclick = async () => {
        const d = docs.find((x) => x.id == b.dataset.b);
        await API.put(`/admin/users/${d.id}/active`, { active: !d.active }); toast(d.active ? 'Bloklandi' : 'Faollashtirildi'); aDoctors();
      });
    };
    draw(''); $('#q').oninput = (e) => draw(e.target.value.trim().toLowerCase());
    $('#add').onclick = async () => { if (await modal({ title: "Yangi shifokor", sub: 'Shifokor shu login va parol bilan tizimga kiradi.', wide: true, body: form(), onOk: (f) => API.post('/admin/doctors', f) })) { toast("Shifokor qo'shildi"); aDoctors(); } };
  }

  async function aUsers() {
    const users = await API.get('/admin/users');
    let R = '';
    sShell('users', 'Foydalanuvchilar', "Barcha hisoblar: bemorlar, shifokorlar va adminlar.", `
      <div class="toolbar"><div class="search">${icon('search')}<input class="input" id="q" placeholder="Ism, login yoki telefon"></div>
        <div class="seg" style="margin:0"><button data-r="" class="on">Barchasi</button><button data-r="patient">Bemorlar</button><button data-r="doctor">Shifokorlar</button><button data-r="admin">Adminlar</button></div></div>
      <div class="card table-card"><table class="table"><thead><tr><th>Foydalanuvchi</th><th>Login</th><th>Rol</th><th>Telefon</th><th>Ro'yxatdan o'tgan</th><th>Holat</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`,
      `<button class="btn btn-primary" id="add">${icon('plus')}Admin qo'shish</button>`);
    const draw = () => {
      const q = $('#q').value.trim().toLowerCase();
      $$('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.r === R));
      $('#tb').innerHTML = users.filter((u) => (!R || u.role === R) && (!q || (u.full_name + u.login + (u.phone || '')).toLowerCase().includes(q))).map((u) => `<tr>
        <td><div class="who"><span class="avatar">${esc(initials(u.full_name))}</span><b>${esc(u.full_name)}</b></div></td><td class="muted">@${esc(u.login)}</td><td>${role(u.role)}</td>
        <td>${esc(u.phone || '—')}</td><td>${fmtFull(u.created_at)}</td><td>${u.active ? '<span class="badge b-teal">Faol</span>' : '<span class="badge b-red">Bloklangan</span>'}</td>
        <td class="acts"><button class="btn btn-ghost btn-sm" data-p="${u.id}" title="Parolni tiklash">${icon('key', 'sm')}</button>${u.id === ME.id ? '' : `<button class="btn ${u.active ? 'btn-danger' : 'btn-light'} btn-sm" data-b="${u.id}">${u.active ? 'Bloklash' : 'Faollashtirish'}</button>`}</td></tr>`).join('')
        || '<tr><td colspan="7"><div class="empty">Topilmadi.</div></td></tr>';
      $$('[data-b]').forEach((b) => b.onclick = async () => { const u = users.find((x) => x.id == b.dataset.b); await API.put(`/admin/users/${u.id}/active`, { active: !u.active }); toast('Saqlandi'); aUsers(); });
      $$('[data-p]').forEach((b) => b.onclick = async () => {
        const u = users.find((x) => x.id == b.dataset.p);
        if (await modal({ title: 'Parolni tiklash', sub: `${esc(u.full_name)} (@${esc(u.login)}) uchun yangi parol.`, body: field('Yangi parol', 'password', '', 'text', 'required'), onOk: (f) => API.put(`/admin/users/${u.id}/password`, f) })) toast('Parol yangilandi');
      });
    };
    $('#q').oninput = draw; $$('.seg button').forEach((b) => b.onclick = () => { R = b.dataset.r; draw(); }); draw();
    $('#add').onclick = async () => {
      if (await modal({ title: "Yangi admin", body: field("To'liq ism", 'full_name', '', 'text', 'required') + `<div class="grid-2">${field('Login', 'login', '', 'text', 'required')}${field('Parol', 'password', '', 'text', 'required')}</div>` + field('Telefon', 'phone', ''),
        onOk: (f) => API.post('/admin/admins', f) })) { toast("Admin qo'shildi"); aUsers(); }
    };
  }

  async function aDepartments() {
    const [hosps, deps] = await Promise.all([API.get('/hospitals'), API.get('/departments')]);
    sShell('departments', "Shifoxona va bo'limlar", "Bemorlar bosh sahifada ko'radigan shifoxonalar va ulardagi bo'limlar.", `
      <div class="hosp-grid" style="margin-bottom:26px">${hosps.map((h) => `<div class="card hosp" style="padding:24px"><div style="display:flex;justify-content:space-between;gap:10px"><h3 style="margin-bottom:14px">${esc(h.name)}</h3><button class="btn btn-ghost btn-sm" data-he="${h.id}">${icon('edit', 'sm')}</button></div>
        <div class="info-row">${icon('pin')}${esc(h.address)}</div><div class="info-row">${icon('clock')}${esc(h.hours)}</div><div class="info-row">${icon('call')}${esc(h.phone)}</div>
        <div style="display:flex;gap:8px;margin-top:12px"><span class="badge b-teal">${h.departments} bo'lim</span><span class="badge b-blue">${h.doctors} shifokor</span></div></div>`).join('')}</div>
      <div class="card table-card"><div class="card-pad" style="padding-bottom:0"><div class="card-head"><h3>Bo'limlar</h3><button class="btn btn-light btn-sm" id="addd">${icon('plus', 'sm')}Bo'lim qo'shish</button></div></div>
        <table class="table"><thead><tr><th>Bo'lim</th><th>Shifoxona</th><th>Shifokorlar</th><th></th></tr></thead><tbody>
        ${deps.map((d) => `<tr><td><b>${esc(d.name)}</b></td><td>${esc(d.hospital)}</td><td>${d.doctors}</td><td class="acts"><button class="btn btn-ghost btn-sm" data-de="${d.id}">${icon('edit', 'sm')}</button><button class="btn btn-danger btn-sm" data-dd="${d.id}">${icon('trash', 'sm')}</button></td></tr>`).join('')}</tbody></table></div>`,
      `<button class="btn btn-primary" id="addh">${icon('plus')}Shifoxona qo'shish</button>`);
    const hForm = (h = {}) => field('Nomi', 'name', h.name, 'text', 'required') + field('Manzil', 'address', h.address, 'text', 'required') + `<div class="grid-2">${field('Ish vaqti', 'hours', h.hours || '08:00 – 18:00')}${field('Telefon', 'phone', h.phone)}</div>`;
    const dForm = (d = {}) => field('Nomi', 'name', d.name, 'text', 'required') + select('Shifoxona', 'hospital_id', hosps.map((h) => [h.id, h.name]), d.hospital_id);
    $('#addh').onclick = async () => { if (await modal({ title: 'Yangi shifoxona', body: hForm(), onOk: (f) => API.post('/admin/hospitals', f) })) { toast("Qo'shildi"); aDepartments(); } };
    $('#addd').onclick = async () => { if (await modal({ title: "Yangi bo'lim", body: dForm(), onOk: (f) => API.post('/admin/departments', f) })) { toast("Qo'shildi"); aDepartments(); } };
    $$('[data-he]').forEach((b) => b.onclick = async () => { const h = hosps.find((x) => x.id == b.dataset.he); if (await modal({ title: 'Shifoxonani tahrirlash', body: hForm(h), onOk: (f) => API.put('/admin/hospitals/' + h.id, f) })) { toast('Saqlandi'); aDepartments(); } });
    $$('[data-de]').forEach((b) => b.onclick = async () => { const d = deps.find((x) => x.id == b.dataset.de); if (await modal({ title: "Bo'limni tahrirlash", body: dForm(d), onOk: (f) => API.put('/admin/departments/' + d.id, f) })) { toast('Saqlandi'); aDepartments(); } });
    $$('[data-dd]').forEach((b) => b.onclick = async () => {
      if (await confirmBox("Bo'limni o'chirasizmi?", "Faqat shifokori yo'q bo'limni o'chirish mumkin.", "O'chirish", 'btn-danger')) {
        try { await API.del('/admin/departments/' + b.dataset.dd); toast("O'chirildi"); aDepartments(); } catch (e) { toast(e.message, true); }
      }
    });
  }

  async function aAppointments() {
    const today = (await API.get('/admin/stats')).date;
    let D = today, S = '';
    sShell('appointments', 'Navbatlar', "Barcha shifokorlardagi navbatlar. Kasallik tarixi maxfiy — u bu yerda ko'rinmaydi.", `
      <div class="toolbar"><input class="input" type="date" id="d" value="${D}" style="width:190px"><button class="btn btn-ghost btn-sm" id="all">Barcha kunlar</button>
        <select class="select" id="s" style="width:200px"><option value="">Barcha holatlar</option>${Object.entries(UI.STATUS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></div>
      <div class="card table-card"><table class="table"><thead><tr><th>Chipta</th><th>Bemor</th><th>Shifokor</th><th>Sana va vaqt</th><th>Holat</th><th>Olingan</th></tr></thead><tbody id="tb"></tbody></table></div>`);
    const draw = async () => {
      const list = await API.get(`/admin/appointments?date=${D}&status=${S}`);
      $('#tb').innerHTML = list.map((a) => `<tr><td><span class="q-no" style="width:56px;height:38px">${esc(a.ticket)}</span></td><td><b>${esc(a.patient)}</b><div class="tiny muted">${esc(a.patient_phone || '')}</div></td>
        <td>${esc(a.doctor)}<div class="tiny muted">${esc(a.specialty)} · ${esc(a.room)}-xona</div></td><td>${fmtDate(a.date)}, ${esc(a.time)}</td><td>${status(a.status)}</td><td class="muted small">${fmtDT(a.created_at)}</td></tr>`).join('')
        || '<tr><td colspan="6"><div class="empty">Navbat topilmadi.</div></td></tr>';
    };
    $('#d').onchange = (e) => { D = e.target.value; draw(); };
    $('#all').onclick = () => { D = ''; $('#d').value = ''; draw(); };
    $('#s').onchange = (e) => { S = e.target.value; draw(); };
    draw();
  }

  const ACT = { login: 'Kirish', logout: 'Chiqish', register: "Ro'yxatdan o'tish", book: 'Navbat olish', cancel: 'Bekor qilish', 'cancel.request': "Bekor so'rovi",
    confirm: 'Tasdiqlash', reject: 'Rad etish', call: 'Chaqirish', finish: 'Yakunlash', noshow: 'Kelmadi', 'cancel.approve': 'Bekorga rozilik', 'cancel.reject': 'Bekorni rad etish',
    accepting: 'Qabul holati', schedule: 'Ish vaqti', dayoff: 'Dam olish kuni', profile: 'Profil', password: 'Parol', 'record.add': 'Shaxsiy yozuv', 'record.view': "Kartani ko'rish",
    'doctor.create': "Shifokor qo'shish", 'doctor.update': 'Shifokor tahriri', 'user.block': 'Bloklash', 'user.unblock': 'Faollashtirish', 'user.password': 'Parol tiklash',
    'admin.create': "Admin qo'shish", 'hospital.create': "Shifoxona qo'shish", 'hospital.update': 'Shifoxona tahriri', 'department.create': "Bo'lim qo'shish",
    'department.update': "Bo'lim tahriri", 'department.delete': "Bo'lim o'chirish", setup: "O'rnatish" };
  async function aAudit() {
    const list = await API.get('/admin/audit');
    sShell('audit', 'Amallar jurnali', "Tizimdagi muhim amallar: kirish, navbat olish, tasdiqlash, o'zgartirishlar.", `
      <div class="card table-card"><table class="table"><thead><tr><th>Vaqt</th><th>Kim</th><th>Amal</th><th>Tafsilot</th></tr></thead><tbody>
      ${list.map((l) => `<tr><td class="muted small" style="white-space:nowrap">${fmtDT(l.created_at)}</td><td><div class="who"><span class="avatar" style="width:32px;height:32px;font-size:12px">${esc(initials(l.user))}</span><div><b>${esc(l.user)}</b><div>${role(l.role)}</div></div></div></td>
        <td><span class="badge b-gray">${esc(ACT[l.action] || l.action)}</span></td><td>${esc(l.details)}</td></tr>`).join('')}</tbody></table></div>`);
  }

  /* ================= TABLO (kutish zali televizori) ================= */
  async function vBoard(hid) {
    document.title = 'Navbat tablosi — DilMed-Navbat';
    const draw = async () => {
      let b;
      try { b = await API.get('/board' + (hid ? '/' + hid : '')); } catch (e) { root.innerHTML = `<div class="board"><p>${esc(e.message)}</p></div>`; return; }
      const now = new Date();
      root.innerHTML = `<div class="board"><div class="board-head"><div><div class="brand"><span class="logo"><i></i></span><span>DilMed-<b>Navbat</b></span></div>
          <div style="color:rgba(255,255,255,.6);margin-top:8px">${esc(b.hospital.name)} · Navbat tablosi</div></div>
          <div style="text-align:right"><div class="clock">${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}</div><div style="color:rgba(255,255,255,.6)">${fmtDate(iso(now), true)}</div></div></div>
        <div class="board-grid">${b.rooms.map((r) => `<div class="b-card"><div class="room"><span>${esc(r.specialty)}</span><span>${esc(r.room)}-xona</span></div><h3>${esc(r.doctor)}</h3>
          <div class="now"><span>Qabulda</span><b>${esc(r.current || '—')}</b></div>
          <div class="next">Keyingilar: ${r.next.length ? r.next.map((n) => `<i>${esc(n)}</i>`).join('') : "yo'q"}</div></div>`).join('') || '<p>Bugun navbat yo\'q.</p>'}</div></div>`;
    };
    await draw();
    timer = setInterval(draw, 10000);
  }

  route();
})();
