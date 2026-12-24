// Kirish, ro'yxatdan o'tish va chiqish. Rol login orqali aniqlanadi: bitta kirish oynasi hamma uchun.
#include <chrono>
#include <map>

#include "app.hpp"
#include "crypto.hpp"

namespace {
constexpr int SESSION_DAYS = 7;

// Parolni taxmin qilishga qarshi: 5 marta xato → 5 daqiqa kutish
struct Attempts { int fails = 0; std::chrono::steady_clock::time_point until{}; };
std::map<std::string, Attempts> g_attempts;

void start_session(DB& db, Res& res, long long uid) {
    std::string token = crypto::random_hex(32);
    db.exec("DELETE FROM sessions WHERE expires_at<?", {now_str()});
    db.exec("INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)", {crypto::sha256_hex(token), uid, add_days_now(SESSION_DAYS)});
    res.set_header("Set-Cookie", "sid=" + token + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + std::to_string(SESSION_DAYS * 86400));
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
        json u = db.one("SELECT id, pass_hash, active FROM users WHERE login=?", {login});
        if (u.is_null() || !crypto::verify_password(pass, u["pass_hash"])) {
            if (++at.fails >= 5) { at.fails = 0; at.until = now + std::chrono::minutes(5); }
            fail(401, "Login yoki parol noto'g'ri");
        }
        g_attempts.erase(key);
        if (u["active"] == 0) fail(403, "Hisobingiz bloklangan. O'quv bo'limiga murojaat qiling.");
        long long id = u["id"];
        start_session(db, res, id);
        audit(db, id, "login", "Tizimga kirdi");
        return json{{"user", public_user(db, id)}};
    });

    // Faqat talabalar o'zi ro'yxatdan o'tadi; o'qituvchi va adminni admin qo'shadi
    app.route("POST", "/api/auth/register", Access::Public, [&](const Req& r, Res& res, const User&) {
        json b = body(r);
        std::string name = str(b, "full_name", 120), login = str(b, "login", 64), pass = str(b, "password", 200);
        long long gid = num(b, "group_id", 0);
        if (name.size() < 5 || name.find(' ') == std::string::npos) fail(400, "Ism va familiyangizni to'liq yozing");
        if (!valid_login(login)) fail(400, "Login 3–64 belgi: lotin harflari, raqam, nuqta, @, - yoki _ (email ham bo'ladi)");
        if (pass.size() < 6) fail(400, "Parol kamida 6 belgidan iborat bo'lsin");
        if (!db.scalar("SELECT COUNT(*) FROM groups WHERE id=?", {gid})) fail(400, "Guruhingizni tanlang");
        if (db.scalar("SELECT COUNT(*) FROM users WHERE login=?", {login})) fail(409, "Bu login band, boshqasini tanlang");
        db.exec("INSERT INTO users(role,login,pass_hash,full_name,group_id) VALUES('student',?,?,?,?)",
                {login, crypto::hash_password(pass), name, gid});
        long long id = db.last_id();
        enroll_student_in_group(db, id, gid);
        start_session(db, res, id);
        audit(db, id, "register", "Yangi talaba ro'yxatdan o'tdi");
        notify(db, id, "Xush kelibsiz! Guruhingiz fanlari ro'yxatingizga qo'shildi. Baholar o'qituvchi kiritgach shu yerda ko'rinadi.", "good");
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
