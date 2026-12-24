"""DilMed-Navbat API sinovlari. Ishlatish: python tests/api_test.py [http://localhost:5000]
Server namunaviy baza bilan ishlab turgan bo'lishi kerak (sinov o'z yozuvlarini qo'shadi)."""
import json, sys, os, sqlite3, urllib.request, urllib.error, http.cookiejar, datetime, random

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5000'
ok = fail = 0

class Client:
    def __init__(self):
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def call(self, m, p, b=None):
        req = urllib.request.Request(BASE + '/api' + p, method=m, data=None if b is None else json.dumps(b).encode(),
                                     headers={'Content-Type': 'application/json'})
        try:
            with self.op.open(req) as r: return r.status, json.loads(r.read() or b'null')
        except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'null')

def check(name, cond, extra=''):
    global ok, fail
    if cond: ok += 1; print('  OK  ', name)
    else: fail += 1; print('  XATO', name, extra)

def login(l, p):
    c = Client(); s, r = c.call('POST', '/auth/login', {'login': l, 'password': p}); return c, s, r

print('1. Kirish va rollar')
anon = Client()
check("kirmasdan /patient/home → 401", anon.call('GET', '/patient/home')[0] == 401)
_, s, _ = login('bemor', "noto'g'ri")
check("noto'g'ri parol → 401", s == 401)
pat, s, r = login('bemor', 'Bemor2026!'); check('bemor kiradi, rol=patient', s == 200 and r['user']['role'] == 'patient')
doc, s, r = login('shifokor', 'Shifokor2026!'); check('shifokor kiradi, rol=doctor', s == 200 and r['user']['role'] == 'doctor')
adm, s, r = login('admin', 'Admin2026!'); check('admin kiradi, rol=admin', s == 200 and r['user']['role'] == 'admin')
check('bemor admin API ga kira olmaydi → 403', pat.call('GET', '/admin/stats')[0] == 403)
check('shifokor bemor API ga kira olmaydi → 403', doc.call('GET', '/patient/home')[0] == 403)
check('admin kasallik tarixini ko\'ra olmaydi → 403', adm.call('GET', '/doctor/patients/10')[0] == 403)
check('parol bazada ochiq saqlanmaydi', 'pass_hash' not in json.dumps(adm.call('GET', '/admin/users')[1]))

print('2. Bemor chiptasi (bosh sahifa)')
s, h = pat.call('GET', '/patient/home'); t = h['ticket']
check('faol chipta 014, 2 kishi oldinda, qabulda 011', t and t['ticket'] == '014' and t['ahead'] == 2 and t['now_serving'] == '011', t and (t['ticket'], t['ahead'], t['now_serving']))
check('taxminiy kutish 30 daqiqa', t and t['wait_min'] == 30)

print("3. Ro'yxatdan o'tish va navbat olish")
login_name = 'sinov%d' % random.randint(1000, 99999)
new = Client(); s, r = new.call('POST', '/auth/register', {'full_name': 'Sinov Bemor', 'phone': '+998901112233', 'birth_date': '1990-01-01', 'gender': 'erkak', 'login': login_name, 'password': 'sinov123'})
check("ro'yxatdan o'tish", s == 200 and r['user']['role'] == 'patient', r)
check("shu login bilan qayta → 409", Client().call('POST', '/auth/register', {'full_name': 'X Y Z', 'phone': '+998901112233', 'birth_date': '1990-01-01', 'login': login_name, 'password': 'sinov123'})[0] == 409)
d = None
for i in range(1, 15):
    day = (datetime.date.today() + datetime.timedelta(days=i)).isoformat()
    s, sl = new.call('GET', f'/doctors/3/slots?date={day}')
    free = [x['time'] for x in sl['slots'] if x['free']] if sl.get('working') else []
    if len(free) >= 2: d = day; break
check('karimov uchun bo\'sh vaqt topildi', d is not None)
s, a = new.call('POST', '/patient/appointments', {'doctor_id': 3, 'date': d, 'time': free[0], 'complaint': 'Yurak urishi tezlashadi'})
check('navbat olindi (pending)', s == 200 and a['status'] == 'pending', a)
s, r = new.call('POST', '/patient/appointments', {'doctor_id': 3, 'date': d, 'time': free[1]})
check('shu kunga ikkinchi navbat → 409', s == 409)
other = Client(); other.call('POST', '/auth/register', {'full_name': 'Ikkinchi Sinov', 'phone': '+998901112244', 'birth_date': '1991-01-01', 'login': login_name + 'b', 'password': 'sinov123'})
check('band vaqtga boshqa bemor → 409', other.call('POST', '/patient/appointments', {'doctor_id': 3, 'date': d, 'time': free[0]})[0] == 409)
check("yozilishi yopiq shifokorga (pediatr) → 400", other.call('POST', '/patient/appointments', {'doctor_id': 5, 'date': d, 'time': '09:00'})[0] == 400)
check("o'tgan sanaga → 400", other.call('POST', '/patient/appointments', {'doctor_id': 3, 'date': '2020-01-01', 'time': '09:00'})[0] == 400)

print('4. Shifokor: tasdiqlash, bekor qilish so\'rovi, rad etish')
kar, *_ = login('karimov', 'Shifokor2026!')
s, rq = kar.call('GET', '/doctor/requests')
check("so'rov shifokorda ko'rinadi", any(x['id'] == a['id'] for x in rq['pending']))
check('begona shifokor tasdiqlay olmaydi → 404', doc.call('POST', f"/doctor/appointments/{a['id']}/confirm")[0] == 404)
check('tasdiqlash', kar.call('POST', f"/doctor/appointments/{a['id']}/confirm")[0] == 200)
check('qayta tasdiqlash → 409', kar.call('POST', f"/doctor/appointments/{a['id']}/confirm")[0] == 409)
check('tasdiqlangan navbatni sababsiz bekor → 400', new.call('POST', f"/patient/appointments/{a['id']}/cancel", {'reason': ''})[0] == 400)
s, r = new.call('POST', f"/patient/appointments/{a['id']}/cancel", {'reason': 'Ishdan chiqa olmayman'})
check("bekor qilish so'rovi yuborildi", s == 200 and r['status'] == 'cancel_requested')
check('rad etish sababsiz → 400', kar.call('POST', f"/doctor/appointments/{a['id']}/cancel-decision", {'approve': False, 'reply': ''})[0] == 400)
check('bekor qilishni rad etish', kar.call('POST', f"/doctor/appointments/{a['id']}/cancel-decision", {'approve': False, 'reply': 'Tahlil natijalari tayyor'})[0] == 200)
s, lst = new.call('GET', '/patient/appointments')
x = next(y for y in lst if y['id'] == a['id'])
check('navbat yana tasdiqlangan, javob ko\'rinadi', x['status'] == 'confirmed' and x['cancel_reply'] == 'Tahlil natijalari tayyor')
s, n = new.call('GET', '/notifications'); check('bemorga bildirishnoma keldi', any('rad etdi' in y['text'] for y in n))

print('5. Bugungi qabul: chaqirish va xulosa')
s, td = doc.call('GET', '/doctor/today')
cur = td['current']
check('qabulda 011', cur and cur['ticket'] == '011')
nxt = td['queue'][0]
check('qabul tugamasdan keyingisini chaqirish → 409', doc.call('POST', f"/doctor/appointments/{nxt['id']}/call")[0] == 409)
check('xulosa tashxissiz → 400', doc.call('POST', f"/doctor/appointments/{cur['id']}/finish", {'diagnosis': ''})[0] == 400)
check('qabulni yakunlash', doc.call('POST', f"/doctor/appointments/{cur['id']}/finish", {'diagnosis': 'Faringit', 'treatment': "Tomoq chayish", 'notes': '3 kun'})[0] == 200)
check('keyingisini chaqirish (012)', doc.call('POST', f"/doctor/appointments/{nxt['id']}/call")[0] == 200)
s, h = pat.call('GET', '/patient/home')
check('bemor chiptasida endi 1 kishi qoldi, qabulda 012', h['ticket']['ahead'] == 1 and h['ticket']['now_serving'] == '012', (h['ticket']['ahead'], h['ticket']['now_serving']))
s, pr = doc.call('GET', f"/doctor/patients/{cur['patient_id']}")
check("xulosa bemor kasallik tarixiga yozildi", any(r['diagnosis'] == 'Faringit' for r in pr['records']))
check("shifokor o'ziga yozilmagan bemor tarixini ko'ra olmaydi → 403", doc.call('GET', f"/doctor/patients/{new.call('GET', '/auth/me')[1]['user']['id']}")[0] == 403)
s, b = anon.call('GET', '/board/1'); check('tablo ochiq, ism ko\'rsatilmaydi', s == 200 and 'Rasulova' not in json.dumps(b))

print('6. Ish vaqti va yozilish holati')
s, sc = kar.call('GET', '/doctor/schedule')
days = sc['days']; days[6] = {**days[6], 'active': True, 'start': '10:00', 'end': '12:00'}
check('jadvalni saqlash (yakshanba qo\'shildi)', kar.call('PUT', '/doctor/schedule', {'slot_minutes': 30, 'days': days})[0] == 200)
check("noto'g'ri vaqt → 400", kar.call('PUT', '/doctor/schedule', {'slot_minutes': 30, 'days': [{'weekday': 1, 'start': '25:00', 'end': '12:00', 'active': True}]})[0] == 400)
check('yopish sababsiz → 400', kar.call('PUT', '/doctor/accepting', {'accepting': False})[0] == 400)
check('yozilishni yopish', kar.call('PUT', '/doctor/accepting', {'accepting': False, 'reason': "Ta'tilda"})[0] == 200)
check("endi navbat olib bo'lmaydi", other.call('POST', '/patient/appointments', {'doctor_id': 3, 'date': d, 'time': free[1]})[0] == 400)
kar.call('PUT', '/doctor/accepting', {'accepting': True})
s, r = kar.call('POST', '/doctor/dayoffs', {'date': d, 'reason': 'Konferensiya'})
check("dam olish kuni: o'sha kundagi navbat bekor bo'ldi", s == 200 and r['cancelled'] == 1, r)
x = next(y for y in new.call('GET', '/patient/appointments')[1] if y['id'] == a['id'])
check("bemorda navbat holati 'cancelled'", x['status'] == 'cancelled', x['status'])

print('7. Admin')
s, r = adm.call('POST', '/admin/doctors', {'full_name': 'Yangi Shifokor', 'login': login_name + 'dr', 'password': 'doktor123', 'department_id': 1, 'specialty': 'Terapevt', 'room': '999', 'experience': 3, 'slot_minutes': 20})
check("shifokor qo'shildi", s == 200, r)
nd, s, _ = login(login_name + 'dr', 'doktor123'); check('yangi shifokor kira oladi', s == 200)
check('shifokorni bloklash', adm.call('PUT', f"/admin/users/{r['id']}/active", {'active': False})[0] == 200)
check("bloklangan shifokor sessiyasi o'chdi → 401", nd.call('GET', '/doctor/today')[0] == 401)
check("bo'limda shifokor bor — o'chirib bo'lmaydi", adm.call('DELETE', '/admin/departments/1')[0] == 400)
s, au = adm.call('GET', '/admin/audit'); check('jurnalda amallar bor', s == 200 and len(au) > 5)

print("9. Avtomatik qoidalar (sanalar bazaga to'g'ridan-to'g'ri yoziladi)")
DBP = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'dilmed.db')
con = sqlite3.connect(DBP, timeout=10)
uid = lambda l: con.execute('SELECT id FROM users WHERE login=?', (l,)).fetchone()[0]
def ins(pid, did, date, time, st, reason=''):
    con.execute("INSERT INTO appointments(patient_id,doctor_id,date,time,ticket,status,cancel_reason) VALUES(?,?,?,?,?,?,?)",
                (pid, did, date, time, '9' + time[3:5], st, reason)); con.commit()
    return con.execute('SELECT last_insert_rowid()').fetchone()[0]
st = lambda i: con.execute('SELECT status FROM appointments WHERE id=?', (i,)).fetchone()[0]
aliyeva = uid('aliyeva'); yday = (datetime.date.today() - datetime.timedelta(days=1)).isoformat()
p_old = ins(uid('bemor5'), aliyeva, yday, '06:00', 'pending')
c_old = ins(uid('bemor6'), aliyeva, yday, '06:15', 'confirmed')
r_old = ins(uid('bemor7'), aliyeva, yday, '06:30', 'cancel_requested', 'Kasal bo\'ldim')
soon = datetime.datetime.now() + datetime.timedelta(minutes=30)
near = soon.date() == datetime.date.today()
if near:
    p_now = ins(uid('bemor8'), aliyeva, soon.date().isoformat(), soon.strftime('%H:%M'), 'pending')
    later = datetime.datetime.now() + datetime.timedelta(minutes=31)
    r_now = ins(uid('bemor9'), aliyeva, later.date().isoformat(), later.strftime('%H:%M'), 'cancel_requested', 'Ishim chiqdi')
far = (datetime.date.today() + datetime.timedelta(days=20)).isoformat()
p_far = ins(uid('bemor10'), aliyeva, far, '06:45', 'pending')
Client().call('GET', '/auth/me')   # istalgan so'rov qoidalarni ishga tushiradi
check("kechagi javobsiz navbat → kelmadi", st(p_old) == 'no_show')
check("kechagi tasdiqlangan, kelmagan → kelmadi", st(c_old) == 'no_show')
check("kechagi javobsiz bekor so'rovi → bekor qilindi", st(r_old) == 'cancelled')
if near:
    check("qabulga 30 daqiqa qolgan javobsiz navbat → avtomatik tasdiqlandi", st(p_now) == 'confirmed')
    check("qabulga 31 daqiqa qolgan javobsiz bekor so'rovi → avtomatik qabul qilindi", st(r_now) == 'cancelled')
    n = con.execute("SELECT COUNT(*) FROM notifications WHERE user_id=? AND text LIKE '%avtomatik tasdiqlandi%'", (uid('bemor8'),)).fetchone()[0]
    check("bemorga avtomatik tasdiq xabari bordi", n >= 1)
else:
    print('  --   yarim tunga yaqin: "30 daqiqa qolgan" sinovlari o\'tkazib yuborildi')
check("20 kundan keyingi navbat tegilmadi (hali tasdiq kutadi)", st(p_far) == 'pending')

# Kechikkan bemor "nechta kishi qoldi" hisobiga kirmaydi
d2 = (datetime.date.today() + datetime.timedelta(days=21)).isoformat()
late_c = Client(); late_c.call('POST', '/auth/register', {'full_name': 'Navbat Sinov', 'phone': '+998901112255', 'birth_date': '1992-01-01', 'login': login_name + 'q', 'password': 'sinov123'})
ins(uid('bemor2'), aliyeva, d2, '07:00', 'confirmed')     # 07:00 — kechikdi (shifokor 07:15 ga o'tib ketgan)
ins(uid('bemor3'), aliyeva, d2, '07:15', 'in_progress')   # hozir qabulda
ins(uid(login_name + 'q'), aliyeva, d2, '07:30', 'confirmed')
s, h = late_c.call('GET', '/patient/home')
check("kechikkan bemor hisobga kirmaydi → oldingizda 0 kishi", s == 200 and h['ticket'] and h['ticket']['ahead'] == 0, h.get('ticket'))
con.close()

print(f'\nNatija: {ok} ta OK, {fail} ta xato')
sys.exit(1 if fail else 0)
