/* UI prototipi uchun soxta server: haqiqiy API bilan bir xil manzillar, ma'lumot xotirada. */
(function () {
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const T = new Date(); const TODAY = iso(T);
  const dayAdd = (n) => { const d = new Date(T); d.setDate(d.getDate() + n); return iso(d); };
  const now = () => `${TODAY} ${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const toT = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

  const hospitals = [
    { id: 1, name: 'Shifo Markaziy Klinikasi', address: "Toshkent sh., Chilonzor tumani, Bunyodkor ko'chasi 12", hours: '08:00 – 18:00', phone: '+998 71 200 10 10' },
    { id: 2, name: 'DilMed Oilaviy Poliklinikasi', address: "Toshkent sh., Yunusobod tumani, Amir Temur ko'chasi 108", hours: '08:00 – 20:00', phone: '+998 71 233 45 45' }];
  const departments = [[1, 1, 'Terapiya'], [2, 1, 'Kardiologiya'], [3, 1, 'Nevrologiya'], [4, 1, 'Pediatriya'], [5, 1, 'Stomatologiya'], [6, 2, 'Terapiya'], [7, 2, 'LOR'], [8, 2, 'Ginekologiya']]
    .map(([id, hospital_id, name]) => ({ id, hospital_id, name }));
  const users = [
    { id: 1, role: 'admin', login: 'admin', password: 'Admin2026!', full_name: 'Sherzod Umarov', phone: '+998 90 100 00 01' },
    { id: 2, role: 'doctor', login: 'shifokor', password: 'Shifokor2026!', full_name: 'Aziza Rahimova', phone: '+998 90 200 11 22' },
    { id: 3, role: 'doctor', login: 'karimov', password: 'Shifokor2026!', full_name: 'Bekzod Karimov', phone: '+998 90 200 33 44' },
    { id: 4, role: 'doctor', login: 'yusupova', password: 'Shifokor2026!', full_name: 'Malika Yusupova', phone: '' },
    { id: 5, role: 'doctor', login: 'toshmatov', password: 'Shifokor2026!', full_name: 'Sardor Toshmatov', phone: '' },
    { id: 6, role: 'doctor', login: 'aliyeva', password: 'Shifokor2026!', full_name: 'Nodira Aliyeva', phone: '' },
    { id: 7, role: 'doctor', login: 'ergashev', password: 'Shifokor2026!', full_name: 'Javlon Ergashev', phone: '' },
    { id: 8, role: 'doctor', login: 'saidova', password: 'Shifokor2026!', full_name: 'Gulnora Saidova', phone: '' },
    { id: 9, role: 'doctor', login: 'qodirova', password: 'Shifokor2026!', full_name: 'Shahnoza Qodirova', phone: '' },
    { id: 10, role: 'patient', login: 'bemor', password: 'Bemor2026!', full_name: 'Dilfuza Rasulova', phone: '+998 93 555 12 34', birth_date: '1996-04-12', gender: 'ayol', address: "Toshkent sh., Chilonzor 9-kvartal", blood_type: 'A(II) Rh+', allergies: 'Penitsillin', chronic: '' },
    ...[['Akmal Nazarov', 'erkak', '1985-02-03'], ['Zarina Xolmatova', 'ayol', '1990-07-21'], ['Otabek Sobirov', 'erkak', '1978-11-30'], ['Madina Ismoilova', 'ayol', '2001-01-15'],
      ['Jasur Qosimov', 'erkak', '1969-05-09'], ['Feruza Abdullayeva', 'ayol', '1988-09-02'], ['Rustam Mirzayev', 'erkak', '1995-12-19'], ['Kamola Tursunova', 'ayol', '1999-03-27'], ['Bobur Hakimov', 'erkak', '1982-08-08']]
      .map(([n, g, b], i) => ({ id: 11 + i, role: 'patient', login: 'p' + (11 + i), password: 'x', full_name: n, gender: g, birth_date: b, phone: `+998 9${i} 4${i}${i} 2${i} 1${i}`, blood_type: BLOOD(i), allergies: '', chronic: i === 4 ? 'Gipertoniya' : '' }))
  ].map((u) => ({ active: true, created_at: dayAdd(-60) + ' 10:00', address: '', ...u }));
  function BLOOD(i) { return ['O(I) Rh+', 'A(II) Rh+', 'B(III) Rh+', 'AB(IV) Rh+', 'A(II) Rh−'][i % 5]; }
  const std = (s, e, sat) => [1, 2, 3, 4, 5, 6, 7].map((w) => ({ weekday: w, start: w === 6 ? '09:00' : s, end: w === 6 ? '13:00' : e, active: w <= 5 || (w === 6 && sat) }));
  const doctors = [
    [2, 1, 'Terapevt', '101', 12, 15, true, "Umumiy amaliyot shifokori. Shamollash, bosh og'rig'i, qon bosimi va profilaktik ko'riklar."],
    [3, 2, 'Kardiolog', '204', 15, 20, true, "Yurak-qon tomir kasalliklari, EKG va qon bosimini nazorat qilish."],
    [4, 3, 'Nevrolog', '305', 9, 20, true, ''], [5, 4, 'Pediatr', '112', 7, 20, false, ''], [6, 5, 'Stomatolog', '015', 11, 30, true, ''],
    [7, 6, 'Terapevt', '201', 6, 15, true, ''], [8, 7, 'LOR (otorinolaringolog)', '210', 13, 20, true, ''], [9, 8, 'Ginekolog', '301', 18, 30, true, '']
  ].map(([id, department_id, specialty, room, experience, slot_minutes, accepting, bio]) => ({ id, department_id, specialty, room, experience, slot_minutes, accepting, bio,
    not_accepting_reason: accepting ? '' : "Malaka oshirish kursida, 10-yanvargacha", schedule: std('08:00', id === 2 ? '14:00' : '16:00', id === 2), day_offs: [] }));
  doctors[0].day_offs.push({ id: 1, date: dayAdd(9), reason: 'Tibbiy konferensiya' });

  let AID = 100;
  const appts = [];
  const A = (patient_id, doctor_id, date, time, st, extra = {}) => {
    const d = doctors.find((x) => x.id === doctor_id), s = d.schedule.find((x) => x.weekday === 1);
    const ticket = pad3(Math.floor((toMin(time) - toMin(s.start)) / d.slot_minutes) + 1);
    appts.push({ id: ++AID, patient_id, doctor_id, date, time, ticket, status: st, complaint: '', reject_reason: '', cancel_reason: '', cancel_reply: '', created_at: dayAdd(-2) + ' 09:1' + (AID % 10), ...extra });
  };
  function pad3(n) { return String(n).padStart(3, '0'); }
  [[11, '08:00', 'done'], [12, '09:00', 'done'], [13, '09:30', 'no_show'], [14, '10:15', 'done']].forEach(([p, t, s]) => A(p, 2, TODAY, t, s));
  A(11, 2, TODAY, '10:30', 'in_progress', { complaint: "Yo'tal, tomoq og'rig'i" });
  A(12, 2, TODAY, '10:45', 'confirmed', { complaint: 'Bosh aylanishi' });
  A(15, 2, TODAY, '11:00', 'confirmed', { complaint: 'Profilaktik ko\'rik' });
  A(10, 2, TODAY, '11:15', 'confirmed', { complaint: "Harorat 37.8, holsizlik" });
  A(16, 2, TODAY, '11:30', 'pending', { complaint: 'Qon bosimi oshishi' });
  A(17, 2, dayAdd(1), '09:00', 'pending', { complaint: "Oshqozon og'rig'i" });
  A(18, 2, dayAdd(2), '08:30', 'cancel_requested', { cancel_reason: "Xizmat safariga ketyapman" });
  A(10, 3, dayAdd(-40), '10:00', 'done'); A(10, 2, dayAdd(-90), '09:15', 'done'); A(10, 4, dayAdd(-15), '14:00', 'rejected', { reject_reason: "Kun to'liq band" });
  [[3, '09:00'], [3, '09:20'], [4, '10:00'], [6, '11:00'], [7, '08:30'], [8, '09:00'], [9, '10:30']].forEach(([d, t], i) => A(13 + (i % 6), d, TODAY, t, i % 3 ? 'confirmed' : 'in_progress'));

  let RID = 10;
  const records = [
    { id: 1, patient_id: 10, doctor_id: 2, date: dayAdd(-90), diagnosis: "O'tkir respirator virusli infeksiya (O'RVI)", complaints: "Harorat 38.2, yo'tal, holsizlik", treatment: 'Paratsetamol 500 mg kuniga 3 mahal, ko\'p iliq suyuqlik', notes: "5 kun uy rejimi. Yaxshilanmasa qayta ko'rik." },
    { id: 2, patient_id: 10, doctor_id: 3, date: dayAdd(-40), diagnosis: 'Arterial gipotoniya', complaints: "Bosh aylanishi, ertalab holsizlik", treatment: 'EKG — me\'yorda. Dori talab etilmaydi.', notes: "Kuniga 2 litr suv, uyquni tartibga solish. 3 oydan keyin nazorat." },
    { id: 3, patient_id: 10, doctor_id: null, own: true, date: dayAdd(-200), title: "Appenditsit (operatsiya)", diagnosis: '', complaints: '', treatment: '', notes: "Respublika shoshilinch tibbiy yordam markazida laparoskopik operatsiya." }];
  const notifs = [
    { id: 1, user_id: 10, text: 'Aziza Rahimova 014-chiptangizni tasdiqladi. Bugun soat 11:15 da kuting.', kind: 'good', created_at: TODAY + ' 08:05', read: false },
    { id: 2, user_id: 10, text: "Malika Yusupova navbatingizni rad etdi: Kun to'liq band", kind: 'bad', created_at: dayAdd(-15) + ' 12:00', read: true },
    { id: 3, user_id: 2, text: "Feruza Abdullayeva bekor qilishni so'radi: Xizmat safariga ketyapman", kind: 'info', created_at: TODAY + ' 07:40', read: false }];
  const audit = [
    ['shifokor', 'confirm', "014-chipta tasdiqlandi (Dilfuza Rasulova)"], ['bemor', 'book', "Aziza Rahimova — 014-chipta olindi"], ['admin', 'doctor.update', "Sardor Toshmatov ma'lumotlari yangilandi"],
    ['shifokor', 'login', 'Tizimga kirdi'], ['admin', 'login', 'Tizimga kirdi']].map(([l, action, details], i) => ({ id: 5 - i, login: l, action, details, created_at: TODAY + ` 0${8 - i}:${pad(10 + i * 7)}` }));

  let me = null;
  const err = (status, msg) => { const e = new Error(msg); e.status = status; throw e; };
  const U = (id) => users.find((u) => u.id === Number(id));
  const Dc = (id) => doctors.find((d) => d.id === Number(id));
  const dep = (id) => departments.find((d) => d.id === id);
  const hosp = (id) => hospitals.find((h) => h.id === id);
  const pubUser = (u) => { const { password, ...x } = u; const d = Dc(u.id); return d ? { ...x, specialty: d.specialty, room: d.room, department: dep(d.department_id).name } : x; };
  const docView = (d) => { const u = U(d.id), dp = dep(d.department_id), h = hosp(dp.hospital_id);
    return { ...d, full_name: u.full_name, phone: u.phone, login: u.login, active: u.active, department: dp.name, hospital_id: h.id, hospital: h.name,
      queue_today: appts.filter((a) => a.doctor_id === d.id && a.date === TODAY && ['pending', 'confirmed', 'in_progress'].includes(a.status)).length, today: TODAY }; };
  const apView = (a) => { const d = docView(Dc(a.doctor_id)), p = U(a.patient_id);
    return { ...a, doctor: d.full_name, specialty: d.specialty, room: d.room, department: d.department, hospital: d.hospital, patient: p.full_name, patient_phone: p.phone, patient_birth: p.birth_date }; };
  const recView = (r) => { const d = r.doctor_id ? docView(Dc(r.doctor_id)) : null; return { ...r, doctor: d && d.full_name, specialty: d && d.specialty, own: !r.doctor_id, can_delete: !r.doctor_id && me && me.id === r.patient_id }; };
  const notify = (uid, text, kind = 'info') => notifs.unshift({ id: notifs.length + 10, user_id: uid, text, kind, created_at: now(), read: false });
  const log = (action, details) => audit.unshift({ id: audit.length + 10, login: me.login, action, details, created_at: now() });
  const sortA = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
  function homeTicket(uid) {
    const mine = appts.filter((a) => a.patient_id === uid && a.date >= TODAY && ['pending', 'confirmed', 'cancel_requested', 'in_progress'].includes(a.status)).sort(sortA);
    if (!mine.length) return null;
    const a = mine.find((x) => x.status === 'in_progress') || mine[0];
    const d = Dc(a.doctor_id);
    const same = appts.filter((x) => x.doctor_id === a.doctor_id && x.date === a.date);
    const ahead = same.filter((x) => x.status === 'confirmed' && x.time < a.time).length;
    const cur = same.find((x) => x.status === 'in_progress');
    return { ...apView(a), ahead, wait_min: ahead * d.slot_minutes, now_serving: cur ? cur.ticket : null, today: TODAY };
  }
  function slots(d, date) {
    const wd = new Date(date).getDay() || 7;
    const off = d.day_offs.find((x) => x.date === date);
    if (off) return { date, working: false, reason: `Dam olish kuni: ${off.reason}`, slots: [] };
    const s = d.schedule.find((x) => x.weekday === wd);
    if (!s || !s.active) return { date, working: false, reason: 'Bu kun shifokorning dam olish kuni.', slots: [] };
    const busy = new Set(appts.filter((a) => a.doctor_id === d.id && a.date === date && !['cancelled', 'rejected'].includes(a.status)).map((a) => a.time));
    const nowM = new Date().getHours() * 60 + new Date().getMinutes(); const out = [];
    for (let m = toMin(s.start); m + d.slot_minutes <= toMin(s.end); m += d.slot_minutes) out.push({ time: toT(m), free: !busy.has(toT(m)) && !(date === TODAY && m <= nowM) });
    return { date, working: true, slots: out };
  }
  const need = (r) => { if (!me) err(401, 'Avval tizimga kiring'); if (r && me.role !== r) err(403, "Ruxsat yo'q"); };
  const myA = (id) => { const a = appts.find((x) => x.id === Number(id) && x.doctor_id === me.id); if (!a) err(404, 'Navbat topilmadi'); return a; };

  const R = [
    ['POST', /^\/auth\/login$/, (b) => { const u = users.find((x) => x.login === b.login && x.password === b.password); if (!u) err(401, "Login yoki parol noto'g'ri"); if (!u.active) err(403, 'Hisob bloklangan'); me = u; log('login', 'Tizimga kirdi'); return { user: pubUser(u) }; }],
    ['POST', /^\/auth\/register$/, (b) => { if (!b.full_name || !b.login || !b.password) err(400, "Barcha maydonlarni to'ldiring"); if ((b.password || '').length < 6) err(400, "Parol kamida 6 belgi bo'lsin"); if (users.some((u) => u.login === b.login)) err(409, 'Bu login band');
      const u = { id: users.length + 100, role: 'patient', active: true, created_at: now(), address: '', blood_type: '', allergies: '', chronic: '', ...b }; users.push(u); me = u; return { user: pubUser(u) }; }],
    ['POST', /^\/auth\/logout$/, () => { me = null; return { ok: true }; }],
    ['GET', /^\/auth\/me$/, () => { need(); return { user: pubUser(me) }; }],
    ['GET', /^\/hospitals$/, () => hospitals.map((h) => ({ ...h, departments: departments.filter((d) => d.hospital_id === h.id).length, doctors: doctors.filter((d) => dep(d.department_id).hospital_id === h.id).length }))],
    ['GET', /^\/departments$/, () => departments.map((d) => ({ ...d, hospital: hosp(d.hospital_id).name, doctors: doctors.filter((x) => x.department_id === d.id && U(x.id).active).length }))],
    ['GET', /^\/doctors$/, () => doctors.filter((d) => U(d.id).active).map(docView)],
    ['GET', /^\/doctors\/(\d+)$/, (b, id) => docView(Dc(id))],
    ['GET', /^\/doctors\/(\d+)\/slots\?date=([\d-]+)$/, (b, id, date) => slots(Dc(id), date)],
    ['GET', /^\/notifications$/, () => { need(); return notifs.filter((n) => n.user_id === me.id); }],
    ['GET', /^\/notifications\/unread$/, () => { need(); return { count: notifs.filter((n) => n.user_id === me.id && !n.read).length }; }],
    ['POST', /^\/notifications\/read$/, () => { notifs.filter((n) => n.user_id === me.id).forEach((n) => { n.read = true; }); return { ok: true }; }],
    ['GET', /^\/profile$/, () => { need(); return pubUser(me); }],
    ['PUT', /^\/profile$/, (b) => { need(); ['full_name', 'phone', 'birth_date', 'gender', 'address', 'blood_type', 'allergies', 'chronic'].forEach((k) => { if (k in b) me[k] = b[k]; }); return { user: pubUser(me) }; }],
    ['POST', /^\/profile\/password$/, (b) => { if (b.old !== me.password) err(400, "Joriy parol noto'g'ri"); me.password = b.new; return { ok: true }; }],
    ['GET', /^\/patient\/home$/, () => { need('patient'); const tk = homeTicket(me.id); const act = ['pending', 'confirmed', 'cancel_requested'];
      const nx = appts.filter((a) => a.patient_id === me.id && (!tk || a.id !== tk.id) && a.date >= TODAY && act.includes(a.status)).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time))[0];
      const rc = records.filter((r) => r.patient_id === me.id).sort((a, b) => b.date.localeCompare(a.date))[0]; const mu = U(me.id);
      return { ticket: tk, hospitals: R[4][2](), next: nx ? apView(nx) : null, last_record: rc ? recView(rc) : null,
        medical: { blood_type: mu.blood_type || '', allergies: mu.allergies || '', chronic: mu.chronic || '' } }; }],
    ['GET', /^\/patient\/appointments$/, () => { need('patient'); return appts.filter((a) => a.patient_id === me.id).sort(sortA).reverse().map(apView); }],
    ['POST', /^\/patient\/appointments$/, (b) => { need('patient'); const d = Dc(b.doctor_id); if (!d.accepting) err(400, 'Shifokor hozir yozilishni yopgan');
      const s = slots(d, b.date).slots.find((x) => x.time === b.time); if (!s || !s.free) err(409, 'Bu vaqt band, boshqasini tanlang');
      if (appts.some((a) => a.patient_id === me.id && a.doctor_id === d.id && a.date === b.date && ['pending', 'confirmed'].includes(a.status))) err(409, 'Bu kunga shu shifokorda navbatingiz bor');
      A(me.id, d.id, b.date, b.time, 'pending', { complaint: b.complaint || '', created_at: now() }); const a = appts[appts.length - 1];
      notify(d.id, `${me.full_name} ${a.ticket}-chipta oldi (${b.date}, ${b.time})`); log('book', `${U(d.id).full_name} — ${a.ticket}-chipta olindi`); return apView(a); }],
    ['POST', /^\/patient\/appointments\/(\d+)\/cancel$/, (b, id) => { const a = appts.find((x) => x.id === Number(id) && x.patient_id === me.id);
      if (a.status === 'pending') { a.status = 'cancelled'; a.cancel_reason = b.reason || ''; }
      else if (a.status === 'confirmed') { if (!b.reason) err(400, 'Sababni yozing'); a.status = 'cancel_requested'; a.cancel_reason = b.reason; notify(a.doctor_id, `${me.full_name} bekor qilishni so'radi: ${b.reason}`); }
      else err(400, "Bu navbatni bekor qilib bo'lmaydi"); return { ok: true }; }],
    ['GET', /^\/patient\/records$/, () => records.filter((r) => r.patient_id === me.id).sort((a, b) => b.date.localeCompare(a.date)).map(recView)],
    ['POST', /^\/patient\/records$/, (b) => { records.push({ id: ++RID, patient_id: me.id, doctor_id: null, date: b.date, title: b.title, notes: b.notes, diagnosis: '', complaints: '', treatment: '' }); return { ok: true }; }],
    ['DELETE', /^\/patient\/records\/(\d+)$/, (b, id) => { const i = records.findIndex((r) => r.id === Number(id) && r.patient_id === me.id && !r.doctor_id); records.splice(i, 1); return { ok: true }; }],
    ['GET', /^\/doctor\/counts$/, () => ({ requests: appts.filter((a) => a.doctor_id === me.id && ['pending', 'cancel_requested'].includes(a.status)).length, notifications: notifs.filter((n) => n.user_id === me.id && !n.read).length })],
    ['GET', /^\/doctor\/today$/, () => { need('doctor'); const mine = appts.filter((a) => a.doctor_id === me.id), td = mine.filter((a) => a.date === TODAY);
      return { date: TODAY, auto_min: 60, doctor: docView(Dc(me.id)), current: (td.find((a) => a.status === 'in_progress') && apView(td.find((a) => a.status === 'in_progress'))) || null,
        queue: td.filter((a) => a.status === 'confirmed').sort(sortA).map(apView), pending: mine.filter((a) => a.status === 'pending' && a.date >= TODAY).sort(sortA).map(apView),
        stats: { total: td.filter((a) => !['cancelled', 'rejected'].includes(a.status)).length, waiting: td.filter((a) => a.status === 'confirmed').length, done: td.filter((a) => a.status === 'done').length,
          requests: mine.filter((a) => a.status === 'pending').length, no_show: td.filter((a) => a.status === 'no_show').length, cancel_requests: mine.filter((a) => a.status === 'cancel_requested').length } }; }],
    ['GET', /^\/doctor\/requests$/, () => ({ pending: appts.filter((a) => a.doctor_id === me.id && a.status === 'pending').sort(sortA).map(apView), cancel_requests: appts.filter((a) => a.doctor_id === me.id && a.status === 'cancel_requested').sort(sortA).map(apView) })],
    ['POST', /^\/doctor\/appointments\/(\d+)\/confirm$/, (b, id) => { const a = myA(id); a.status = 'confirmed'; notify(a.patient_id, `${me.full_name} ${a.ticket}-chiptangizni tasdiqladi.`, 'good'); log('confirm', `${a.ticket}-chipta tasdiqlandi`); return { ok: true }; }],
    ['POST', /^\/doctor\/appointments\/(\d+)\/reject$/, (b, id) => { const a = myA(id); a.status = 'rejected'; a.reject_reason = b.reason; notify(a.patient_id, `${me.full_name} navbatingizni rad etdi: ${b.reason}`, 'bad'); return { ok: true }; }],
    ['POST', /^\/doctor\/appointments\/(\d+)\/call$/, (b, id) => { const a = myA(id); if (appts.some((x) => x.doctor_id === me.id && x.status === 'in_progress')) err(409, 'Avval joriy bemorni yakunlang'); a.status = 'in_progress'; notify(a.patient_id, `Sizni chaqirishdi! ${Dc(me.id).room}-xonaga kiring.`, 'good'); return { ok: true }; }],
    ['POST', /^\/doctor\/appointments\/(\d+)\/noshow$/, (b, id) => { myA(id).status = 'no_show'; return { ok: true }; }],
    ['POST', /^\/doctor\/appointments\/(\d+)\/finish$/, (b, id) => { const a = myA(id); if (!b.diagnosis) err(400, 'Tashxisni yozing'); a.status = 'done';
      records.push({ id: ++RID, patient_id: a.patient_id, doctor_id: me.id, date: a.date, diagnosis: b.diagnosis, complaints: b.complaints, treatment: b.treatment, notes: b.notes }); return { ok: true }; }],
    ['POST', /^\/doctor\/appointments\/(\d+)\/cancel-decision$/, (b, id) => { const a = myA(id); if (b.approve) { a.status = 'cancelled'; notify(a.patient_id, 'Bekor qilish so\'rovingiz qabul qilindi.', 'good'); }
      else { a.status = 'confirmed'; a.cancel_reply = b.reply; notify(a.patient_id, `Bekor qilish rad etildi: ${b.reply}`, 'bad'); } return { ok: true }; }],
    ['PUT', /^\/doctor\/accepting$/, (b) => { const d = Dc(me.id); d.accepting = !!b.accepting; d.not_accepting_reason = b.accepting ? '' : b.reason; return { ok: true }; }],
    ['GET', /^\/doctor\/schedule$/, () => { const d = Dc(me.id); return { slot_minutes: d.slot_minutes, accepting: d.accepting, not_accepting_reason: d.not_accepting_reason, days: d.schedule, day_offs: d.day_offs }; }],
    ['PUT', /^\/doctor\/schedule$/, (b) => { const d = Dc(me.id); d.slot_minutes = b.slot_minutes; d.schedule = b.days; return { ok: true }; }],
    ['POST', /^\/doctor\/dayoffs$/, (b) => { const d = Dc(me.id); d.day_offs.push({ id: Date.now(), date: b.date, reason: b.reason }); return { cancelled: 0 }; }],
    ['DELETE', /^\/doctor\/dayoffs\/(\d+)$/, (b, id) => { const d = Dc(me.id); d.day_offs = d.day_offs.filter((x) => x.id !== Number(id)); return { ok: true }; }],
    ['GET', /^\/doctor\/patients$/, () => { const ids = [...new Set(appts.filter((a) => a.doctor_id === me.id).map((a) => a.patient_id))];
      return ids.map((id) => { const u = U(id), mine = appts.filter((a) => a.doctor_id === me.id && a.patient_id === id).sort(sortA); return { ...pubUser(u), visits: mine.filter((a) => a.status === 'done').length, last_visit: mine[mine.length - 1].date }; }); }],
    ['GET', /^\/doctor\/patients\/(\d+)$/, (b, id) => ({ patient: pubUser(U(id)), records: records.filter((r) => r.patient_id === Number(id)).sort((a, b) => b.date.localeCompare(a.date)).map(recView), appointments: appts.filter((a) => a.patient_id === Number(id) && a.doctor_id === me.id).map(apView) })],
    ['GET', /^\/admin\/stats$/, () => { need('admin'); const td = appts.filter((a) => a.date === TODAY);
      return { date: TODAY, patients: users.filter((u) => u.role === 'patient').length, doctors: doctors.filter((d) => U(d.id).active).length, today: td.length, done_today: td.filter((a) => a.status === 'done').length,
        pending: appts.filter((a) => a.status === 'pending').length, cancel_requests: appts.filter((a) => a.status === 'cancel_requested').length, closed_doctors: doctors.filter((d) => !d.accepting).length,
        by_department: departments.map((d) => ({ name: `${d.name} · ${hosp(d.hospital_id).name.split(' ')[0]}`, count: td.filter((a) => Dc(a.doctor_id).department_id === d.id).length })),
        recent: audit.slice(0, 6).map((l) => ({ ...l, user: users.find((u) => u.login === l.login).full_name })) }; }],
    ['GET', /^\/admin\/doctors$/, () => doctors.map(docView)],
    ['POST', /^\/admin\/doctors$/, (b) => { const u = { id: users.length + 200, role: 'doctor', active: true, created_at: now(), ...b }; users.push(u);
      doctors.push({ id: u.id, department_id: Number(b.department_id), specialty: b.specialty, room: b.room, experience: Number(b.experience), slot_minutes: Number(b.slot_minutes), accepting: true, not_accepting_reason: '', bio: b.bio, schedule: std('09:00', '17:00'), day_offs: [] }); return { ok: true }; }],
    ['PUT', /^\/admin\/doctors\/(\d+)$/, (b, id) => { const u = U(id), d = Dc(id); Object.assign(u, { full_name: b.full_name, phone: b.phone, login: b.login }); if (b.password) u.password = b.password;
      Object.assign(d, { department_id: Number(b.department_id), specialty: b.specialty, room: b.room, experience: Number(b.experience), slot_minutes: Number(b.slot_minutes), bio: b.bio }); return { ok: true }; }],
    ['GET', /^\/admin\/users$/, () => users.map(pubUser)],
    ['PUT', /^\/admin\/users\/(\d+)\/active$/, (b, id) => { U(id).active = !!b.active; return { ok: true }; }],
    ['PUT', /^\/admin\/users\/(\d+)\/password$/, (b, id) => { U(id).password = b.password; return { ok: true }; }],
    ['POST', /^\/admin\/admins$/, (b) => { users.push({ id: users.length + 300, role: 'admin', active: true, created_at: now(), ...b }); return { ok: true }; }],
    ['POST', /^\/admin\/hospitals$/, (b) => { hospitals.push({ id: hospitals.length + 1, ...b }); return { ok: true }; }],
    ['PUT', /^\/admin\/hospitals\/(\d+)$/, (b, id) => { Object.assign(hosp(Number(id)), b); return { ok: true }; }],
    ['POST', /^\/admin\/departments$/, (b) => { departments.push({ id: departments.length + 1, name: b.name, hospital_id: Number(b.hospital_id) }); return { ok: true }; }],
    ['PUT', /^\/admin\/departments\/(\d+)$/, (b, id) => { Object.assign(dep(Number(id)), { name: b.name, hospital_id: Number(b.hospital_id) }); return { ok: true }; }],
    ['DELETE', /^\/admin\/departments\/(\d+)$/, (b, id) => { if (doctors.some((d) => d.department_id === Number(id))) err(400, "Bo'limda shifokorlar bor"); departments.splice(departments.findIndex((d) => d.id === Number(id)), 1); return { ok: true }; }],
    ['GET', /^\/admin\/appointments\?date=([\d-]*)&status=(\w*)$/, (b, date, st) => appts.filter((a) => (!date || a.date === date) && (!st || a.status === st)).sort(sortA).map(apView)],
    ['GET', /^\/admin\/audit$/, () => audit.map((l) => { const u = users.find((x) => x.login === l.login); return { ...l, user: u.full_name, role: u.role }; })],
    ['GET', /^\/board(?:\/(\d+))?$/, (b, hid) => { const h = hosp(Number(hid || 1));
      return { hospital: h, rooms: doctors.filter((d) => dep(d.department_id).hospital_id === h.id).map((d) => { const td = appts.filter((a) => a.doctor_id === d.id && a.date === TODAY).sort(sortA);
        const c = td.find((a) => a.status === 'in_progress'); return { doctor: U(d.id).full_name, specialty: d.specialty, room: d.room, current: c ? c.ticket : null, next: td.filter((a) => a.status === 'confirmed').slice(0, 4).map((a) => a.ticket) }; }) }; }]
  ];

  API.call = async (method, path, body) => {
    await new Promise((r) => setTimeout(r, 60));
    for (const [m, re, fn] of R) {
      const x = path.match(re);
      if (m === method && x) return JSON.parse(JSON.stringify(fn(body || {}, ...x.slice(1)) ?? null));
    }
    err(404, 'Topilmadi: ' + path);
  };
  API.get = (p) => API.call('GET', p); API.post = (p, b) => API.call('POST', p, b || {}); API.put = (p, b) => API.call('PUT', p, b || {}); API.del = (p) => API.call('DELETE', p);
  window.__mockLogin = (login) => { me = users.find((u) => u.login === login); };
})();
