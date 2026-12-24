/* GPA-Kalkulyator — brauzer ilovasi (SPA). Kirishda rol aniqlanadi: talaba, o'qituvchi yoki admin o'z oynasini ko'radi. */
(function () {
  const { icon, esc, $, $$, fmtDate, fmtDT, initials, status, role, grade, gpa, score, gradeOf, ring, toast, modal, confirmBox, field, select } = UI;
  const S = { user: null, scale: [], unread: 0 };
  const root = $('#app');
  const DEMO = [['Talaba', 'talaba', 'Talaba2026!'], ["O'qituvchi", 'oqituvchi', 'Oqituvchi2026!'], ['Admin', 'admin', 'Admin2026!']];
  const empty = (text, ic = 'inbox') => `<div class="empty">${icon(ic)}<div>${esc(text)}</div></div>`;
  const brand = () => `<span class="brand-mark">A+</span><span>GPA<em>·Hisob</em></span>`;
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };

  async function loadScale() { S.scale = (await API.get('/scale')).scale; }

  /* ======================= Kirish va ro'yxatdan o'tish ======================= */
  async function vAuth(mode = 'login') {
    document.title = 'Kirish — GPA-Kalkulyator';
    let groups = [];
    if (mode === 'register') { try { groups = await API.get('/groups'); } catch (e) { /* ko'rsatamiz */ } }
    root.innerHTML = `<div class="auth">
      <section class="auth-art">
        <a class="brand" href="#/">${brand()}</a>
        <div style="display:flex;flex-direction:column;gap:18px;margin-top:auto">
          <span class="pill"><span class="dot"></span>Kredit-modul tizimi uchun</span>
          <h1>GPA'ingizni bilib turing — maqsadingizni rejalashtiring</h1>
          <p>O'qituvchi bahoni kiritadi, GPA o'zi hisoblanadi. Login va parolingiz bilan kiring — tizim rolingizga mos oynani ochadi.</p>
        </div>
        <div class="art-gpa">${ring(3.46, 104, '')}
          <div style="display:flex;flex-direction:column;gap:6px">
            <span class="small" style="color:rgba(255,255,255,.72)">Umumiy GPA · 4.00 shkala</span>
            <b style="font-size:17px">Semestr GPA va umumiy GPA alohida</b>
            <span class="small" style="color:rgba(255,255,255,.72)">Maqsad kalkulyatori qaysi baho kerakligini aytadi</span>
          </div>
        </div>
        <div class="art-roles" style="margin-bottom:auto">
          <div><b>Talaba</b><span>GPA, baholar, maqsad kalkulyatori</span></div>
          <div><b>O'qituvchi</b><span>Fanlari, baho kiritish, e'tirozlar</span></div>
          <div><b>Admin</b><span>Guruhlar, fanlar, baho shkalasi</span></div>
        </div>
      </section>
      <section class="auth-form">
        <form novalidate>
          <div><h2>${mode === 'login' ? 'Xush kelibsiz' : "Ro'yxatdan o'tish"}</h2>
            <p class="muted" style="margin:6px 0 0">${mode === 'login' ? "Hisobingizga kiring yoki talaba sifatida ro'yxatdan o'ting." : "Talaba hisobini yarating — guruhingiz fanlari avtomatik qo'shiladi."}</p></div>
          <div class="seg" role="tablist">
            <button type="button" data-m="login" class="${mode === 'login' ? 'on' : ''}" role="tab" aria-selected="${mode === 'login'}">Kirish</button>
            <button type="button" data-m="register" class="${mode === 'register' ? 'on' : ''}" role="tab" aria-selected="${mode === 'register'}">Ro'yxatdan o'tish</button>
          </div>
          <div class="form-msg bad hidden" role="alert"></div>
          ${mode === 'register' ? `
            ${field('Ism va familiya', 'full_name', '', 'text', 'autocomplete="name" placeholder="Masalan: Aziza Karimova"')}
            ${select('Guruh', 'group_id', [['', groups.length ? 'Guruhni tanlang' : 'Guruhlar yuklanmadi']].concat(groups.map((g) => [g.id, `${g.name} — ${g.faculty}`])), '')}` : ''}
          ${field('Login', 'login', '', 'text', 'autocomplete="username" autocapitalize="off" spellcheck="false"' + (mode === 'register' ? ' placeholder="lotin harflari yoki email"' : ''))}
          ${field('Parol', 'password', '', 'password', `autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}"`)}
          <button class="btn btn-primary" type="submit" style="min-height:52px;font-size:16px">${mode === 'login' ? 'Kirish' : "Ro'yxatdan o'tish"} ${icon('arrow')}</button>
          <div class="note">O'qituvchi va admin hisoblarini o'quv bo'limi beradi. Ro'yxatdan o'tish faqat talabalar uchun.</div>
          ${mode === 'login' ? `<div class="demo"><span class="sub2">Namunaviy hisoblar (bosing — to'ldiriladi):</span>
            ${DEMO.map(([r, l, p]) => `<button type="button" data-l="${l}" data-p="${p}"><b>${r}</b><code>${l} / ${p}</code></button>`).join('')}</div>` : ''}
        </form>
      </section></div>`;
    const form = $('form', root), msg = $('.form-msg', form);
    $$('.seg button', form).forEach((b) => b.addEventListener('click', () => vAuth(b.dataset.m)));
    $$('.demo button', form).forEach((b) => b.addEventListener('click', () => { form.login.value = b.dataset.l; form.password.value = b.dataset.p; form.password.focus(); }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      const btn = $('button[type=submit]', form); btn.disabled = true; msg.classList.add('hidden');
      try {
        const r = await API.post(mode === 'login' ? '/auth/login' : '/auth/register', data);
        S.user = r.user;
        await loadScale();
        location.hash = '#/';
        route();
      } catch (err) { msg.textContent = err.message; msg.classList.remove('hidden'); btn.disabled = false; }
    });
    setTimeout(() => (form.full_name || form.login).focus(), 30);
  }

  async function logout() {
    try { await API.post('/auth/logout'); } catch (e) { /* baribir chiqamiz */ }
    S.user = null; location.hash = '#/'; vAuth();
  }

  /* ======================= Oynalar (rolga qarab) ======================= */
  const NAV = {
    student: [['#/', 'Bosh sahifa', 'home'], ['#/grades', 'Baholarim', 'book'], ['#/calc', 'Kalkulyator', 'calc'], ['#/appeals', "E'tirozlar", 'flag']],
    teacher: [['#/', 'Fanlarim', 'book'], ['#/appeals', "E'tirozlar", 'flag'], ['#/notifs', 'Bildirishnomalar', 'bell'], ['#/profile', 'Profil', 'user']],
    admin: [['#/', 'Umumiy holat', 'grid'], ['#/students', 'Talabalar', 'users'], ['#/teachers', "O'qituvchilar", 'award'], ['#/groups', 'Guruhlar', 'layers'],
      ['#/subjects', 'Fanlar va semestrlar', 'cal'], ['#/scale', 'Baho shkalasi', 'sliders'], ['#/audit', 'Amallar jurnali', 'list'], ['#/profile', 'Profil', 'user']]
  };
  const ROUTES = {
    student: [[/^\/$/, sHome], [/^\/grades$/, sGrades], [/^\/calc$/, sCalc], [/^\/appeals$/, sAppeals], [/^\/notifs$/, vNotifs], [/^\/profile$/, vProfile]],
    teacher: [[/^\/$/, tSubjects], [/^\/subject\/(\d+)$/, tSubject, '#/'], [/^\/appeals$/, tAppeals], [/^\/notifs$/, vNotifs], [/^\/profile$/, vProfile]],
    admin: [[/^\/$/, aDash], [/^\/students$/, (v) => aUsers(v, 'student')], [/^\/teachers$/, (v) => aUsers(v, 'teacher')], [/^\/groups$/, aGroups],
      [/^\/subjects$/, aSubjects], [/^\/scale$/, aScale], [/^\/audit$/, aAudit], [/^\/notifs$/, vNotifs], [/^\/profile$/, vProfile]]
  };

  function shell() {
    const u = S.user, r = u.role;
    if ($('#view') && root.dataset.role === r) return $('#view');
    root.dataset.role = r;
    if (r === 'student') {
      root.innerHTML = `<header class="top"><div class="top-in">
          <a class="brand" href="#/">${brand()}</a>
          <nav aria-label="Asosiy menyu">${NAV.student.map(([h, t, i]) => `<a href="${h}" data-nav="${h}">${icon(i)}${t}</a>`).join('')}</nav>
          <div class="top-right">
            <a class="icon-btn" href="#/notifs" aria-label="Bildirishnomalar">${icon('bell')}<span class="cnt hidden" id="unread"></span></a>
            <a class="me" href="#/profile"><span class="av">${esc(initials(u.full_name))}</span>${esc(u.full_name.split(' ')[0])} · ${esc(u.group_name || '')}</a>
            <button class="icon-btn" id="out" aria-label="Chiqish" title="Chiqish">${icon('logout')}</button>
          </div></div></header>
        <main class="page" id="view"></main>`;
    } else {
      root.innerHTML = `<div class="shell ${r === 'admin' ? 'is-admin' : 'is-teacher'}">
        <aside class="side">
          <a class="brand" href="#/">${brand()}</a>
          <div class="side-me"><span class="av">${esc(initials(u.full_name))}</span><div><b>${esc(u.full_name)}</b><span>${esc(u.department || (r === 'admin' ? 'Admin' : "O'qituvchi"))}</span></div></div>
          <nav aria-label="Asosiy menyu">${NAV[r].map(([h, t, i]) => `<a href="${h}" data-nav="${h}">${icon(i)}${t}${h === '#/appeals' ? '<span class="cnt hidden" id="ap-cnt"></span>' : ''}${h === '#/notifs' ? '<span class="cnt hidden" id="unread"></span>' : ''}</a>`).join('')}</nav>
          <button class="out" id="out">${icon('logout')}Chiqish</button>
        </aside>
        <main class="main" id="view"></main></div>`;
    }
    $('#out').addEventListener('click', logout);
    return $('#view');
  }

  let routeSeq = 0;
  async function route() {
    if (!S.user) return vAuth();
    const h = (location.hash.slice(1) || '/').split('?')[0];
    const list = ROUTES[S.user.role] || [];
    let fn = null, args = [], navKey = '#' + h;
    for (const [re, f, nk] of list) { const m = h.match(re); if (m) { fn = f; args = m.slice(1); if (nk) navKey = nk; break; } }
    if (!fn) { location.hash = '#/'; return; }
    const view = shell();
    $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === navKey));
    const seq = ++routeSeq;
    view.innerHTML = '<div class="empty">Yuklanmoqda…</div>';
    try {
      await fn(view, ...args);
      if (seq === routeSeq) window.scrollTo(0, 0);
    } catch (e) {
      if (e.status === 401) { S.user = null; return vAuth(); }
      if (seq === routeSeq) view.innerHTML = `<div class="card">${empty(e.message, 'alert')}</div>`;
    }
    refreshCounters();
  }

  async function refreshCounters() {
    try {
      const n = (await API.get('/notifications/unread')).count, el = $('#unread');
      if (el) { el.textContent = n; el.classList.toggle('hidden', !n); }
    } catch (e) { /* jim */ }
  }
  function setApCount(n) { const el = $('#ap-cnt'); if (el) { el.textContent = n; el.classList.toggle('hidden', !n); } }

  /* ======================= Talaba ======================= */
  const verdict = (v) => v == null ? "Hali baho yo'q" : v >= 3.5 ? "A'lo natija" : v >= 3 ? 'Yaxshi natija' : v >= 2 ? 'Qoniqarli natija' : "Xavf ostida — GPA 2.00 dan past";
  /* Boshlang'ich maqsad: 3.50 dan yuqori bo'lsa — hozirgisini saqlash, past bo'lsa — biroz yuqoriroq */
  const defTarget = (v) => v == null ? 3.0 : v >= 3.5 ? Math.floor(v * 10) / 10 : Math.min(3.5, Math.floor(v * 10) / 10 + 0.2);
  const curSem = (d) => d.semesters.find((s) => s.id === d.current_semester) || d.semesters[d.semesters.length - 1];

  function semChart(sems) {
    if (!sems.length) return empty("Hali fanlar yo'q");
    return `<div class="cols">${sems.map((s) => `<div><b class="${s.gpa == null ? 'muted' : ''}">${gpa(s.gpa)}</b>
        <i class="${s.gpa == null ? 'empty' : s.is_current ? 'cur' : ''}" style="height:${s.gpa == null ? 40 : Math.max(8, s.gpa / 4 * 130)}px"></i></div>`).join('')}</div>
      <div class="cols-l">${sems.map((s) => `<span>${esc(s.name.split(' · ')[0])}${s.is_current ? ' (joriy)' : ''}</span>`).join('')}</div>`;
  }

  function semTable(sem, withAppeal) {
    return `<div class="tbl-wrap"><table class="tbl" style="min-width:600px">
      <thead><tr><th>Fan</th><th class="c">Kredit</th><th class="c">Ball</th><th class="c">Baho</th><th class="r">Ochko × kredit</th>${withAppeal ? '<th class="r">E\'tiroz</th>' : ''}</tr></thead>
      <tbody>${sem.subjects.map((x) => `<tr>
        <td><b style="font-weight:600">${esc(x.name)}</b><div class="sub2">${esc(x.code)}${x.teacher ? ' · ' + esc(x.teacher) : ''}</div></td>
        <td class="c">${x.credits}</td><td class="c">${score(x.score)}</td><td class="c">${grade(x.letter)}</td>
        <td class="r" style="font-weight:600">${x.quality == null ? '<span class="muted">—</span>' : x.quality.toFixed(1)}</td>
        ${withAppeal ? `<td class="r">${x.appeal_status ? status(x.appeal_status) + ' ' : ''}${x.score != null && !sem.locked && x.appeal_status !== 'pending'
          ? `<button class="btn btn-ghost btn-sm" data-appeal="${x.enrollment_id}" data-name="${esc(x.name)}" data-score="${x.score}">${icon('flag')}E'tiroz</button>` : ''}</td>` : ''}
      </tr>`).join('')}</tbody></table></div>
      <div class="sumbar"><span>${sem.credits_graded} / ${sem.credits_total} kredit baholangan${sem.locked ? ' · <span class="badge b-gray">Semestr yopilgan</span>' : ''}</span><b>Semestr GPA: ${gpa(sem.gpa)}</b></div>`;
  }

  function bindAppeals(view, reload) {
    $$('[data-appeal]', view).forEach((b) => b.addEventListener('click', async () => {
      const ok = await modal({
        title: "Bahoga e'tiroz", sub: `«${esc(b.dataset.name)}» — hozirgi ball: ${esc(b.dataset.score)}. O'qituvchi e'tirozni ko'rib chiqib, ballni o'zgartiradi yoki sabab bilan rad etadi.`,
        body: field('Sabab', 'reason', '', 'textarea', 'placeholder="Masalan: laboratoriya ishi hisobga olinmagan" maxlength="600"'),
        ok: "E'tiroz yuborish",
        onOk: (d) => API.post('/student/appeals', { enrollment_id: +b.dataset.appeal, reason: d.reason })
      });
      if (ok) { toast("E'tiroz yuborildi — o'qituvchi javobini bildirishnomada ko'rasiz"); reload(); }
    }));
  }

  async function sHome(view) {
    document.title = 'Bosh sahifa — GPA-Kalkulyator';
    const d = await API.get('/student/home'), c = d.cumulative, cur = curSem(d);
    const last = [...d.semesters].reverse().find((s) => s.gpa != null && s.delta != null);
    const pct = Math.min(100, c.earned / c.required * 100);
    const tgt = defTarget(c.gpa);
    view.innerHTML = `
      <div class="page-h"><div><h1>Salom, ${esc(d.user.full_name.split(' ')[0])}!</h1><p>${esc(d.user.group_name || '')} · ${esc(d.user.faculty || '')} · ${esc(cur ? cur.name : '')}</p></div>
        <a class="btn btn-ghost" href="#/calc">${icon('calc')}“Agar…” kalkulyatori</a></div>
      <div class="grid2">
        <section class="hero">${ring(c.gpa)}
          <div class="info"><span>Umumiy GPA</span>
            <b>${verdict(c.gpa)}</b>${d.rank.rank ? `<span>Guruhda ${d.rank.rank}-o'rin · ${d.rank.of} kishidan</span>` : ''}
            <div class="row">${last ? `<span class="chip ${last.delta >= 0 ? 'up' : 'down'}">${esc(last.name.split(' · ')[0])}: ${gpa(last.gpa)} · ${last.delta >= 0 ? '↑' : '↓'} ${Math.abs(last.delta).toFixed(2)}</span>` : ''}
              <span class="chip">${c.earned} / ${c.required} kredit</span></div>
            <div class="progress-dark" title="Dastur kreditlari"><i style="width:${pct}%"></i></div>
          </div></section>
        <section class="card"><div class="card-h"><h2>Semestrlar bo'yicha GPA</h2><span class="sub2">4.00 shkala</span></div>${semChart(d.semesters)}</section>
      </div>
      <div class="grid-main">
        <section class="card">${cur ? `<div class="card-h"><h2>${esc(cur.name)} baholari</h2><a href="#/grades" class="small" style="font-weight:600">Barcha semestrlar →</a></div>${semTable(cur, true)}` : empty("Hali fanlarga yozilmagansiz")}</section>
        <div class="stack">
          <section class="card"><div class="card-h"><h2>Maqsad kalkulyatori</h2>${icon('target')}</div>
            <form id="tq" class="stack" style="gap:14px" novalidate>
              ${field('Maqsad GPA (shu semestr oxirigacha)', 'target', tgt.toFixed(2), 'number', 'min="0.01" max="4" step="0.01"')}
              <button class="btn btn-primary" type="submit">Hisoblash</button>
              <div id="tq-res"></div></form></section>
          <section class="card"><div class="card-h"><h2>So'nggi xabarlar</h2><a href="#/notifs" class="small">Hammasi</a></div>
            ${d.recent.length ? `<div class="feed">${d.recent.map((n) => `<div><span class="dot ${esc(n.kind)}"></span><span>${esc(n.text)}<br><span class="sub2">${fmtDT(n.created_at)}</span></span></div>`).join('')}</div>` : empty("Xabar yo'q", 'bell')}
            ${d.open_appeals ? `<div class="note info" style="margin-top:14px">${d.open_appeals} ta e'tirozingiz ko'rib chiqilmoqda.</div>` : ''}</section>
        </div>
      </div>`;
    bindAppeals(view, () => route());
    const tq = $('#tq', view);
    const run = async () => { $('#tq-res', view).innerHTML = targetBox(await API.get('/student/target?scope=current&target=' + encodeURIComponent(tq.target.value))); };
    tq.addEventListener('submit', (e) => { e.preventDefault(); run().catch((err) => toast(err.message, true)); });
    run().catch(() => {});
  }

  function targetBox(r) {
    if (r.status === 'ok') return `<div class="big-res"><span>Kerakli o'rtacha baho (${r.remaining_credits} kredit qolgan)</span><b>${r.required_points.toFixed(2)} · ${esc(r.letter)}</b><span>${esc(r.message)}</span></div>`;
    if (r.status === 'reached') return `<div class="big-res good"><span>Maqsad</span><b>Yetildi</b><span>${esc(r.message)}</span></div>`;
    if (r.status === 'impossible') return `<div class="big-res bad"><span>Eng yuqori mumkin bo'lgan GPA: ${gpa(r.max_gpa)}</span><b>Imkonsiz</b><span>${esc(r.message)}</span></div>`;
    return `<div class="note">${esc(r.message)}</div>`;
  }

  async function sGrades(view) {
    document.title = 'Baholarim — GPA-Kalkulyator';
    const d = await API.get('/student/grades');
    const tab = sessionStorage.getItem('semTab') || String(d.current_semester);
    const draw = (t) => {
      sessionStorage.setItem('semTab', t);
      const list = t === 'all' ? d.semesters : d.semesters.filter((s) => String(s.id) === t);
      view.innerHTML = `
        <div class="page-h"><div><h1>Baholarim</h1><p>Umumiy GPA: <b>${gpa(d.cumulative.gpa)}</b> · ${d.cumulative.credits} kredit baholangan · ${d.cumulative.earned} kredit o'zlashtirilgan</p></div>
          <div class="tabs" role="tablist">${d.semesters.map((s) => `<button class="tab ${String(s.id) === t ? 'on' : ''}" data-t="${s.id}" role="tab">${esc(s.name.split(' · ')[0])}</button>`).join('')}
            <button class="tab ${t === 'all' ? 'on' : ''}" data-t="all" role="tab">Hammasi</button></div></div>
        ${list.length ? list.map((s) => `<section class="card"><div class="card-h"><h2>${esc(s.name)}</h2>${s.is_current ? '<span class="badge b-indigo">Joriy semestr</span>' : ''}</div>${semTable(s, true)}</section>`).join('') : `<div class="card">${empty("Bu semestrda fan yo'q")}</div>`}
        <div class="note info">GPA = Σ(ochko × kredit) ÷ Σ(kredit). Faqat baholangan fanlar hisoblanadi; F (0 ochko) ham GPA'ga kiradi, lekin kredit o'zlashtirilmaydi. E'tiroz bir fan bo'yicha ko'pi bilan 2 marta, semestr yopilguncha.</div>`;
      $$('.tab', view).forEach((b) => b.addEventListener('click', () => draw(b.dataset.t)));
      bindAppeals(view, () => route());
    };
    draw(d.semesters.some((s) => String(s.id) === tab) || tab === 'all' ? tab : String(d.current_semester));
  }

  async function sCalc(view) {
    document.title = 'Kalkulyator — GPA-Kalkulyator';
    const d = await API.get('/student/grades'), cur = curSem(d), c = d.cumulative;
    let P = 0, G = 0;
    d.semesters.forEach((s) => s.subjects.forEach((x) => { if (x.quality != null) { P += x.quality; G += x.credits; } }));
    const extra = [];
    const letters = S.scale.map((g) => [g.letter, `${g.letter} — ${g.points.toFixed(2)} (${g.min_score}+)`]);
    const pts = (l) => (S.scale.find((g) => g.letter === l) || {}).points;
    const tgt = defTarget(c.gpa);
    view.innerHTML = `
      <div class="page-h"><div><h1>GPA kalkulyatori</h1><p>Hozirgi umumiy GPA: <b>${gpa(c.gpa)}</b> (${c.credits} kredit). Baholanmagan fanlarga taxminiy baho qo'yib ko'ring.</p></div></div>
      <div class="grid-main">
        <section class="card"><div class="card-h"><h2>“Agar…” rejimi — ${esc(cur ? cur.name : '')}</h2><span class="sub2">Haqiqiy baholar o'zgarmaydi</span></div>
          <div class="tbl-wrap"><table class="tbl" style="min-width:560px"><thead><tr><th>Fan</th><th class="c">Kredit</th><th>Baho</th></tr></thead><tbody id="wi"></tbody></table></div>
          <button class="btn btn-ghost btn-sm" id="add" style="margin-top:12px">${icon('plus')}Taxminiy fan qo'shish</button>
          <div class="kpis" style="margin-top:18px;grid-template-columns:repeat(3,minmax(0,1fr))">
            <div class="kpi"><span>Semestr GPA</span><b id="r-sem">—</b><small id="r-semc"></small></div>
            <div class="kpi accent"><span>Umumiy GPA bo'ladi</span><b id="r-cum">—</b><small id="r-cumc"></small></div>
            <div class="kpi"><span>O'zgarish</span><b id="r-d">—</b><small>hozirgiga nisbatan</small></div>
          </div></section>
        <div class="stack">
          <section class="card"><div class="card-h"><h2>Maqsad GPA</h2>${icon('target')}</div>
            <form id="tq" class="stack" style="gap:14px" novalidate>
              ${field('Maqsad GPA', 'target', tgt.toFixed(2), 'number', 'min="0.01" max="4" step="0.01"')}
              ${select('Qaysi fanlar hisobga olinsin', 'scope', [['current', 'Faqat joriy semestr'], ['all', 'Joriy va keyingi semestrlar']], 'current')}
              <button class="btn btn-primary" type="submit">Hisoblash</button><div id="tq-res"></div></form></section>
          <section class="card"><div class="card-h"><h2>Baho shkalasi</h2></div>
            <div class="scale-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">${S.scale.map((g) => `<div class="${g.points === 0 ? 'f' : ''}"><b>${esc(g.letter)}</b><span>${g.min_score}+ ball · ${g.points.toFixed(2)}</span></div>`).join('')}</div></section>
        </div></div>`;
    const draw = () => {
      const rows = (cur ? cur.subjects : []).map((x, i) => `<tr><td><b style="font-weight:600">${esc(x.name)}</b><div class="sub2">${esc(x.code)}</div></td><td class="c">${x.credits}</td>
        <td>${x.letter ? `${grade(x.letter)} <span class="sub2">haqiqiy baho</span>` : `<select class="select" data-i="${i}" aria-label="${esc(x.name)} uchun taxminiy baho" style="max-width:220px"><option value="">— baho yo'q —</option>${letters.map(([v, t]) => `<option value="${esc(v)}" ${x.guess === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`}</td></tr>`);
      extra.forEach((x, i) => rows.push(`<tr><td><input class="input" data-en="${i}" value="${esc(x.name)}" placeholder="Fan nomi" aria-label="Fan nomi"></td>
        <td class="c"><input class="input" data-ec="${i}" type="number" min="1" max="15" value="${x.credits}" style="width:80px" aria-label="Kredit"></td>
        <td><div class="row"><select class="select" data-el="${i}" style="max-width:220px" aria-label="Taxminiy baho">${letters.map(([v, t]) => `<option value="${esc(v)}" ${x.letter === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <button class="btn btn-ghost btn-icon btn-sm" data-rm="${i}" aria-label="O'chirish">${icon('x')}</button></div></td></tr>`));
      $('#wi', view).innerHTML = rows.join('') || `<tr><td colspan="3">${empty("Joriy semestrda fan yo'q")}</td></tr>`;
      $$('[data-i]', view).forEach((s) => s.addEventListener('change', () => { cur.subjects[+s.dataset.i].guess = s.value; calc(); }));
      $$('[data-en]', view).forEach((s) => s.addEventListener('input', () => { extra[+s.dataset.en].name = s.value; }));
      $$('[data-ec]', view).forEach((s) => s.addEventListener('input', () => { extra[+s.dataset.ec].credits = Math.max(0, Math.min(15, +s.value || 0)); calc(); }));
      $$('[data-el]', view).forEach((s) => s.addEventListener('change', () => { extra[+s.dataset.el].letter = s.value; calc(); }));
      $$('[data-rm]', view).forEach((b) => b.addEventListener('click', () => { extra.splice(+b.dataset.rm, 1); draw(); }));
      calc();
    };
    const calc = () => {
      let sp = 0, sc = 0, ap = 0, ac = 0;
      (cur ? cur.subjects : []).forEach((x) => {
        if (x.quality != null) { sp += x.quality; sc += x.credits; }
        else if (x.guess) { sp += pts(x.guess) * x.credits; sc += x.credits; ap += pts(x.guess) * x.credits; ac += x.credits; }
      });
      extra.forEach((x) => { if (x.credits > 0) { const v = pts(x.letter) * x.credits; sp += v; sc += x.credits; ap += v; ac += x.credits; } });
      const semG = sc ? sp / sc : null, cum = G + ac ? (P + ap) / (G + ac) : null, delta = cum != null && c.gpa != null ? cum - c.gpa : null;
      $('#r-sem', view).textContent = gpa(semG); $('#r-semc', view).textContent = `${sc} kredit`;
      $('#r-cum', view).textContent = gpa(cum); $('#r-cumc', view).textContent = `${G + ac} kredit`;
      $('#r-d', view).textContent = delta == null ? '—' : (delta >= 0 ? '+' : '−') + Math.abs(delta).toFixed(2);
    };
    $('#add', view).addEventListener('click', () => { extra.push({ name: '', credits: 4, letter: S.scale[0].letter }); draw(); });
    const tq = $('#tq', view);
    const run = async () => { $('#tq-res', view).innerHTML = targetBox(await API.get(`/student/target?scope=${tq.scope.value}&target=${encodeURIComponent(tq.target.value)}`)); };
    tq.addEventListener('submit', (e) => { e.preventDefault(); run().catch((err) => toast(err.message, true)); });
    draw();
    run().catch(() => {});
  }

  async function sAppeals(view) {
    document.title = "E'tirozlar — GPA-Kalkulyator";
    const list = await API.get('/student/appeals');
    view.innerHTML = `<div class="page-h"><div><h1>E'tirozlarim</h1><p>Bahoga e'tirozni «Baholarim» sahifasidagi fan qatoridan yuborasiz.</p></div><a class="btn btn-ghost" href="#/grades">${icon('book')}Baholarim</a></div>
      <section class="card">${list.length ? `<div class="stack" style="gap:14px">${list.map((a) => `<div class="appeal">
        <div class="row"><b>${esc(a.subject)}</b><span class="sub2">${esc(a.code)} · ${esc(a.teacher || '')}</span><span class="spacer"></span>${status(a.status)}</div>
        <div class="quote"><span class="muted">Sababingiz:</span> ${esc(a.reason)}</div>
        <div class="row small"><span>Ball: <b>${score(a.old_score)}</b>${a.status === 'accepted' ? ` → <b style="color:var(--good)">${score(a.new_score)}</b>` : ''}</span><span class="muted">· ${fmtDT(a.created_at)}</span></div>
        ${a.reply ? `<div class="note ${a.status === 'accepted' ? 'info' : ''}"><b>O'qituvchi javobi:</b> ${esc(a.reply)}</div>` : ''}</div>`).join('')}</div>` : empty("Hali e'tiroz bildirmagansiz", 'flag')}</section>`;
  }

  /* ======================= O'qituvchi ======================= */
  function subjCard(s) {
    const pct = s.students ? Math.round(s.graded / s.students * 100) : 0;
    return `<a class="subj" href="#/subject/${s.id}">
      <div class="row"><span class="badge b-indigo">${esc(s.code)}</span><span class="badge b-gray">${esc(s.group_name)}</span>${s.locked ? '<span class="badge b-gray">Yopilgan</span>' : ''}<span class="spacer"></span>${s.appeals ? `<span class="badge b-amber">${s.appeals} e'tiroz</span>` : ''}</div>
      <h3>${esc(s.name)}</h3>
      <div class="meta"><span>${s.credits} kredit · ${esc(s.semester.split(' · ')[0])}</span><span>${s.graded}/${s.students} baholangan</span></div>
      <span class="bar"><i style="width:${pct}%;${pct === 100 ? 'background:#16a34a' : ''}"></i></span>
      <div class="meta"><span>O'rtacha ball: <b style="color:var(--ink)">${s.avg_score == null ? '—' : s.avg_score}</b></span><span>Yiqilgan: <b style="color:${s.failed ? 'var(--bad)' : 'var(--ink)'}">${s.failed}</b></span></div></a>`;
  }

  async function tSubjects(view) {
    document.title = 'Fanlarim — GPA-Kalkulyator';
    const d = await API.get('/teacher/subjects');
    setApCount(d.pending_appeals);
    const cur = d.subjects.filter((s) => s.semester_id === d.current_semester), old = d.subjects.filter((s) => s.semester_id !== d.current_semester);
    const todo = cur.filter((s) => s.graded < s.students).length;
    view.innerHTML = `<div class="page-h"><div><h1>Fanlarim</h1><p>${cur.length ? esc(cur[0].semester) : 'Joriy semestr'} · ${cur.length} ta fan${todo ? ` · ${todo} tasida baholar to'liq emas` : ''}</p></div>
        ${d.pending_appeals ? `<a class="btn btn-amber" href="#/appeals">${icon('flag')}${d.pending_appeals} ta e'tiroz kutmoqda</a>` : ''}</div>
      ${cur.length ? `<div class="subj-grid">${cur.map(subjCard).join('')}</div>` : `<div class="card">${empty("Joriy semestrda sizga fan biriktirilmagan. O'quv bo'limiga murojaat qiling.", 'book')}</div>`}
      ${old.length ? `<h2 style="margin-top:8px">Oldingi semestrlar</h2><div class="subj-grid">${old.map(subjCard).join('')}</div>` : ''}`;
  }

  async function tSubject(view, id) {
    const d = await API.get('/teacher/subjects/' + id), s = d.subject, sc = d.scale;
    document.title = s.name + ' — GPA-Kalkulyator';
    const locked = !!s.locked;
    view.innerHTML = `
      <div class="page-h"><div><a href="#/" class="small">← Fanlarim</a><h1 style="margin-top:6px">${esc(s.name)}</h1><p>${esc(s.code)} · ${s.credits} kredit · ${esc(s.group_name)} · ${esc(s.semester)}</p></div>
        <div class="row"><span class="sub2 hidden" id="dirty">Saqlanmagan o'zgarishlar bor</span>
          <button class="btn btn-ghost" id="reset" disabled>Bekor qilish</button><button class="btn btn-primary" id="save" disabled>${icon('save')}Baholarni saqlash</button></div></div>
      <div class="kpis">
        <div class="kpi"><span>Talabalar</span><b>${s.students}</b></div>
        <div class="kpi"><span>Baholandi</span><b style="color:var(--brand)">${s.graded}</b></div>
        <div class="kpi"><span>O'rtacha ball</span><b>${s.avg_score == null ? '—' : s.avg_score}</b></div>
        <div class="kpi"><span>Yiqilgan (F)</span><b style="color:${s.failed ? 'var(--bad)' : 'inherit'}">${s.failed}</b></div></div>
      ${locked ? '<div class="note">Semestr yopilgan — baholarni o\'zgartirib bo\'lmaydi.</div>' : ''}
      <section class="card"><div class="tbl-wrap"><table class="tbl" style="min-width:640px">
        <thead><tr><th>#</th><th>Talaba</th><th style="width:150px">Ball (0–100)</th><th class="c">Baho</th><th class="r">Umumiy GPA</th></tr></thead>
        <tbody>${d.students.map((x, i) => `<tr data-row="${x.enrollment_id}" class="${x.letter && x.points === 0 ? 'warn' : ''}">
          <td class="muted">${i + 1}</td><td><b style="font-weight:600">${esc(x.full_name)}</b>${x.appeal_status === 'pending' ? ' <a href="#/appeals" class="badge b-amber">E\'tiroz</a>' : ''}<div class="sub2">${esc(x.login)}</div></td>
          <td><input class="score-in" inputmode="decimal" data-e="${x.enrollment_id}" data-orig="${x.score == null ? '' : x.score}" value="${x.score == null ? '' : x.score}" placeholder="—" aria-label="${esc(x.full_name)} balli" ${locked || x.appeal_status === 'pending' ? 'disabled' : ''}></td>
          <td class="c" data-g>${grade(x.letter)}</td><td class="r">${gpa(x.gpa)}</td></tr>`).join('')}</tbody></table></div>
        ${d.students.length ? '' : empty("Bu fanga talaba yozilmagan")}
        <div class="sumbar"><span>Enter — keyingi talabaga o'tish. Bo'sh qoldirilsa — baho qo'yilmagan.</span><span class="sub2">Shkala: ${sc.map((g) => `${esc(g.letter)} ${g.min_score}+`).join(' · ')}</span></div></section>`;
    const inputs = $$('.score-in', view), save = $('#save', view), reset = $('#reset', view), dirty = $('#dirty', view);
    const parse = (v) => { v = v.trim().replace(',', '.'); if (v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 100 ? n : NaN; };
    const changed = () => inputs.filter((i) => i.value.trim() !== i.dataset.orig);
    const update = (inp) => {
      const v = parse(inp.value), cell = $('[data-g]', inp.closest('tr'));
      inp.classList.toggle('bad', Number.isNaN(v));
      inp.classList.toggle('changed', inp.value.trim() !== inp.dataset.orig && !Number.isNaN(v));
      cell.innerHTML = Number.isNaN(v) ? '<span class="badge b-red">0–100</span>' : v == null ? grade(null) : grade(gradeOf(sc, v).letter);
      const n = changed().length;
      save.disabled = reset.disabled = !n; dirty.classList.toggle('hidden', !n);
      if (n) dirty.textContent = `${n} ta o'zgarish saqlanmagan`;
    };
    inputs.forEach((inp, i) => {
      inp.addEventListener('input', () => update(inp));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const nx = inputs.slice(i + 1).find((x) => !x.disabled); if (nx) nx.focus(); else save.focus(); } });
    });
    reset.addEventListener('click', () => { inputs.forEach((i) => { i.value = i.dataset.orig; update(i); }); });
    save.addEventListener('click', async () => {
      const ch = changed();
      if (ch.some((i) => Number.isNaN(parse(i.value)))) return toast("Ball 0 dan 100 gacha bo'lishi kerak", true);
      save.disabled = true;
      try {
        const r = await API.put(`/teacher/subjects/${id}/grades`, { grades: ch.map((i) => ({ enrollment_id: +i.dataset.e, score: parse(i.value) })) });
        toast(`${r.changed} ta baho saqlandi — talabalarga xabar yuborildi`);
        route();
      } catch (e) { toast(e.message, true); save.disabled = false; }
    });
  }

  async function tAppeals(view) {
    document.title = "E'tirozlar — GPA-Kalkulyator";
    const list = await API.get('/teacher/appeals');
    const pend = list.filter((a) => a.status === 'pending'), done = list.filter((a) => a.status !== 'pending');
    setApCount(pend.length);
    view.innerHTML = `<div class="page-h"><div><h1>Bahoga e'tirozlar</h1><p>Qabul qilsangiz — yangi ball qo'yiladi. Rad etsangiz — sababini yozing, talaba uni ko'radi.</p></div></div>
      <section class="card"><div class="card-h"><h2>Ko'rib chiqilishi kerak</h2><span class="badge ${pend.length ? 'b-amber' : 'b-gray'}">${pend.length} ta</span></div>
        ${pend.length ? `<div class="stack" style="gap:14px">${pend.map((a) => `<form class="appeal" data-a="${a.id}" novalidate>
          <div class="row"><b>${esc(a.student)}</b><span class="sub2">${esc(a.group_name)} · ${esc(a.subject)} (${esc(a.code)})</span><span class="spacer"></span><span class="small">Hozirgi ball: <b>${score(a.current_score)}</b> ${grade(a.letter)}</span></div>
          <div class="quote"><span class="muted">Talaba sababi:</span> “${esc(a.reason)}”</div>
          <div class="row" style="align-items:flex-end">
            <div class="field" style="width:130px"><label for="ns${a.id}">Yangi ball</label><input class="input" id="ns${a.id}" name="new_score" inputmode="decimal" value="${score(a.current_score)}"></div>
            <div class="field" style="flex:1 1 260px"><label for="rp${a.id}">Javob (rad etsangiz majburiy)</label><input class="input" id="rp${a.id}" name="reply" maxlength="600" placeholder="Masalan: laboratoriya ishi muddatidan keyin topshirilgan"></div></div>
          <div class="row"><button class="btn btn-primary" data-act="accept" type="button">${icon('check')}Qabul qilish va ballni o'zgartirish</button>
            <button class="btn btn-danger" data-act="reject" type="button">${icon('x')}Sabab bilan rad etish</button></div></form>`).join('')}</div>` : empty("Ochiq e'tiroz yo'q", 'check')}</section>
      ${done.length ? `<section class="card"><div class="card-h"><h2>Ko'rib chiqilganlar</h2></div><div class="tbl-wrap"><table class="tbl" style="min-width:640px">
        <thead><tr><th>Talaba</th><th>Fan</th><th class="c">Ball</th><th>Holat</th><th>Javob</th></tr></thead>
        <tbody>${done.map((a) => `<tr><td>${esc(a.student)}<div class="sub2">${esc(a.group_name)}</div></td><td>${esc(a.subject)}</td>
          <td class="c">${score(a.old_score)}${a.status === 'accepted' ? ' → <b>' + score(a.new_score) + '</b>' : ''}</td><td>${status(a.status)}</td><td class="small">${esc(a.reply || '—')}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`;
    $$('form[data-a]', view).forEach((f) => $$('[data-act]', f).forEach((b) => b.addEventListener('click', async () => {
      const act = b.dataset.act;
      if (act === 'reject' && f.reply.value.trim().length < 5) { f.reply.classList.add('bad'); f.reply.focus(); return toast('Rad etish sababini yozing', true); }
      $$('button', f).forEach((x) => { x.disabled = true; });
      try {
        await API.post('/teacher/appeals/' + f.dataset.a, { action: act, new_score: f.new_score.value.replace(',', '.'), reply: f.reply.value });
        toast(act === 'accept' ? "E'tiroz qabul qilindi, ball yangilandi" : "E'tiroz rad etildi");
        route();
      } catch (e) { toast(e.message, true); $$('button', f).forEach((x) => { x.disabled = false; }); }
    })));
  }

  /* ======================= Admin ======================= */
  async function aDash(view) {
    document.title = 'Umumiy holat — GPA-Kalkulyator';
    const d = await API.get('/admin/stats'), dist = d.distribution, maxD = Math.max(1, ...Object.values(dist));
    const DL = [['excellent', "3.50 – 4.00 · a'lo", 'var(--brand)'], ['good', '3.00 – 3.49 · yaxshi', 'var(--brand)'], ['fair', '2.00 – 2.99 · qoniqarli', '#6366f1'], ['risk', '2.00 dan past · xavf ostida', 'var(--amber)']];
    view.innerHTML = `
      <div class="page-h"><div><h1>Umumiy holat</h1><p>${esc(d.semester ? d.semester.name : '')} · ${d.groups_count} guruh · ${d.teachers} o'qituvchi</p></div>
        <a class="btn btn-primary" href="#/subjects">${icon('plus')}Fan qo'shish</a></div>
      <div class="kpis">
        <div class="kpi accent"><span>O'rtacha GPA</span><b>${gpa(d.avg_gpa)}</b><small>Barcha talabalar bo'yicha</small></div>
        <div class="kpi"><span>Talabalar</span><b>${d.students}</b><small>${d.groups_count} ta guruh</small></div>
        <div class="kpi"><span>Baholash jarayoni</span><b>${d.graded_pct}%</b><small>Joriy semestr, ${d.subjects} fan</small></div>
        <div class="kpi"><span>Ochiq e'tirozlar</span><b style="color:${d.open_appeals ? '#b45309' : 'inherit'}">${d.open_appeals}</b><small>O'qituvchi javobini kutyapti</small></div></div>
      <div class="grid2">
        <section class="card"><div class="card-h"><h2>GPA taqsimoti</h2></div><div class="bars">${DL.map(([k, t, col]) => `<div><div class="lbl"><span>${t}</span><b style="${k === 'risk' && dist[k] ? 'color:var(--bad)' : ''}">${dist[k]}</b></div>
          <span class="bar"><i style="width:${dist[k] / maxD * 100}%;background:${col}"></i></span></div>`).join('')}</div></section>
        <section class="card"><div class="card-h"><h2>Baho shkalasi</h2><a href="#/scale" class="small" style="font-weight:600">Tahrirlash →</a></div>
          <div class="scale-grid">${S.scale.map((g) => `<div class="${g.points === 0 ? 'f' : ''}"><b>${esc(g.letter)}</b><span>${g.min_score}+ · ${g.points.toFixed(2)}</span></div>`).join('')}</div></section></div>
      <div class="grid-main">
        <section class="card"><div class="card-h"><h2>Guruhlar reytingi</h2><a href="#/students" class="small" style="font-weight:600">Talabalar →</a></div>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Guruh</th><th>Yo'nalish</th><th class="r">Talabalar</th><th class="r">O'rtacha GPA</th></tr></thead>
          <tbody>${d.groups.map((g) => `<tr><td style="font-weight:600">${esc(g.name)}</td><td class="muted">${esc(g.faculty)}</td><td class="r">${g.students}</td><td class="r" style="font-weight:700">${gpa(g.avg_gpa)}</td></tr>`).join('')}</tbody></table></div>
          <div class="grid2" style="margin-top:20px;gap:20px">
            <div><h2 style="font-size:16px;margin-bottom:10px">Eng yuqori GPA</h2>${d.top.length ? `<div class="log">${d.top.map((s, i) => `<div><b>${i + 1}.</b><span>${esc(s.full_name)} <span class="sub2">${esc(s.group_name)}</span></span><span class="spacer"></span><b>${gpa(s.gpa)}</b></div>`).join('')}</div>` : empty("Ma'lumot yo'q")}</div>
            <div><h2 style="font-size:16px;margin-bottom:10px">Xavf ostida (GPA &lt; 2.00)</h2>${d.risk.length ? `<div class="log">${d.risk.map((s) => `<div><span class="dot" style="margin-top:6px"></span><span>${esc(s.full_name)} <span class="sub2">${esc(s.group_name)}</span></span><span class="spacer"></span><b style="color:var(--bad)">${gpa(s.gpa)}</b></div>`).join('')}</div>` : '<p class="muted small">Yo\'q — barcha talabalar 2.00 dan yuqori.</p>'}</div></div></section>
        <section class="card"><div class="card-h"><h2>So'nggi amallar</h2><a href="#/audit" class="small">Jurnal</a></div>
          ${d.log.length ? `<div class="log">${d.log.map((l) => `<div><span class="dot" style="background:var(--brand2)"></span><span>${esc(l.full_name || 'Tizim')}: ${esc(l.details || l.action)}<br><time>${fmtDT(l.created_at)}</time></span></div>`).join('')}</div>` : empty("Amallar yo'q", 'list')}</section></div>`;
  }

  async function aUsers(view, roleName) {
    const isS = roleName === 'student';
    document.title = (isS ? 'Talabalar' : "O'qituvchilar") + ' — GPA-Kalkulyator';
    const [users, groups] = await Promise.all([API.get('/admin/users?role=' + roleName), isS ? API.get('/admin/groups') : Promise.resolve([])]);
    const gOpts = groups.map((g) => [g.id, g.name]);
    let gf = sessionStorage.getItem('gf') || '', q = '';
    view.innerHTML = `<div class="page-h"><div><h1>${isS ? 'Talabalar' : "O'qituvchilar"}</h1><p>${users.length} ta hisob. Bloklangan foydalanuvchi tizimga kira olmaydi, ma'lumotlari saqlanadi.</p></div>
        <button class="btn btn-primary" id="add">${icon('plus')}${isS ? "Talaba qo'shish" : "O'qituvchi qo'shish"}</button></div>
      <section class="card"><div class="row" style="margin-bottom:12px">
        <input class="input" id="q" placeholder="Ism yoki login bo'yicha qidirish" style="max-width:320px" aria-label="Qidirish">
        ${isS ? `<select class="select" id="gf" style="max-width:220px" aria-label="Guruh"><option value="">Barcha guruhlar</option>${gOpts.map(([v, t]) => `<option value="${v}" ${String(v) === gf ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
      </div><div class="tbl-wrap"><table class="tbl" style="min-width:680px"><thead><tr><th>F.I.Sh.</th><th>Login</th><th>${isS ? 'Guruh' : 'Kafedra'}</th>${isS ? '<th class="r">GPA</th>' : '<th class="r">Fanlar</th>'}<th>Holat</th><th class="r">Amallar</th></tr></thead><tbody id="tb"></tbody></table></div></section>`;
    const draw = () => {
      const ql = q.toLowerCase();
      const rows = users.filter((u) => (!gf || String(u.group_id) === gf) && (!ql || u.full_name.toLowerCase().includes(ql) || u.login.toLowerCase().includes(ql)));
      $('#tb', view).innerHTML = rows.map((u) => `<tr><td style="font-weight:600">${esc(u.full_name)}</td><td class="muted">${esc(u.login)}</td><td>${esc(isS ? u.group_name || '—' : u.department || '—')}</td>
        <td class="r" style="font-weight:700;${isS && u.gpa != null && u.gpa < 2 ? 'color:var(--bad)' : ''}">${isS ? gpa(u.gpa) : u.subjects}</td>
        <td>${u.active ? '<span class="badge b-green">Faol</span>' : '<span class="badge b-red">Bloklangan</span>'}</td>
        <td class="r"><div class="row" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" data-ed="${u.id}">${icon('edit')}Tahrirlash</button><button class="btn btn-ghost btn-sm" data-pw="${u.id}" aria-label="Parolni tiklash">${icon('key')}</button></div></td></tr>`).join('')
        || `<tr><td colspan="6">${empty('Hech kim topilmadi', 'search')}</td></tr>`;
      $$('[data-ed]', view).forEach((b) => b.addEventListener('click', () => edit(users.find((u) => u.id === +b.dataset.ed))));
      $$('[data-pw]', view).forEach((b) => b.addEventListener('click', async () => {
        const u = users.find((x) => x.id === +b.dataset.pw);
        const ok = await modal({ title: 'Parolni tiklash', sub: `${esc(u.full_name)} uchun yangi parol. Eski sessiyalari yopiladi.`, body: field('Yangi parol', 'password', '', 'text', 'minlength="6"'), ok: 'Saqlash', onOk: (d) => API.post(`/admin/users/${u.id}/password`, d) });
        if (ok) toast('Parol yangilandi');
      }));
    };
    const edit = async (u) => {
      const ok = await modal({
        title: u ? 'Hisobni tahrirlash' : (isS ? 'Yangi talaba' : "Yangi o'qituvchi"), sub: u ? esc(u.login) : (isS ? "Talaba guruhining joriy va keyingi fanlariga avtomatik yoziladi." : "Fanlarni «Fanlar va semestrlar» bo'limida biriktirasiz."),
        body: `<div class="form-grid">
          <div class="full">${field('Ism va familiya', 'full_name', u ? u.full_name : '')}</div>
          ${u ? '' : `${field('Login', 'login', '', 'text', 'autocapitalize="off"')}${field('Parol', 'password', '', 'text')}`}
          ${isS ? `<div class="full">${select('Guruh', 'group_id', [['', 'Tanlang']].concat(gOpts), u ? u.group_id : gf)}</div>` : `<div class="full">${field('Kafedra', 'department', u ? u.department : '')}</div>`}
          ${u ? `<label class="row full" style="gap:8px;font-weight:600"><input type="checkbox" name="active" ${u.active ? 'checked' : ''} style="width:18px;height:18px"> Faol (tizimga kira oladi)</label>` : ''}</div>`,
        onOk: (d) => u ? API.put('/admin/users/' + u.id, d) : API.post('/admin/users', Object.assign(d, { role: roleName }))
      });
      if (ok) { toast(u ? 'Saqlandi' : "Hisob yaratildi"); route(); }
    };
    $('#add', view).addEventListener('click', () => edit(null));
    $('#q', view).addEventListener('input', (e) => { q = e.target.value; draw(); });
    if (isS) $('#gf', view).addEventListener('change', (e) => { gf = e.target.value; sessionStorage.setItem('gf', gf); draw(); });
    draw();
  }

  async function aGroups(view) {
    document.title = 'Guruhlar — GPA-Kalkulyator';
    const list = await API.get('/admin/groups');
    view.innerHTML = `<div class="page-h"><div><h1>Guruhlar</h1><p>Talaba ro'yxatdan o'tishda shu guruhlardan birini tanlaydi.</p></div><button class="btn btn-primary" id="add">${icon('plus')}Guruh qo'shish</button></div>
      <section class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Guruh</th><th>Yo'nalish</th><th class="c">Kurs</th><th class="r">Talabalar</th><th class="r">Fanlar</th><th class="r">Amallar</th></tr></thead>
      <tbody>${list.map((g) => `<tr><td style="font-weight:600">${esc(g.name)}</td><td>${esc(g.faculty)}</td><td class="c">${g.year}</td><td class="r">${g.students}</td><td class="r">${g.subjects}</td>
        <td class="r"><div class="row" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" data-ed="${g.id}">${icon('edit')}Tahrirlash</button>${!g.students && !g.subjects ? `<button class="btn btn-danger btn-sm" data-del="${g.id}" aria-label="O'chirish">${icon('trash')}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>
      ${list.length ? '' : empty("Guruh yo'q")}</section>`;
    const edit = async (g) => {
      const ok = await modal({ title: g ? 'Guruhni tahrirlash' : 'Yangi guruh', body: `${field('Nomi', 'name', g ? g.name : '', 'text', 'placeholder="Masalan: 214-guruh"')}${field("Yo'nalish", 'faculty', g ? g.faculty : '')}${field('Kurs', 'year', g ? g.year : 1, 'number', 'min="1" max="6"')}`,
        onOk: (d) => g ? API.put('/admin/groups/' + g.id, d) : API.post('/admin/groups', d) });
      if (ok) { toast('Saqlandi'); route(); }
    };
    $('#add', view).addEventListener('click', () => edit(null));
    $$('[data-ed]', view).forEach((b) => b.addEventListener('click', () => edit(list.find((g) => g.id === +b.dataset.ed))));
    $$('[data-del]', view).forEach((b) => b.addEventListener('click', async () => {
      if (await confirmBox("Guruhni o'chirasizmi?", '', "O'chirish", 'btn-danger')) { try { await API.del('/admin/groups/' + b.dataset.del); toast("O'chirildi"); route(); } catch (e) { toast(e.message, true); } }
    }));
  }

  async function aSubjects(view) {
    document.title = 'Fanlar va semestrlar — GPA-Kalkulyator';
    const sems = await API.get('/semesters');
    const cur = sems.find((s) => s.is_current) || sems[sems.length - 1];
    let semId = sessionStorage.getItem('semSel') || (cur ? String(cur.id) : '');
    if (!sems.some((s) => String(s.id) === semId)) semId = cur ? String(cur.id) : '';
    const [subs, groups, teachers] = await Promise.all([semId ? API.get('/admin/subjects?semester_id=' + semId) : [], API.get('/admin/groups'), API.get('/admin/users?role=teacher')]);
    const sem = sems.find((s) => String(s.id) === semId);
    const tOpts = [['', '— biriktirilmagan —']].concat(teachers.filter((t) => t.active).map((t) => [t.id, t.full_name]));
    view.innerHTML = `<div class="page-h"><div><h1>Fanlar va semestrlar</h1><p>Fan guruhga qo'shilganda guruhning barcha talabalari unga avtomatik yoziladi.</p></div>
        <div class="row"><button class="btn btn-ghost" id="add-sem">${icon('cal')}Semestr qo'shish</button><button class="btn btn-primary" id="add" ${!sem || sem.locked ? 'disabled' : ''}>${icon('plus')}Fan qo'shish</button></div></div>
      <section class="card"><div class="card-h"><h2>Semestrlar</h2><span class="sub2">Yopilgan semestrda baho va kredit o'zgarmaydi, e'tiroz qabul qilinmaydi</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Semestr</th><th>Holat</th><th class="r">Amallar</th></tr></thead>
        <tbody>${sems.map((s) => `<tr class="click" data-sel="${s.id}" style="${String(s.id) === semId ? 'background:var(--soft)' : ''}"><td style="font-weight:600">${esc(s.name)}${String(s.id) === semId ? ' <span class="sub2">· ko\'rsatilmoqda</span>' : ''}</td>
          <td>${s.is_current ? '<span class="badge b-indigo">Joriy</span> ' : ''}${s.locked ? '<span class="badge b-gray">Yopilgan</span>' : '<span class="badge b-green">Ochiq</span>'}</td>
          <td class="r"><div class="row" style="justify-content:flex-end">${s.is_current ? '' : `<button class="btn btn-ghost btn-sm" data-cur="${s.id}">Joriy qilish</button>`}
            <button class="btn btn-ghost btn-sm" data-lock="${s.id}" data-v="${s.locked ? 0 : 1}">${icon('lock')}${s.locked ? 'Ochish' : 'Yopish'}</button></div></td></tr>`).join('')}</tbody></table></div></section>
      <section class="card"><div class="card-h"><h2>${esc(sem ? sem.name : '')} fanlari</h2><span class="badge b-gray">${subs.length} ta</span></div>
        <div class="tbl-wrap"><table class="tbl" style="min-width:760px"><thead><tr><th>Kod</th><th>Fan</th><th>Guruh</th><th class="c">Kredit</th><th>O'qituvchi</th><th class="c">Baholangan</th><th class="r">Amallar</th></tr></thead>
        <tbody>${subs.map((s) => `<tr><td><span class="badge b-indigo">${esc(s.code)}</span></td><td style="font-weight:600">${esc(s.name)}</td><td>${esc(s.group_name)}</td><td class="c">${s.credits}</td>
          <td>${s.teacher ? esc(s.teacher) : '<span class="badge b-amber">Biriktirilmagan</span>'}</td><td class="c">${s.graded}/${s.students}</td>
          <td class="r"><div class="row" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" data-ed="${s.id}">${icon('edit')}Tahrirlash</button>${s.graded ? '' : `<button class="btn btn-danger btn-sm" data-del="${s.id}" aria-label="O'chirish">${icon('trash')}</button>`}</div></td></tr>`).join('')}</tbody></table></div>
        ${subs.length ? '' : empty("Bu semestrda fan yo'q", 'book')}</section>`;
    $$('[data-sel]', view).forEach((r) => r.addEventListener('click', (e) => { if (e.target.closest('button')) return; sessionStorage.setItem('semSel', r.dataset.sel); route(); }));
    const act = async (fn, msg) => { try { await fn(); toast(msg); route(); } catch (e) { toast(e.message, true); } };
    $$('[data-cur]', view).forEach((b) => b.addEventListener('click', async () => {
      if (await confirmBox('Joriy semestrni almashtirasizmi?', "Talabalar va o'qituvchilar oynasida shu semestr «joriy» bo'lib ko'rinadi.")) act(() => API.put('/admin/semesters/' + b.dataset.cur, { is_current: true }), 'Joriy semestr almashtirildi');
    }));
    $$('[data-lock]', view).forEach((b) => b.addEventListener('click', () => act(() => API.put('/admin/semesters/' + b.dataset.lock, { locked: b.dataset.v === '1' }), b.dataset.v === '1' ? 'Semestr yopildi' : 'Semestr ochildi')));
    $('#add-sem', view).addEventListener('click', async () => {
      const ok = await modal({ title: 'Yangi semestr', sub: "Ro'yxat oxiriga qo'shiladi.", body: field('Nomi', 'name', '', 'text', 'placeholder="Masalan: 5-semestr · 2026 kuz"'), onOk: (d) => API.post('/admin/semesters', d) });
      if (ok) { toast("Semestr qo'shildi"); route(); }
    });
    const edit = async (s) => {
      const ok = await modal({
        title: s ? 'Fanni tahrirlash' : "Yangi fan", sub: s ? `${esc(s.code)} · ${esc(s.group_name)}` : esc(sem.name), wide: !s,
        body: `<div class="form-grid">${s ? '' : field('Kod', 'code', '', 'text', 'placeholder="CS250"')}${field('Kredit', 'credits', s ? s.credits : 5, 'number', 'min="1" max="15"')}
          <div class="full">${field('Nomi', 'name', s ? s.name : '')}</div>
          ${s ? '' : `<div class="full">${select('Guruh', 'group_id', [['', 'Tanlang']].concat(groups.map((g) => [g.id, g.name])), '')}</div>`}
          <div class="full">${select("O'qituvchi", 'teacher_id', tOpts, s ? s.teacher_id || '' : '')}</div></div>`,
        onOk: (d) => s ? API.put('/admin/subjects/' + s.id, d) : API.post('/admin/subjects', Object.assign(d, { semester_id: +semId }))
      });
      if (ok) { toast(s ? 'Saqlandi' : "Fan qo'shildi, talabalar yozildi"); route(); }
    };
    $('#add', view).addEventListener('click', () => edit(null));
    $$('[data-ed]', view).forEach((b) => b.addEventListener('click', () => edit(subs.find((s) => s.id === +b.dataset.ed))));
    $$('[data-del]', view).forEach((b) => b.addEventListener('click', async () => {
      if (await confirmBox("Fanni o'chirasizmi?", "Talabalar fan ro'yxatidan chiqariladi.", "O'chirish", 'btn-danger')) act(() => API.del('/admin/subjects/' + b.dataset.del), "Fan o'chirildi");
    }));
  }

  async function aScale(view) {
    document.title = 'Baho shkalasi — GPA-Kalkulyator';
    const st = await API.get('/admin/settings');
    let rows = S.scale.map((g) => ({ ...g }));
    view.innerHTML = `<div class="page-h"><div><h1>Baho shkalasi</h1><p>Ball → harf → ochko. O'zgartirsangiz, barcha talabalar GPA'si yangi shkala bo'yicha qayta hisoblanadi.</p></div></div>
      <div class="grid-main">
        <section class="card"><div class="card-h"><h2>Shkala</h2><button class="btn btn-ghost btn-sm" id="add">${icon('plus')}Qator qo'shish</button></div>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Harf</th><th>Eng kam ball</th><th>Ochko (0–4)</th><th></th></tr></thead><tbody id="sc"></tbody></table></div>
          <div class="row" style="margin-top:16px"><button class="btn btn-primary" id="save">${icon('save')}Shkalani saqlash</button><button class="btn btn-ghost" id="def">Standart shkala</button></div></section>
        <div class="stack">
          <section class="card"><div class="card-h"><h2>Qoidalar</h2></div><div class="note info">Ball kamaygan sari ochko oshmasligi kerak. Eng past baho 0 balldan boshlanadi. Harflar va eng kam ballar takrorlanmaydi.</div></section>
          <form class="card stack" id="pc" style="gap:14px" novalidate><h2>Dastur kreditlari</h2>${field("Bitiruv uchun jami kredit", 'program_credits', st.program_credits, 'number', 'min="30" max="400"')}
            <span class="sub2">Talabaning «o'zlashtirilgan kredit» chizig'i shu songa nisbatan ko'rsatiladi.</span><button class="btn btn-ghost" type="submit">Saqlash</button></form></div></div>`;
    const DEF = [['A', 90, 4], ['A-', 85, 3.67], ['B+', 80, 3.33], ['B', 75, 3], ['B-', 70, 2.67], ['C+', 65, 2.33], ['C', 60, 2], ['C-', 55, 1.67], ['D', 50, 1], ['F', 0, 0]];
    const draw = () => {
      $('#sc', view).innerHTML = rows.map((g, i) => `<tr><td><input class="input" data-k="letter" data-i="${i}" value="${esc(g.letter)}" maxlength="3" style="width:90px" aria-label="Harf"></td>
        <td><input class="input" data-k="min_score" data-i="${i}" type="number" min="0" max="100" value="${g.min_score}" style="width:110px" aria-label="Eng kam ball"></td>
        <td><input class="input" data-k="points" data-i="${i}" type="number" min="0" max="4" step="0.01" value="${g.points}" style="width:110px" aria-label="Ochko"></td>
        <td class="r"><button class="btn btn-ghost btn-icon btn-sm" data-rm="${i}" aria-label="O'chirish">${icon('x')}</button></td></tr>`).join('');
      $$('[data-k]', view).forEach((inp) => inp.addEventListener('input', () => { const k = inp.dataset.k; rows[+inp.dataset.i][k] = k === 'letter' ? inp.value : Number(inp.value); }));
      $$('[data-rm]', view).forEach((b) => b.addEventListener('click', () => { rows.splice(+b.dataset.rm, 1); draw(); }));
    };
    $('#add', view).addEventListener('click', () => { rows.push({ letter: '', min_score: 0, points: 0 }); draw(); });
    $('#def', view).addEventListener('click', () => { rows = DEF.map(([letter, min_score, points]) => ({ letter, min_score, points })); draw(); });
    $('#save', view).addEventListener('click', async () => {
      try { const r = await API.put('/admin/scale', { items: rows }); S.scale = r.scale; toast('Shkala saqlandi — GPA qayta hisoblandi'); route(); } catch (e) { toast(e.message, true); }
    });
    $('#pc', view).addEventListener('submit', async (e) => { e.preventDefault(); try { await API.put('/admin/settings', { program_credits: e.target.program_credits.value }); toast('Saqlandi'); } catch (err) { toast(err.message, true); } });
    draw();
  }

  async function aAudit(view) {
    document.title = 'Amallar jurnali — GPA-Kalkulyator';
    const list = await API.get('/admin/audit');
    view.innerHTML = `<div class="page-h"><div><h1>Amallar jurnali</h1><p>Kim, qachon, nima qildi — so'nggi 300 ta amal.</p></div></div>
      <section class="card"><div class="tbl-wrap"><table class="tbl" style="min-width:640px"><thead><tr><th>Vaqt</th><th>Foydalanuvchi</th><th>Amal</th><th>Tafsilot</th></tr></thead>
      <tbody>${list.map((l) => `<tr><td class="small muted" style="white-space:nowrap">${fmtDT(l.created_at)}</td><td>${esc(l.full_name || 'Tizim')} ${l.role ? role(l.role) : ''}</td><td><code class="small">${esc(l.action)}</code></td><td class="small">${esc(l.details)}</td></tr>`).join('')}</tbody></table></div>
      ${list.length ? '' : empty("Amallar yo'q", 'list')}</section>`;
  }

  /* ======================= Umumiy: bildirishnomalar va profil ======================= */
  async function vNotifs(view) {
    document.title = 'Bildirishnomalar — GPA-Kalkulyator';
    const list = await API.get('/notifications');
    view.innerHTML = `<div class="page-h"><div><h1>Bildirishnomalar</h1><p>Baho qo'yilganda, e'tiroz javobida va boshqa o'zgarishlarda xabar keladi.</p></div></div>
      <section class="card">${list.length ? `<div class="feed">${list.map((n) => `<div style="${n.read ? '' : 'font-weight:600'}"><span class="dot ${esc(n.kind)}"></span><span>${esc(n.text)}<br><span class="sub2" style="font-weight:400">${fmtDT(n.created_at)}</span></span></div>`).join('')}</div>` : empty("Xabar yo'q", 'bell')}</section>`;
    if (list.some((n) => !n.read)) { await API.post('/notifications/read'); }
  }

  async function vProfile(view) {
    document.title = 'Profil — GPA-Kalkulyator';
    const u = await API.get('/profile');
    view.innerHTML = `<div class="page-h"><div><h1>Profil</h1><p>${role(u.role)} · login: <b>${esc(u.login)}</b>${u.group_name ? ` · ${esc(u.group_name)} (${esc(u.faculty)}, ${u.year}-kurs)` : ''}${u.department ? ' · ' + esc(u.department) : ''}</p></div>
        ${u.role === 'student' ? '' : `<button class="btn btn-ghost" id="out2">${icon('logout')}Chiqish</button>`}</div>
      <div class="grid2">
        <form class="card stack" id="pf" style="gap:14px" novalidate><h2>Shaxsiy ma'lumot</h2>${field('Ism va familiya', 'full_name', u.full_name)}
          ${u.role === 'student' ? '<span class="sub2">Guruhni o\'zgartirish uchun o\'quv bo\'limiga murojaat qiling.</span>' : ''}<button class="btn btn-primary" type="submit">Saqlash</button></form>
        <form class="card stack" id="pw" style="gap:14px" novalidate><h2>Parolni o'zgartirish</h2>${field('Joriy parol', 'old', '', 'password', 'autocomplete="current-password"')}${field('Yangi parol', 'new', '', 'password', 'autocomplete="new-password" minlength="6"')}
          <button class="btn btn-ghost" type="submit">${icon('key')}Parolni yangilash</button></form></div>`;
    $('#pf', view).addEventListener('submit', async (e) => {
      e.preventDefault();
      try { const r = await API.put('/profile', { full_name: e.target.full_name.value }); S.user = r.user; root.dataset.role = ''; toast('Saqlandi'); route(); } catch (err) { toast(err.message, true); }
    });
    $('#pw', view).addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await API.post('/profile/password', { old: e.target.old.value, new: e.target.new.value }); e.target.reset(); toast('Parol yangilandi'); } catch (err) { toast(err.message, true); }
    });
    const o = $('#out2', view); if (o) o.addEventListener('click', logout);
  }

  /* ======================= Ishga tushirish ======================= */
  window.addEventListener('hashchange', () => { if (S.user) route(); });
  (async () => {
    try { S.user = (await API.get('/auth/me')).user; } catch (e) { S.user = null; }
    if (!S.user) return vAuth();
    try { await loadScale(); } catch (e) { /* route xatoni ko'rsatadi */ }
    route();
  })();
})();
