"""GPA-Kalkulyator API sinovlari. Ishlatish: python tests/api_test.py [http://localhost:5100]
Server yangi namunaviy baza bilan ishlab turgan bo'lishi kerak (sinov o'z yozuvlarini qo'shadi)."""
import json, sys, random, urllib.request, urllib.error, http.cookiejar

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5100'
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

SCALE = [(90, 4.0), (85, 3.67), (80, 3.33), (75, 3.0), (70, 2.67), (65, 2.33), (60, 2.0), (55, 1.67), (50, 1.0), (0, 0.0)]
def pts(score):
    for mn, p in SCALE:
        if score >= mn: return p

print('1. Kirish va rollar')
anon = Client()
check('kirmasdan /student/home → 401', anon.call('GET', '/student/home')[0] == 401)
check("ro'yxat uchun guruhlar hammaga ochiq", anon.call('GET', '/groups')[0] == 200)
_, s, _ = login('talaba', "noto'g'ri"); check("noto'g'ri parol → 401", s == 401)
st, s, r = login('talaba', 'Talaba2026!'); check('talaba kiradi, rol=student', s == 200 and r['user']['role'] == 'student')
te, s, r = login('oqituvchi', 'Oqituvchi2026!'); check("o'qituvchi kiradi, rol=teacher", s == 200 and r['user']['role'] == 'teacher')
ad, s, r = login('admin', 'Admin2026!'); check('admin kiradi, rol=admin', s == 200 and r['user']['role'] == 'admin')
check('talaba admin API ga kira olmaydi → 403', st.call('GET', '/admin/stats')[0] == 403)
check("talaba o'qituvchi API ga kira olmaydi → 403", st.call('GET', '/teacher/subjects')[0] == 403)
check("o'qituvchi talaba API ga kira olmaydi → 403", te.call('GET', '/student/home')[0] == 403)
check('parol xeshi javobda yo\'q', 'pass_hash' not in json.dumps(ad.call('GET', '/admin/users')[1]))

print('2. GPA hisoblash')
s, h = st.call('GET', '/student/home')
check('bosh sahifa ochiladi', s == 200 and h['cumulative']['gpa'] is not None)
# Mustaqil hisob: Σ(ochko × kredit) / Σ kredit
P = C = 0
for sem in h['semesters']:
    sp = sc = 0
    for x in sem['subjects']:
        if x['score'] is not None:
            p = pts(x['score']); P += p * x['credits']; C += x['credits']; sp += p * x['credits']; sc += x['credits']
            if x['points'] != p: check('harf/ochko ' + x['name'], False, (x['score'], x['points'], p))
    if sc: check(f"{sem['name']} GPA to'g'ri", abs(sem['gpa'] - round(sp / sc, 2)) < 0.006, (sem['gpa'], sp / sc))
check('umumiy GPA formulaga mos', abs(h['cumulative']['gpa'] - round(P / C, 2)) < 0.006, (h['cumulative']['gpa'], P / C))
check('baholangan kreditlar soni', h['cumulative']['credits'] == C)
check('guruhdagi o\'rin bor', h['rank']['rank'] is not None and 1 <= h['rank']['rank'] <= h['rank']['of'])
cur = next(x for x in h['semesters'] if x['is_current'])
pending = [x for x in cur['subjects'] if x['score'] is None]
check('joriy semestrda baholanmagan fanlar bor', len(pending) == 2)

print('3. Maqsad kalkulyatori')
R = sum(x['credits'] for x in pending)
s, t = st.call('GET', '/student/target?target=3.6')
need = (3.6 * (C + R) - P) / R
check('kerakli ochko formulaga mos', s == 200 and abs(t['required_points'] - round(need, 2)) < 0.006, t)
check("kerakli harf — ochkosi yetarli eng past baho", t['status'] == 'ok' and pts(t['min_score']) >= need and all(p < need for mn, p in SCALE if mn < t['min_score']), t)
s, t = st.call('GET', '/student/target?target=4')
check('4.00 imkonsiz', t['status'] == 'impossible')
s, t = st.call('GET', '/student/target?target=1')
check('1.00 allaqachon yetilgan', t['status'] == 'reached')
check("noto'g'ri maqsad → 400", st.call('GET', '/student/target?target=5')[0] == 400 and st.call('GET', '/student/target?target=abc')[0] == 400)

print("4. O'qituvchi baho qo'yadi")
s, d = te.call('GET', '/teacher/subjects')
web211 = next(x for x in d['subjects'] if x['code'] == 'CS220' and x['group_name'] == '211-guruh')
check("o'z fanlari ro'yxati, 2 ta ochiq e'tiroz", s == 200 and d['pending_appeals'] == 2)
s, sub = te.call('GET', f"/teacher/subjects/{web211['id']}")
rows = sub['students']
me = next(x for x in rows if x['login'] == 'talaba')
check('fan sahifasi: 8 talaba, hammasi baholanmagan', len(rows) == 8 and all(x['score'] is None for x in rows))
s, r = te.call('PUT', f"/teacher/subjects/{web211['id']}/grades", {'grades': [{'enrollment_id': me['enrollment_id'], 'score': 101}]})
check('101 ball → 400', s == 400)
s, r = te.call('PUT', f"/teacher/subjects/{web211['id']}/grades", {'grades': [{'enrollment_id': 999999, 'score': 80}]})
check('boshqa fandagi talaba → 400', s == 400)
s, r = te.call('PUT', f"/teacher/subjects/{web211['id']}/grades", {'grades': [{'enrollment_id': x['enrollment_id'], 'score': 70 + i * 3} for i, x in enumerate(rows)]})
check("8 ta baho saqlandi", s == 200 and r['changed'] == 8, r)
s, r = te.call('PUT', f"/teacher/subjects/{web211['id']}/grades", {'grades': [{'enrollment_id': x['enrollment_id'], 'score': 70 + i * 3} for i, x in enumerate(rows)]})
check("o'zgarmagan baholar qayta yozilmaydi", r['changed'] == 0)
my_score = 70 + rows.index(me) * 3
s, h2 = st.call('GET', '/student/home')
cur2 = next(x for x in h2['semesters'] if x['is_current'])
w = next(x for x in cur2['subjects'] if x['code'] == 'CS220')
check('talaba yangi bahoni ko\'radi', w['score'] == my_score and w['points'] == pts(my_score))
P2, C2 = P + pts(my_score) * 5, C + 5
check('umumiy GPA qayta hisoblandi', abs(h2['cumulative']['gpa'] - round(P2 / C2, 2)) < 0.006)
check('talabaga bildirishnoma keldi', any('Veb dasturlash' in n['text'] for n in st.call('GET', '/notifications')[1]))
other = next(x for x in d['subjects'] if x['teacher_id'] != te.call('GET', '/profile')[1]['id']) if False else None
_, ad_subs = ad.call('GET', '/admin/subjects')
foreign = next(x for x in ad_subs if x['teacher'] != 'Rustam Qodirov')
check("boshqa o'qituvchi fanini ko'ra olmaydi → 404", te.call('GET', f"/teacher/subjects/{foreign['id']}")[0] == 404)
check("boshqa o'qituvchi faniga baho qo'ya olmaydi → 404", te.call('PUT', f"/teacher/subjects/{foreign['id']}/grades", {'grades': []})[0] == 404)

print("5. Bahoga e'tiroz")
s, r = st.call('POST', '/student/appeals', {'enrollment_id': w['enrollment_id'], 'reason': 'qisqa'})
check('qisqa sabab → 400', s == 400)
s, a = st.call('POST', '/student/appeals', {'enrollment_id': w['enrollment_id'], 'reason': 'Yakuniy loyiha ballari to\'liq hisoblanmagan'})
check("e'tiroz yuborildi", s == 200 and a['status'] == 'pending', a)
check("ikkinchi ochiq e'tiroz → 409", st.call('POST', '/student/appeals', {'enrollment_id': w['enrollment_id'], 'reason': 'Yana bir marta tekshiring iltimos'})[0] == 409)
s, r = te.call('PUT', f"/teacher/subjects/{web211['id']}/grades", {'grades': [{'enrollment_id': me['enrollment_id'], 'score': 99}]})
check("ochiq e'tiroz bor bahoni jadvaldan o'zgartirib bo'lmaydi → 409", s == 409)
check("rad etish sababsiz → 400", te.call('POST', f"/teacher/appeals/{a['id']}", {'action': 'reject', 'reply': ''})[0] == 400)
s, r = te.call('POST', f"/teacher/appeals/{a['id']}", {'action': 'accept', 'new_score': 88, 'reply': 'Loyiha qayta baholandi'})
check("e'tiroz qabul qilindi", s == 200 and r['status'] == 'accepted' and r['new_score'] == 88)
check("qayta ko'rib chiqib bo'lmaydi → 409", te.call('POST', f"/teacher/appeals/{a['id']}", {'action': 'reject', 'reply': 'xato xato'})[0] == 409)
s, h3 = st.call('GET', '/student/grades')
w3 = next(x for s_ in h3['semesters'] for x in s_['subjects'] if x['enrollment_id'] == w['enrollment_id'])
check('yangi ball 88 (A-)', w3['score'] == 88 and w3['letter'] == 'A-')
s, a2 = st.call('POST', '/student/appeals', {'enrollment_id': w['enrollment_id'], 'reason': 'Ikkinchi marta tekshirish so\'rovi'})
check("ikkinchi e'tiroz (jami 2 ta) mumkin", s == 200)
te.call('POST', f"/teacher/appeals/{a2['id']}", {'action': 'reject', 'reply': 'Ball to\'g\'ri qo\'yilgan'})
check("uchinchi e'tiroz → 409", st.call('POST', '/student/appeals', {'enrollment_id': w['enrollment_id'], 'reason': 'Uchinchi marta tekshirish so\'rovi'})[0] == 409)
nog = next(x for x in cur2['subjects'] if x['score'] is None)
check("baholanmagan fanga e'tiroz → 400", st.call('POST', '/student/appeals', {'enrollment_id': nog['enrollment_id'], 'reason': 'Hali baho yo\'q lekin baribir'})[0] == 400)

print("6. Ro'yxatdan o'tish")
groups = anon.call('GET', '/groups')[1]
lg = 'yangi%d@talaba.uz' % random.randint(1000, 99999)
new = Client(); s, r = new.call('POST', '/auth/register', {'full_name': 'Yangi Talaba', 'login': lg, 'password': 'sinov123', 'group_id': groups[1]['id']})
check("email login bilan ro'yxatdan o'tish", s == 200 and r['user']['role'] == 'student' and r['user']['group_name'] == groups[1]['name'], r)
s, h = new.call('GET', '/student/home')
check("guruhning joriy fanlariga yozildi, GPA hali yo'q", s == 200 and h['cumulative']['gpa'] is None and len(h['semesters']) == 1 and len(h['semesters'][0]['subjects']) == 5)
check('shu login bilan qayta → 409', Client().call('POST', '/auth/register', {'full_name': 'Boshqa Odam', 'login': lg, 'password': 'sinov123', 'group_id': groups[0]['id']})[0] == 409)
check('guruhsiz → 400', Client().call('POST', '/auth/register', {'full_name': 'Boshqa Odam', 'login': lg + 'x', 'password': 'sinov123'})[0] == 400)
check("o'qituvchi bo'lib ro'yxatdan o'tib bo'lmaydi", Client().call('POST', '/auth/register', {'full_name': 'Soxta Ustoz', 'login': lg + 'y', 'password': 'sinov123', 'group_id': groups[0]['id'], 'role': 'teacher'})[1]['user']['role'] == 'student')

print('7. Admin: fan, shkala, semestr')
s, stt = ad.call('GET', '/admin/stats')
check('statistika', s == 200 and stt['students'] >= 25 and sum(stt['distribution'].values()) >= 24 and len(stt['groups']) == 3)
cur_sem = next(x for x in ad.call('GET', '/semesters')[1] if x['is_current'])
tid = next(u['id'] for u in ad.call('GET', '/admin/users?role=teacher')[1] if u['login'] == 'oqituvchi')
s, ns = ad.call('POST', '/admin/subjects', {'code': 'CS299', 'name': 'Sinov fani', 'credits': 3, 'semester_id': cur_sem['id'], 'group_id': groups[1]['id'], 'teacher_id': tid})
check("fan qo'shildi, guruh talabalari yozildi (8 + yangi)", s == 200 and ns['students'] == 9, ns)
check('xuddi shu kod, guruh, semestr → 409', ad.call('POST', '/admin/subjects', {'code': 'CS299', 'name': 'Sinov fani', 'credits': 3, 'semester_id': cur_sem['id'], 'group_id': groups[1]['id']})[0] == 409)
check("yangi talaba ham yangi fanni ko'radi", len(new.call('GET', '/student/home')[1]['semesters'][0]['subjects']) == 6)
check("baholanmagan fanni o'chirish", ad.call('DELETE', f"/admin/subjects/{ns['id']}")[0] == 200)
check("baholangan fanni o'chirib bo'lmaydi → 400", ad.call('DELETE', f"/admin/subjects/{web211['id']}")[0] == 400)
bad = [{'letter': 'A', 'min_score': 90, 'points': 4}, {'letter': 'B', 'min_score': 70, 'points': 4.5}, {'letter': 'F', 'min_score': 0, 'points': 0}]
check('ochko > 4 → 400', ad.call('PUT', '/admin/scale', {'items': bad})[0] == 400)
bad2 = [{'letter': 'A', 'min_score': 90, 'points': 3}, {'letter': 'B', 'min_score': 70, 'points': 3.5}, {'letter': 'F', 'min_score': 0, 'points': 0}]
check("ball kamayganda ochko oshsa → 400", ad.call('PUT', '/admin/scale', {'items': bad2})[0] == 400)
bad3 = [{'letter': 'A', 'min_score': 90, 'points': 4}, {'letter': 'B', 'min_score': 50, 'points': 2}]
check("0 dan boshlanmasa → 400", ad.call('PUT', '/admin/scale', {'items': bad3})[0] == 400)
simple = [{'letter': 'A', 'min_score': 86, 'points': 4}, {'letter': 'B', 'min_score': 71, 'points': 3}, {'letter': 'C', 'min_score': 56, 'points': 2}, {'letter': 'F', 'min_score': 0, 'points': 0}]
s, r = ad.call('PUT', '/admin/scale', {'items': simple})
check("5 ballik (86/71/56) shkala saqlandi", s == 200 and len(r['scale']) == 4)
s, h4 = st.call('GET', '/student/grades')
w4 = next(x for s_ in h4['semesters'] for x in s_['subjects'] if x['enrollment_id'] == w['enrollment_id'])
check('GPA yangi shkala bo\'yicha qayta hisoblandi (88 → A, 4.00)', w4['letter'] == 'A' and w4['points'] == 4)
default = [{'letter': l, 'min_score': m, 'points': p} for (m, p), l in zip(SCALE, ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F'])]
check('standart shkala qaytarildi', ad.call('PUT', '/admin/scale', {'items': default})[0] == 200)
check("ochiq e'tirozli semestrni yopib bo'lmaydi → 400", ad.call('PUT', f"/admin/semesters/{[x for x in ad.call('GET', '/semesters')[1] if x['ord'] == 3][0]['id']}", {'locked': True})[0] == 400)
check("joriy semestrda ochiq e'tiroz bor → yopib bo'lmaydi", ad.call('PUT', f"/admin/semesters/{cur_sem['id']}", {'locked': True})[0] == 400)
for ap in te.call('GET', '/teacher/appeals')[1]:
    if ap['status'] == 'pending' and ap['subject'] == 'Veb dasturlash':
        te.call('POST', f"/teacher/appeals/{ap['id']}", {'action': 'reject', 'reply': 'Ball mezonlarga mos'})
s, r = ad.call('PUT', f"/admin/semesters/{cur_sem['id']}", {'locked': True})
check('e\'tiroz hal qilingach joriy semestr yopildi', s == 200 and r['locked'] == 1)
check("yopilgan semestrda baho o'zgarmaydi → 400", te.call('PUT', f"/teacher/subjects/{web211['id']}/grades", {'grades': [{'enrollment_id': rows[0]['enrollment_id'], 'score': 50}]})[0] == 400)
ad.call('PUT', f"/admin/semesters/{cur_sem['id']}", {'locked': False})

print('8. Admin: foydalanuvchilar')
s, t2 = ad.call('POST', '/admin/users', {'role': 'teacher', 'login': 'ustoz%d' % random.randint(1000, 99999), 'password': 'ustoz123', 'full_name': 'Yangi Ustoz', 'department': 'Fizika'})
check("o'qituvchi qo'shildi", s == 200 and t2['role'] == 'teacher')
s, r = ad.call('PUT', f"/admin/users/{t2['id']}", {'active': False})
check('bloklandi', s == 200 and r['active'] == 0)
check('bloklangan kira olmaydi → 403', login(t2['login'], 'ustoz123')[1] == 403)
check("joriy fanlari bor o'qituvchini bloklab bo'lmaydi → 400", ad.call('PUT', f'/admin/users/{tid}', {'active': False})[0] == 400)
me_id = ad.call('GET', '/profile')[1]['id']
check("admin o'zini bloklay olmaydi → 400", ad.call('PUT', f'/admin/users/{me_id}', {'active': False})[0] == 400)
nid = new.call('GET', '/profile')[1]['id']
s, r = ad.call('PUT', f'/admin/users/{nid}', {'group_id': groups[2]['id']})
check("talaba boshqa guruhga o'tkazildi, fanlar yangilandi", s == 200 and r['group_name'] == groups[2]['name']
      and all(x['code'] != 'CS299' for x in new.call('GET', '/student/home')[1]['semesters'][0]['subjects']))
check('jurnalda amallar yozilgan', len(ad.call('GET', '/admin/audit')[1]) > 10)

print(f'\nNatija: {ok} ta OK, {fail} ta xato')
sys.exit(1 if fail else 0)
