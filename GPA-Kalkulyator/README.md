# GPA-Kalkulyator — talaba GPA hisobi

O'qituvchi baho (0–100 ball) qo'yadi, tizim uni harf va ochkoga aylantiradi va GPA'ni o'zi hisoblaydi.
Talaba semestr va umumiy GPA'sini, guruhdagi o'rnini ko'radi, "Agar…" kalkulyatorida kelajakdagi
baholarni sinab ko'radi va bahoga e'tiroz bildiradi. Admin (o'quv bo'limi) guruhlar, fanlar,
semestrlar va baho shkalasini boshqaradi.

- **Server:** C++17 (cpp-httplib)
- **Baza:** SQLite, `data/gpa.db` fayli. Dastur birinchi marta ishga tushganda o'zi yaratiladi.
- **Oynalar:** HTML, CSS va JavaScript, `static/` papkasida
- **Dizayn:** Claude Design kanvasi — https://claude.ai/artifact/CQC5mh9A5aMTagR1xdxN9k

## Ishga tushirish (Windows)

1. Zipni papkaga chiqarib oling. Zip ichidan turib ishga tushirmang.
2. `GPA-Kalkulyator.exe` ni ikki marta bosing. Sayt brauzerda o'zi ochiladi: http://localhost:5100
3. Qora oynani yopmang: u server, yopilsa sayt ham to'xtaydi.

Windows "noma'lum dastur" deb ogohlantirsa, **More info → Run anyway** ni bosing. Bu ogohlantirish
`.exe` da raqamli imzo yo'qligi uchun chiqadi.

Port band bo'lsa: `GPA-Kalkulyator.exe --port 8080`. Sinfdagi boshqa kompyuterlar ham kirishi kerak bo'lsa: `--lan`.

## Kirish

Hamma bitta kirish oynasidan kiradi. Tizim rolni login bo'yicha o'zi aniqlab, kerakli oynani ochadi.

| Rol        | Login       | Parol            | Nimani ko'radi |
|------------|-------------|------------------|----------------|
| Talaba     | `talaba`    | `Talaba2026!`    | Umumiy va semestr GPA, guruhdagi o'rni, baholar, "Agar…" va maqsad kalkulyatori, e'tirozlar |
| O'qituvchi | `oqituvchi` | `Oqituvchi2026!` | O'z fanlari, baho kiritish jadvali, e'tirozlarni ko'rib chiqish |
| Admin      | `admin`     | `Admin2026!`     | Statistika, talabalar, o'qituvchilar, guruhlar, fanlar va semestrlar, baho shkalasi, jurnal |

Boshqa o'qituvchilar (`saidova`, `karimova`, `rahimov`, `tosheva`, `mirzayev`) ham `Oqituvchi2026!` bilan,
boshqa talabalar (`t211_2` … `t213_8`) `Talaba2026!` bilan kiradi. Yangi talaba "Ro'yxatdan o'tish"
orqali o'zi hisob ochadi (login sifatida email ham bo'ladi). O'qituvchi va admin hisobini admin yaratadi.

## GPA qanday hisoblanadi

```
GPA = Σ(ochko × kredit) ÷ Σ(kredit)        — faqat baholangan fanlar bo'yicha
```

| Harf | Ball   | Ochko | | Harf | Ball   | Ochko |
|------|--------|-------|-|------|--------|-------|
| A    | 90–100 | 4.00  | | C+   | 65–69  | 2.33  |
| A-   | 85–89  | 3.67  | | C    | 60–64  | 2.00  |
| B+   | 80–84  | 3.33  | | C-   | 55–59  | 1.67  |
| B    | 75–79  | 3.00  | | D    | 50–54  | 1.00  |
| B-   | 70–74  | 2.67  | | F    | 0–49   | 0.00  |

- Shkalani admin o'zgartira oladi (masalan, 86/71/56 lik 5 ballik tizim). O'zgarganda hamma GPA qayta hisoblanadi.
- **F** ham GPA'ga kiradi (0 ochko), lekin kredit "o'zlashtirilgan" hisoblanmaydi.
- **Semestr GPA** — shu semestr fanlari bo'yicha, **umumiy GPA** — barcha semestrlar bo'yicha.
- **Maqsad kalkulyatori:** `kerakli ochko = (maqsad × (baholangan + qolgan kredit) − to'plangan ochko) ÷ qolgan kredit`.
  Natija eng past yetarli harf bilan beriladi (masalan, "kamida B+, 80+ ball"). 4.00 dan oshsa — "imkonsiz",
  0 dan kam bo'lsa — "maqsadga allaqachon yetgansiz".

## Asosiy qoidalar

- **Baho faqat o'z faniga.** O'qituvchi faqat o'ziga biriktirilgan fanni ko'radi va baholaydi. Jadvalda bir nechta
  ballni yozib, bir tugma bilan saqlaydi. Har o'zgargan baho uchun talabaga xabar boradi.
- **Fan qo'shilganda** guruhning barcha talabalari unga avtomatik yoziladi. Yangi talaba ro'yxatdan o'tganda
  guruhining joriy va keyingi semestr fanlariga yoziladi.
- **E'tiroz:** talaba baholangan fan bo'yicha sabab yozib e'tiroz bildiradi (bir vaqtda bittasi, bir fanga ko'pi bilan 2 ta).
  O'qituvchi qabul qilsa — yangi ball qo'yadi, rad etsa — sabab yozishi shart. Ochiq e'tirozli bahoni
  oddiy jadvaldan o'zgartirib bo'lmaydi.
- **Semestrni yopish:** admin semestrni yopsa, baholar, kreditlar o'zgarmaydi va e'tiroz qabul qilinmaydi.
  Ochiq e'tiroz bor semestrni yopib bo'lmaydi.
- **Guruh almashtirish:** talaba boshqa guruhga o'tkazilsa, eski guruhning baholanmagan fanlaridan chiqariladi,
  qo'yilgan baholari saqlanadi.
- Joriy semestr fanlari bor o'qituvchini, o'zini va oxirgi adminni bloklab bo'lmaydi.
- Parollar PBKDF2-SHA256 bilan xeshlanadi, sessiya HttpOnly cookie'da. 5 marta xato parol — 5 daqiqa kutish.
  Har muhim amal jurnalga yoziladi.

## Haqiqiy foydalanishdan oldin

Ichidagi ismlar va baholar namuna uchun o'ylab topilgan. Toza baza bilan boshlash uchun:

```
GPA-Kalkulyator.exe --toza
```

Eski baza `data/` papkasida zaxiraga olinadi, faqat admin qoladi va uning yangi paroli oynada chiqadi.

## Testlar

Server ishlab turganda (yangi namunaviy baza bilan):

```
python tests/api_test.py http://localhost:5100
```

74 ta tekshiruv: rollar, GPA formulasi, maqsad kalkulyatori, baho qo'yish, e'tirozlar, ro'yxatdan o'tish,
shkala va semestr qoidalari, foydalanuvchilarni boshqarish.

## Kodni o'zgartirsangiz

- Windows: MSYS2 o'rnating (https://www.msys2.org), UCRT64 oynasida `pacman -S mingw-w64-ucrt-x86_64-gcc`,
  so'ng `build.bat` ni ishga tushiring.
- Linux / macOS: `./build.sh`

| Fayl | Vazifasi |
|------|----------|
| `src/gpa.cpp` | GPA, shkala, guruhdagi o'rin, maqsad kalkulyatori |
| `src/api_student.cpp` | Talaba API |
| `src/api_teacher.cpp` | O'qituvchi API: baho kiritish, e'tirozlar |
| `src/api_admin.cpp` | Admin API: foydalanuvchilar, guruhlar, fanlar, semestrlar, shkala |
| `src/api_auth.cpp`, `src/common.cpp` | Kirish, sessiya, himoya, profil |
| `src/seed.cpp` | Namunaviy ma'lumotlar |
| `sql/schema.sql` | Baza jadvallari |
| `static/js/app.js` | Barcha oynalar (talaba, o'qituvchi, admin) |
| `static/css/app.css` | Dizayn |
