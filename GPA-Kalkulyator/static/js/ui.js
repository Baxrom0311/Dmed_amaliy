/* GPA-Kalkulyator — umumiy UI yordamchilari: belgilar, sana, modal, xabarlar, baho belgilari */
(function () {
  const P = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M9 10h6M9 14h6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    steth: '<path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M10 13v2a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="11" r="2"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>',
    call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    pin: '<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    tv: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M10 8.5v5l4-2.5z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/><path d="M3.5 12h4l2-3 3 6 2-3h6"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    home: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    inbox: '<path d="M3 13h5l1.5 3h5l1.5-3h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
    building: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20"/><path d="M8 7h4M8 11h4M8 15h4M10 3v0"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    mic: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/>',
    play: '<path d="M7 4v16l13-8z"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    pulse: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>',
    save: '<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8M7 21v-7h10v7"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.9-3.9L3 9M4 13a8 8 0 0 0 14.9 3.9L21 15"/><path d="M3 4v5h5M21 20v-5h-5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8 7h8M8 11h2M12 11h2M16 11v6M8 15h2M12 15h2"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'
  };
  const icon = (n, cls) => `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const WD = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
  const WD_SHORT = ['Yak', 'Du', 'Se', 'Chor', 'Pay', 'Ju', 'Sha'];
  const WEEK = [1, 2, 3, 4, 5, 6, 7].map((i) => ({ n: i, name: WD[i % 7] }));
  const parseD = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fmtDate = (s, withWd) => { if (!s) return ''; const d = parseD(s); return `${d.getDate()}-${MONTHS[d.getMonth()]}${withWd ? ', ' + WD[d.getDay()] : ''}`; };
  const fmtFull = (s) => { if (!s) return ''; const d = parseD(s); return `${d.getDate()}-${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
  const fmtDT = (s) => s ? `${fmtDate(s)}, ${String(s).slice(11, 16)}` : '';
  const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  const age = (b) => { if (!b) return ''; const d = parseD(b), t = new Date(); let a = t.getFullYear() - d.getFullYear(); if (t < new Date(t.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };

  const STATUS = { pending: ["Ko'rib chiqilmoqda", 'b-amber'], accepted: ['Qabul qilindi', 'b-green'], rejected: ['Rad etildi', 'b-red'] };
  const status = (s) => { const x = STATUS[s] || [s, 'b-gray']; return `<span class="badge ${x[1]}">${x[0]}</span>`; };
  const ROLE = { student: ['Talaba', 'b-indigo'], teacher: ["O'qituvchi", 'b-blue'], admin: ['Admin', 'b-amber'] };
  const role = (r) => { const x = ROLE[r] || [r, 'b-gray']; return `<span class="badge ${x[1]}">${x[0]}</span>`; };
  /* Baho harfi rangi: A — yashil, B — indigo, C — sariq, D — to'q sariq, F — qizil */
  const letterCls = (l) => !l ? 'g-none' : ({ A: 'g-a', B: 'g-b', C: 'g-c', D: 'g-d', F: 'g-f' }[l[0]] || 'g-b');
  const grade = (l) => l ? `<span class="grade ${letterCls(l)}">${esc(l)}</span>` : '<span class="badge b-gray">Kutilmoqda</span>';
  const gpa = (v) => v == null ? '—' : Number(v).toFixed(2);
  const score = (v) => v == null ? '—' : String(+v);
  /* Shkala bo'yicha ballga mos baho: scale — kattadan kichikka */
  const gradeOf = (scale, s) => { for (const g of scale) if (s >= g.min_score - 1e-9) return g; return scale[scale.length - 1]; };
  /* GPA halqasi (conic-gradient) */
  const ring = (v, size = 170, sub = '/ 4.00') => {
    const pct = v == null ? 0 : Math.max(0, Math.min(100, v / 4 * 100));
    return `<div class="ring" style="--p:${pct}%;--s:${size}px" role="img" aria-label="GPA ${gpa(v)}"><div><b>${gpa(v)}</b><span>${sub}</span></div></div>`;
  };

  function toast(msg, bad) {
    let box = $('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : '');
    t.innerHTML = icon(bad ? 'alert' : 'check') + `<span>${esc(msg)}</span>`;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3800);
  }

  /* Modal: body — HTML; onOk(form) — Promise qaytarsa, xato bo'lsa modal ochiq qoladi */
  function modal({ title, sub, body, ok = 'Saqlash', okClass = 'btn-primary', cancel = 'Bekor', wide, onOk, noFoot }) {
    return new Promise((resolve) => {
      const bg = document.createElement('div');
      bg.className = 'modal-bg';
      bg.innerHTML = `<form class="modal ${wide ? 'wide' : ''}" novalidate>
        <h3>${esc(title)}</h3>${sub ? `<p class="sub">${sub}</p>` : '<div style="height:16px"></div>'}
        <div class="form-msg bad hidden"></div>
        <div class="m-body">${body || ''}</div>
        ${noFoot ? '' : `<div class="foot"><button type="button" class="btn btn-ghost" data-x>${esc(cancel)}</button>
        ${ok ? `<button class="btn ${okClass}" type="submit">${esc(ok)}</button>` : ''}</div>`}
      </form>`;
      document.body.appendChild(bg);
      const form = $('form', bg), msg = $('.form-msg', bg);
      const close = (v) => { bg.remove(); resolve(v); };
      bg.addEventListener('mousedown', (e) => { if (e.target === bg) close(null); });
      $$('[data-x]', bg).forEach((b) => b.addEventListener('click', () => close(null)));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        $$('input[type=checkbox]', form).forEach((c) => { data[c.name] = c.checked; });
        if (!onOk) return close(data);
        const btn = $('button[type=submit]', form); btn.disabled = true;
        try { const r = await onOk(data, form); close(r === undefined ? data : r); }
        catch (err) { msg.textContent = err.message || 'Xatolik'; msg.classList.remove('hidden'); btn.disabled = false; }
      });
      const f = $('input,textarea,select', form); if (f) setTimeout(() => f.focus(), 30);
    });
  }
  const confirmBox = (title, sub, ok = 'Ha', okClass = 'btn-primary') => modal({ title, sub, ok, okClass }).then((r) => !!r);

  const field = (label, name, value, type = 'text', extra = '') =>
    `<div class="field"><label>${esc(label)}</label>${type === 'textarea'
      ? `<textarea class="textarea" name="${name}" ${extra}>${esc(value)}</textarea>`
      : `<input class="input" type="${type}" name="${name}" value="${esc(value)}" ${extra}></div>`}${type === 'textarea' ? '</div>' : ''}`;
  const select = (label, name, opts, value, extra = '') =>
    `<div class="field"><label>${esc(label)}</label><select class="select" name="${name}" ${extra}>${opts.map((o) => {
      const [v, t] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`;
    }).join('')}</select></div>`;

  window.UI = { icon, esc, $, $$, fmtDate, fmtFull, fmtDT, iso, parseD, initials, status, role, grade, letterCls, gpa, score, gradeOf, ring, toast, modal, confirmBox, field, select, MONTHS, STATUS };
})();
