// Kirish, ro'yxatdan o'tish va chiqish. Rol login orqali aniqlanadi: bitta kirish oynasi hamma uchun.
#include <chrono>
#include <map>
#include <regex>

#include "app.hpp"
#include "crypto.hpp"

namespace {
constexpr int SESSION_DAYS = 7;

// Parolni taxmin qilishga qarshi: 5 marta xato → 5 daqiqa kutish
struct Attempts { int fails = 0; std::chrono::steady_clock::time_point until{}; };
std::map<std::string, Attempts> g_attempts;

std::string start_session(DB& db, Res& res, long long uid) {
    std::string token = crypto::random_hex(32);
    db.exec("DELETE FROM sessions WHERE expires_at<?", {now_str()});
    db.exec("INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)",
            {crypto::sha256_hex(token), uid, add_days(today(), SESSION_DAYS) + " 23:59:59"});
    res.set_header("Set-Cookie", "sid=" + token + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + std::to_string(SESSION_DAYS * 86400));
    return token;
}
}  // namespace

void register_auth(App& app) {
    DB& db = app.db;

    app.route("POST", "/api/auth/login", Access::Public, [&](const Req& r, Res& res, const User&) {
        json b = body(r);
        std::string login = str(b, "login", 64), pass = str(b, "password", 200);
        if (login.empty() || pass.empty()) fail(400, "Login va parolni kiriting");
        std::string key = login;
        for (auto& c : key) c = (char)std::tolower((unsigned char)c);
        auto now = std::chrono::steady_clock::now();
        auto& at = g_attempts[key];
        if (at.until > now) {
            auto sec = std::chrono::duration_cast<std::chrono::seconds>(at.until - now).count();
            fail(429, "Ko'p marta noto'g'ri urinildi. " + std::to_string(sec / 60 + 1) + " daqiqadan keyin qayta urining.");
        }
        json u = db.one("SELECT id, pass_hash, active, full_name FROM users WHERE login=?", {login});
        if (u.is_null() || !crypto::verify_password(pass, u["pass_hash"])) {
            if (++at.fails >= 5) { at.fails = 0; at.until = now + std::chrono::minutes(5); }
            fail(401, "Login yoki parol noto'g'ri");
        }
        g_attempts.erase(key);
        if (u["active"] == 0) fail(403, "Hisobingiz bloklangan. Shifoxona ma'muriyatiga murojaat qiling.");
        long long id = u["id"];
        start_session(db, res, id);
        audit(db, id, "login", "Tizimga kirdi");
        return json{{"user", public_user(db, id)}};
    });

    app.route("POST", "/api/auth/register", Access::Public, [&](const Req& r, Res& res, const User&) {
        json b = body(r);
        std::string name = str(b, "full_name", 120), login = str(b, "login", 64), pass = str(b, "password", 200);
        std::string phone = str(b, "phone", 40), bd = str(b, "birth_date", 10), g = str(b, "gender", 10);
        if (name.size() < 3) fail(400, "Ism-familiyangizni to'liq yozing");
        if (!std::regex_match(login, std::regex("^[A-Za-z0-9_.]{3,32}$")))
            fail(400, "Login 3–32 belgi: lotin harflari, raqam, nuqta yoki pastki chiziq");
        if (pass.size() < 6) fail(400, "Parol kamida 6 belgidan iborat bo'lsin");
        if (phone.size() < 7) fail(400, "Telefon raqamini kiriting");
        if (!valid_date(bd) || bd > today()) fail(400, "Tug'ilgan sanani to'g'ri kiriting");
        if (g != "ayol" && g != "erkak") g = "";
        if (db.scalar("SELECT COUNT(*) FROM users WHERE login=?", {login})) fail(409, "Bu login band, boshqasini tanlang");
        db.exec("INSERT INTO users(role,login,pass_hash,full_name,phone,birth_date,gender) VALUES('patient',?,?,?,?,?,?)",
                {login, crypto::hash_password(pass), name, phone, bd, g});
        long long id = db.last_id();
        start_session(db, res, id);
        audit(db, id, "register", "Yangi bemor ro'yxatdan o'tdi");
        notify(db, id, "DilMed-Navbat'ga xush kelibsiz! Profilingizda qon guruhi va allergiyani to'ldirib qo'ying.", "good");
        return json{{"user", public_user(db, id)}};
    });

    app.route("POST", "/api/auth/logout", Access::Public, [&](const Req& r, Res& res, const User& u) {
        std::string c = r.get_header_value("Cookie");
        auto p = c.find("sid=");
        if (p != std::string::npos) db.exec("DELETE FROM sessions WHERE token=?", {crypto::sha256_hex(c.substr(p + 4, 64))});
        res.set_header("Set-Cookie", "sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
        if (u.id) audit(db, u.id, "logout", "Tizimdan chiqdi");
        return json{{"ok", true}};
    });

    // Kirmagan bo'lsa ham 200 qaytadi: {"user": null} — brauzer kirish oynasini ko'rsatadi
    app.route("GET", "/api/auth/me", Access::Public, [&](const Req&, Res&, const User& u) {
        return json{{"user", u.id ? public_user(db, u.id) : json(nullptr)}};
    });
}
