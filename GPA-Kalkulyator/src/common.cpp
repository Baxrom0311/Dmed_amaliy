// Umumiy yordamchilar, marshrutlarni himoyalash va hamma uchun API (profil, bildirishnomalar, shkala, guruhlar).
#include <algorithm>
#include <ctime>
#include <iostream>
#include <regex>

#include "app.hpp"
#include "crypto.hpp"

// ======================= JSON tana =======================
json body(const Req& r) {
    if (r.body.empty()) return json::object();
    json b = json::parse(r.body, nullptr, false);
    return b.is_object() ? b : json::object();
}

std::string str(const json& b, const char* key, size_t max_len) {
    auto it = b.find(key);
    if (it == b.end() || it->is_null()) return "";
    std::string s = it->is_string() ? it->get<std::string>() : it->dump();
    auto sp = [](unsigned char c) { return std::isspace(c); };
    s.erase(s.begin(), std::find_if_not(s.begin(), s.end(), sp));
    s.erase(std::find_if_not(s.rbegin(), s.rend(), sp).base(), s.end());
    if (s.size() > max_len) s.resize(max_len);
    return s;
}

long long num(const json& b, const char* key, long long def) {
    auto it = b.find(key);
    if (it == b.end() || it->is_null()) return def;
    if (it->is_number()) return it->get<long long>();
    if (it->is_string()) {
        try { return std::stoll(it->get<std::string>()); } catch (...) { return def; }
    }
    return def;
}

bool flag(const json& b, const char* key) {
    auto it = b.find(key);
    if (it == b.end()) return false;
    if (it->is_boolean()) return it->get<bool>();
    if (it->is_number()) return it->get<long long>() != 0;
    if (it->is_string()) return *it == "true" || *it == "1" || *it == "on";
    return false;
}

bool has(const json& b, const char* key) { return b.contains(key); }
long long id_of(const Req& r, int i) { return std::stoll(r.matches[i].str()); }

static std::tm local_tm(std::time_t t) {
    std::tm tm{};
#ifdef _WIN32
    localtime_s(&tm, &t);
#else
    localtime_r(&t, &tm);
#endif
    return tm;
}
std::string now_str() {
    std::tm tm = local_tm(std::time(nullptr));
    char b[32];
    std::strftime(b, sizeof b, "%Y-%m-%d %H:%M:%S", &tm);
    return b;
}
std::string add_days_now(int days) {
    std::tm tm = local_tm(std::time(nullptr) + (std::time_t)days * 86400);
    char b[32];
    std::strftime(b, sizeof b, "%Y-%m-%d %H:%M:%S", &tm);
    return b;
}

// Login: lotin harflari, raqam, nuqta, pastki chiziq, @ va - (email ham bo'ladi)
bool valid_login(const std::string& login) { return std::regex_match(login, std::regex("^[A-Za-z0-9_.@-]{3,64}$")); }

// ======================= Umumiy amallar =======================
void notify(DB& db, long long uid, const std::string& text, const std::string& kind) {
    db.exec("INSERT INTO notifications(user_id,text,kind) VALUES(?,?,?)", {uid, text, kind});
}

void audit(DB& db, long long uid, const std::string& action, const std::string& details) {
    db.exec("INSERT INTO audit_log(user_id,action,details) VALUES(?,?,?)", {uid ? json(uid) : json(nullptr), action, details});
}

json public_user(DB& db, long long id) {
    json u = db.one(
        "SELECT u.id,u.role,u.login,u.full_name,u.group_id,u.department,u.active,u.created_at,g.name AS group_name,g.faculty,g.year "
        "FROM users u LEFT JOIN groups g ON g.id=u.group_id WHERE u.id=?",
        {id});
    if (u.is_null()) fail(404, "Foydalanuvchi topilmadi");
    return u;
}

// ======================= Sessiya va himoya =======================
static std::string cookie_value(const Req& r, const std::string& name) {
    std::string c = r.get_header_value("Cookie");
    size_t p = 0;
    while (p < c.size()) {
        size_t e = c.find(';', p);
        if (e == std::string::npos) e = c.size();
        std::string part = c.substr(p, e - p);
        while (!part.empty() && part[0] == ' ') part.erase(0, 1);
        if (part.rfind(name + "=", 0) == 0) return part.substr(name.size() + 1);
        p = e + 1;
    }
    return "";
}

static bool current_user(DB& db, const Req& r, User& out) {
    std::string tok = cookie_value(r, "sid");
    if (tok.size() != 64) return false;
    json u = db.one(
        "SELECT u.id,u.role,u.login,u.full_name FROM sessions s JOIN users u ON u.id=s.user_id "
        "WHERE s.token=? AND s.expires_at>? AND u.active=1",
        {crypto::sha256_hex(tok), now_str()});
    if (u.is_null()) return false;
    out = {u["id"].get<long long>(), u["role"], u["login"], u["full_name"]};
    return true;
}

void App::route(const char* method, const std::string& pattern, Access acc, Handler h) {
    DB* dbp = &db;
    auto wrapped = [dbp, acc, h, method](const Req& req, Res& res) {
        DB& db = *dbp;
        std::lock_guard<std::recursive_mutex> lk(db.mtx);
        bool write = std::string(method) != "GET";
        bool in_tx = false;
        auto send = [&](int status, const json& j) {
            res.status = status;
            res.set_header("Cache-Control", "no-store");
            res.set_content(j.dump(-1, ' ', false, json::error_handler_t::replace), "application/json; charset=utf-8");
        };
        try {
            User u;
            bool logged = current_user(db, req, u);
            if (acc != Access::Public) {
                if (!logged) fail(401, "Avval tizimga kiring");
                if ((acc == Access::Student && u.role != "student") || (acc == Access::Teacher && u.role != "teacher") ||
                    (acc == Access::Admin && u.role != "admin"))
                    fail(403, "Bu bo'lim sizning rolingiz uchun emas");
            }
            if (write) { db.script("BEGIN IMMEDIATE"); in_tx = true; }
            json out = h(req, res, u);
            if (in_tx) { db.script("COMMIT"); in_tx = false; }
            send(200, out);
        } catch (const ApiError& e) {
            if (in_tx) db.script("ROLLBACK");
            send(e.status, {{"error", e.msg}});
        } catch (const DbConstraint&) {
            if (in_tx) db.script("ROLLBACK");
            send(409, {{"error", "Bu ma'lumot allaqachon mavjud (masalan, login, guruh nomi yoki fan kodi)."}});
        } catch (const std::exception& e) {
            if (in_tx) db.script("ROLLBACK");
            std::cerr << "[xato] " << req.method << " " << req.path << ": " << e.what() << std::endl;
            send(500, {{"error", "Serverda kutilmagan xatolik. Qayta urinib ko'ring."}});
        }
    };
    std::string m = method;
    if (m == "GET") svr.Get(pattern, wrapped);
    else if (m == "POST") svr.Post(pattern, wrapped);
    else if (m == "PUT") svr.Put(pattern, wrapped);
    else if (m == "DELETE") svr.Delete(pattern, wrapped);
}

// ======================= Hamma uchun API =======================
void register_common(App& app) {
    DB& db = app.db;

    // Ro'yxatdan o'tish oynasi uchun guruhlar (kirmagan ham ko'radi)
    app.route("GET", "/api/groups", Access::Public, [&](const Req&, Res&, const User&) {
        return db.query("SELECT id,name,faculty,year FROM groups ORDER BY name");
    });

    app.route("GET", "/api/scale", Access::AnyUser, [&](const Req&, Res&, const User&) {
        return json{{"scale", scale(db)}, {"max", MAX_POINTS}};
    });

    app.route("GET", "/api/semesters", Access::AnyUser, [&](const Req&, Res&, const User&) {
        return db.query("SELECT * FROM semesters ORDER BY ord");
    });

    // ---- Bildirishnomalar ----
    app.route("GET", "/api/notifications", Access::AnyUser, [&](const Req&, Res&, const User& u) {
        return db.query("SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100", {u.id});
    });
    app.route("GET", "/api/notifications/unread", Access::AnyUser, [&](const Req&, Res&, const User& u) {
        return json{{"count", db.scalar("SELECT COUNT(*) FROM notifications WHERE user_id=? AND read=0", {u.id})}};
    });
    app.route("POST", "/api/notifications/read", Access::AnyUser, [&](const Req&, Res&, const User& u) {
        db.exec("UPDATE notifications SET read=1 WHERE user_id=? AND read=0", {u.id});
        return json{{"ok", true}};
    });

    // ---- Profil ----
    app.route("GET", "/api/profile", Access::AnyUser, [&](const Req&, Res&, const User& u) { return public_user(db, u.id); });

    app.route("PUT", "/api/profile", Access::AnyUser, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        std::string name = str(b, "full_name", 120);
        if (name.size() < 3) fail(400, "Ism-familiyani to'liq yozing");
        db.exec("UPDATE users SET full_name=? WHERE id=?", {name, u.id});
        audit(db, u.id, "profile", "Profil yangilandi");
        return json{{"user", public_user(db, u.id)}};
    });

    app.route("POST", "/api/profile/password", Access::AnyUser, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        std::string old = str(b, "old", 200), nw = str(b, "new", 200);
        json row = db.one("SELECT pass_hash FROM users WHERE id=?", {u.id});
        if (!crypto::verify_password(old, row["pass_hash"])) fail(400, "Joriy parol noto'g'ri");
        if (nw.size() < 6) fail(400, "Yangi parol kamida 6 belgidan iborat bo'lsin");
        db.exec("UPDATE users SET pass_hash=? WHERE id=?", {crypto::hash_password(nw), u.id});
        audit(db, u.id, "password", "Parol o'zgartirildi");
        return json{{"ok", true}};
    });
}
