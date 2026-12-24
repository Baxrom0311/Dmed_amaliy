# DilMed-Navbat — shifoxonalar uchun elektron navbat tizimi

Bemor uydan turib shifokorga navbat oladi va navbati qachon kelishini jonli kuzatadi.
Shifokor so'rovlarni tasdiqlaydi, ish vaqtini boshqaradi va qabuldan so'ng xulosa yozadi.
Admin shifokorlar, foydalanuvchilar va bo'limlarni boshqaradi.

- **Server:** C++17 (cpp-httplib)
- **Baza:** SQLite, `data/dilmed.db` fayli. Dastur birinchi marta ishga tushganda o'zi yaratiladi.
- **Oynalar:** HTML, CSS va JavaScript, `static/` papkasida

## Ishga tushirish (Windows)

1. Zipni papkaga chiqarib oling. Zip ichidan turib ishga tushirmang.
2. `DilMed-Navbat.exe` ni ikki marta bosing. Sayt brauzerda o'zi ochiladi: http://localhost:5000
3. Qora oynani yopmang: u server, yopilsa sayt ham to'xtaydi.

Windows "noma'lum dastur" deb ogohlantirsa, **More info → Run anyway** ni bosing. Bu ogohlantirish
`.exe` da raqamli imzo yo'qligi uchun chiqadi.

## Kirish

Hamma bitta kirish oynasidan kiradi. Tizim rolni login bo'yicha o'zi aniqlab, kerakli oynani ochadi.

| Rol      | Login      | Parol           | Nimani ko'radi |
|----------|------------|-----------------|----------------|
| Bemor    | `bemor`    | `Bemor2026!`    | O'z chiptasi va navbati, shifokorlar, navbat olish va bekor qilish, profil, kasallik tarixi |
| Shifokor | `shifokor` | `Shifokor2026!` | Bugungi qabul, so'rovlar (tasdiqlash yoki rad etish), ish vaqti, bemorlar kartasi |
| Admin    | `admin`    | `Admin2026!`    | Statistika, shifokorlar, foydalanuvchilar, shifoxona va bo'limlar, navbatlar, amallar jurnali |

Boshqa shifokorlar (`karimov`, `yusupova`, `toshmatov`, `aliyeva`, `ergashev`, `saidova`, `qodirova`)
ham `Shifokor2026!` paroli bilan kiradi. Yangi bemor "Ro'yxatdan o'tish" orqali o'zi hisob ochadi.

## Asosiy qoidalar

- **Chipta faqat bemorda ko'rinadi.** Shifokor va admin o'z ish oynasiga kiradi.
- **Chipta raqami** qabul vaqtining tartib raqami. Masalan, shifokor 08:00 dan 15 daqiqalik qabul qilsa,
  11:15 dagi chipta `014` bo'ladi.
- **Navbat olish:** bemor kun va vaqtni tanlaydi, chipta "tasdiq kutilmoqda" holatida bo'ladi.
  Shifokor tasdiqlaydi yoki sababini yozib rad etadi (javob bermasa, quyidagi avtomatik qoida ishlaydi).
- **Bekor qilish:** tasdiqlanmagan navbat darhol bekor bo'ladi. Tasdiqlanganini bekor qilish uchun bemor sabab
  yozadi, shifokor rozi bo'ladi yoki o'z sababini ko'rsatib rad etadi. Rad etilsa, navbat kuchda qoladi.
- **Shifokor javob bermasa:** qabulga 1 soat qolganda javobsiz yangi navbat avtomatik tasdiqlanadi,
  javobsiz bekor qilish so'rovi esa avtomatik qabul qilinadi. Bemor ham, shifokor ham xabar oladi.
  O'tgan kundan qolgan, lekin qabul qilinmagan navbat "Kelmadi" bo'ladi.
- **Kechikkan bemor:** shifokor istalgan tasdiqlangan bemorni chaqira oladi. Agar u kechikkan bemorni
  o'tkazib, keyingisini chaqirsa, kechikkan bemor ro'yxatda "Kechikdi" deb ko'rinadi va boshqa
  bemorlarning "nechta kishi qoldi" hisobiga kirmaydi. U kelganda shifokor uni chaqiradi.
- **Shifokor yozilishni yopishi mumkin.** Bunda sabab yozish shart va bemorlar shifokor kartasida shu sababni ko'radi.
- **Dam olish kuni** qo'shilsa, o'sha kundagi navbatlar bekor qilinadi va bemorlarga xabar boradi.
- **Kasallik tarixini** faqat bemorning o'zi va u yozilgan shifokor ko'radi, admin ko'rmaydi.
- **Tablo** (`/#/board/1`) kutish zalidagi televizor uchun. Unda faqat chipta raqamlari chiqadi, ismlar chiqmaydi.

## Haqiqiy foydalanishdan oldin

Ichidagi ismlar va tashxislar namuna uchun o'ylab topilgan. Toza baza bilan boshlash uchun:

```
DilMed-Navbat.exe --toza
```

Bu buyruq eski bazani `data/` ichiga zaxira qilib qo'yadi, faqat admin hisobi bor yangi baza yaratadi va admin
parolini oynada ko'rsatadi. Parolni yozib oling.

Boshqa sozlamalar:

| Buyruq | Vazifasi |
|--------|----------|
| `--port 8080` | Boshqa portda ishga tushirish |
| `--lan` | Shu tarmoqdagi boshqa kompyuterlar ham kira olsin (masalan, tablo televizori) |
| `--no-browser` | Brauzerni avtomatik ochmaslik |

Internetga chiqarish uchun server (VPS), domen va HTTPS kerak. Bu dastur HTTPS'ni o'zi qilmaydi,
uni oldiga qo'yilgan nginx yoki Caddy qiladi.

## Papkalar

```
src/            C++ server kodi
  main.cpp        ishga tushirish, sozlamalar
  common.cpp      himoya (kim qaysi API'ga kira oladi), sana-vaqt, umumiy API, tablo
  api_auth.cpp    kirish, ro'yxatdan o'tish, chiqish
  api_patient.cpp bemor: chipta, navbat olish va bekor qilish, kasallik tarixi
  api_doctor.cpp  shifokor: bugungi qabul, so'rovlar, ish vaqti, bemor kartasi
  api_admin.cpp   admin: shifokorlar, foydalanuvchilar, bo'limlar, jurnal
  navbat.cpp      navbat mantig'i: bo'sh vaqtlar, chipta raqami, "oldingizda necha kishi"
  db.cpp          SQLite bilan ishlash
  crypto.cpp      parollar (PBKDF2-SHA256) va sessiya tokenlari
  seed.cpp        namunaviy ma'lumotlar
sql/schema.sql  baza jadvallari
static/         brauzer oynalari (index.html, css/, js/, fonts/)
tests/          API sinovlari (Python)
third_party/    tayyor kutubxonalar: cpp-httplib, nlohmann/json, SQLite
```

## Kodni o'zgartirsangiz

`static/` ichidagi fayllarni o'zgartirsangiz, qayta yig'ish shart emas, brauzerda sahifani yangilash kifoya.
C++ kodni o'zgartirsangiz, dasturni qayta yig'ish kerak.

**Windows:**

1. [MSYS2](https://www.msys2.org) ni o'rnating, **MSYS2 UCRT64** oynasini oching va kompilyatorni o'rnating:
   ```
   pacman -S mingw-w64-ucrt-x86_64-gcc
   ```
2. Windows PATH sozlamasiga `C:\msys64\ucrt64\bin` ni qo'shing va terminalni (VS Code'ni) qayta oching.
3. Ochiq turgan `DilMed-Navbat.exe` ni yoping va loyiha papkasida `build.bat` ni ishga tushiring.
   Birinchi safar 2–4 daqiqa oladi.

**Linux / macOS:** `./build.sh`, so'ng `./DilMed-Navbat`

**Sinovlar:** dastur ishlab turganda `python tests/api_test.py` buyrug'ini bering. U kirish, rollar, navbat olish,
bekor qilish, tasdiqlash, xulosa va admin amallarini tekshiradi. Sinov bazaga o'z yozuvlarini qo'shadi,
shuning uchun uni namunaviy bazada ishlating.

## Xavfsizlik

- Parollar ochiq saqlanmaydi, PBKDF2-SHA256 (60 000 marta) bilan xeshlanadi.
- Sessiya HttpOnly cookie'da turadi. Bazada tokenning o'zi emas, faqat xeshi saqlanadi.
- 5 marta noto'g'ri parol kiritilsa, o'sha login 5 daqiqaga bloklanadi.
- Har bir API rolni tekshiradi: bemor boshqa bemorning ma'lumotini, shifokor o'ziga yozilmagan bemorning
  tarixini ko'ra olmaydi.
- Barcha muhim amallar jurnalga yoziladi.
