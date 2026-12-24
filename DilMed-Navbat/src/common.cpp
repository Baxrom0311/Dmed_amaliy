// Umumiy yordamchilar, marshrutlarni himoyalash va hammaga ochiq API (shifoxonalar, shifokorlar, profil, tablo).
#include <algorithm>
#include <ctime>
#include <iostream>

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
    if (it == b.end()) return def;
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

// ======================= Sana va vaqt =======================
static std::tm local_now() {
    std::time_t t = std::time(nullptr);
    std::tm tm{};
#ifdef _WIN32
    localtime_s(&tm, &t);
#else
    localtime_r(&t, &tm);
#endif
    return tm;
}

std::string today() {
    std::tm tm = local_now();
    char b[16];
    std::strftime(b, sizeof b, "%Y-%m-%d", &tm);
    return b;
}

std::string now_str() {
    std::tm tm = local_now();
    char b[32];
    std::strftime(b, sizeof b, "%Y-%m-%d %H:%M:%S", &tm);
    return b;
}

int now_minutes() {
    std::tm tm = local_now();
    return tm.tm_hour * 60 + tm.tm_min;
}

// Grigorian kalendar: kunlar soni <-> sana (Howard Hinnant algoritmi)
static long days_from_civil(int y, unsigned m, unsigned d) {
    y -= m <= 2;
    const long era = (y >= 0 ? y : y - 399) / 400;
    const unsigned yoe = (unsigned)(y - era * 400);
    const unsigned doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
    const unsigned doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    return era * 146097 + (long)doe - 719468;
}
static void civil_from_days(long z, int& y, unsigned& m, unsigned& d) {
    z += 719468;
    const long era = (z >= 0 ? z : z - 146096) / 146097;
    const unsigned doe = (unsigned)(z - era * 146097);
    const unsigned yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    y = (int)yoe + (int)era * 400;
    const unsigned doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    const unsigned mp = (5 * doy + 2) / 153;
    d = doy - (153 * mp + 2) / 5 + 1;
    m = mp + (mp < 10 ? 3 : -9);
    y += m <= 2;
}

bool valid_date(const std::string& s) {
    if (s.size() != 10 || s[4] != '-' || s[7] != '-') return false;
    for (int i : {0, 1, 2, 3, 5, 6, 8, 9})
        if (!std::isdigit((unsigned char)s[i])) return false;
    int y = std::stoi(s.substr(0, 4));
    unsigned m = (unsigned)std::stoi(s.substr(5, 2)), d = (unsigned)std::stoi(s.substr(8, 2));
    if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return false;
    int y2; unsigned m2, d2;
    civil_from_days(days_from_civil(y, m, d), y2, m2, d2);
    return m2 == m && d2 == d;
}

std::string add_days(const std::string& ymd, int n) {
    int y = std::stoi(ymd.substr(0, 4));
    unsigned m = (unsigned)std::stoi(ymd.substr(5, 2)), d = (unsigned)std::stoi(ymd.substr(8, 2));
    civil_from_days(days_from_civil(y, m, d) + n, y, m, d);
    char b[16];
    std::snprintf(b, sizeof b, "%04d-%02u-%02u", y, m, d);
    return b;
}

int weekday(const std::string& ymd) {
    long z = days_from_civil(std::stoi(ymd.substr(0, 4)), (unsigned)std::stoi(ymd.substr(5, 2)), (unsigned)std::stoi(ymd.substr(8, 2)));
    long w = (z + 4) % 7;  // 1970-01-01 payshanba edi; 0 = yakshanba
    if (w < 0) w += 7;
    return w == 0 ? 7 : (int)w;
}

int to_min(const std::string& t) {
    if (t.size() != 5 || t[2] != ':' || !std::isdigit((unsigned char)t[0]) || !std::isdigit((unsigned char)t[1]) ||
        !std::isdigit((unsigned char)t[3]) || !std::isdigit((unsigned char)t[4]))
        return -1;
    int h = std::stoi(t.substr(0, 2)), m = std::stoi(t.substr(3, 2));
    if (h > 23 || m > 59) return -1;
    return h * 60 + m;
}

std::string from_min(int m) {
    char b[16];
    std::snprintf(b, sizeof b, "%02d:%02d", m / 60, m % 60);
    return b;
}

// ======================= Umumiy amallar =======================
void notify(DB& db, long long uid, const std::string& text, const std::string& kind) {
    db.exec("INSERT INTO notifications(user_id,text,kind) VALUES(?,?,?)", {uid, text, kind});
}

void audit(DB& db, long long uid, const std::string& action, const std::string& details) {
    db.exec("INSERT INTO audit_log(user_id,action,details) VALUES(?,?,?)", {uid ? json(uid) : json(nullptr), action, details});
}

json public_user(DB& db, long long id) {
    json u = db.one(
        "SELECT u.id,u.role,u.login,u.full_name,u.phone,u.birth_date,u.gender,u.address,u.blood_type,u.allergies,u.chronic,u.active,u.created_at,"
        " d.specialty,d.room,dp.name AS department "
        "FROM users u LEFT JOIN doctors d ON d.user_id=u.id LEFT JOIN departments dp ON dp.id=d.department_id WHERE u.id=?",
        {id});
    if (u.is_null()) fail(404, "Foydalanuvchi topilmadi");
    if (u["role"] != "doctor") { u.erase("specialty"); u.erase("room"); u.erase("department"); }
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
            auto_rules(db);
            User u;
            bool logged = current_user(db, req, u);
            if (acc != Access::Public) {
                if (!logged) fail(401, "Avval tizimga kiring");
                if ((acc == Access::Patient && u.role != "patient") || (acc == Access::Doctor && u.role != "doctor") ||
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
        } catch (const DbConstraint& e) {
            if (in_tx) db.script("ROLLBACK");
            send(409, {{"error", "Bu ma'lumot allaqachon mavjud yoki band (masalan, login yoki vaqt)."}});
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

// ======================= Hammaga ochiq va umumiy API =======================
static long long id_of(const Req& r, int i = 1) { return std::stoll(r.matches[i].str()); }

void register_common(App& app) {
    DB& db = app.db;

    app.route("GET", "/api/hospitals", Access::AnyUser, [&](const Req&, Res&, const User&) {
        return db.query(
            "SELECT h.*, (SELECT COUNT(*) FROM departments d WHERE d.hospital_id=h.id) AS departments,"
            " (SELECT COUNT(*) FROM doctors x JOIN departments d ON d.id=x.department_id JOIN users u ON u.id=x.user_id"
            "  WHERE d.hospital_id=h.id AND u.active=1) AS doctors FROM hospitals h ORDER BY h.id");
    });

    app.route("GET", "/api/departments", Access::AnyUser, [&](const Req&, Res&, const User&) {
        return db.query(
            "SELECT d.*, h.name AS hospital, (SELECT COUNT(*) FROM doctors x JOIN users u ON u.id=x.user_id"
            " WHERE x.department_id=d.id AND u.active=1) AS doctors FROM departments d JOIN hospitals h ON h.id=d.hospital_id"
            " ORDER BY d.hospital_id, d.id");
    });

    app.route("GET", "/api/doctors", Access::AnyUser, [&](const Req&, Res&, const User&) {
        return db.query(std::string(DOCTOR_SELECT) + " WHERE u.active=1 ORDER BY dp.hospital_id, d.department_id, u.full_name");
    });

    app.route("GET", R"(/api/doctors/(\d+))", Access::AnyUser, [&](const Req& r, Res&, const User&) {
        json d = doctor_card(db, id_of(r));
        json s = doctor_schedule(db, d["id"]);
        d["schedule"] = s["days"];
        d["day_offs"] = s["day_offs"];
        d["today"] = today();
        return d;
    });

    app.route("GET", R"(/api/doctors/(\d+)/slots)", Access::AnyUser, [&](const Req& r, Res&, const User&) {
        std::string date = r.get_param_value("date");
        if (!valid_date(date)) fail(400, "Sana noto'g'ri");
        doctor_card(db, id_of(r));  // mavjudligini tekshirish
        return free_slots(db, id_of(r), date);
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
        std::string name = str(b, "full_name", 120), phone = str(b, "phone", 40);
        if (name.size() < 3) fail(400, "Ismni to'liq yozing");
        db.exec("UPDATE users SET full_name=?, phone=? WHERE id=?", {name, phone, u.id});
        if (u.role == "patient") {
            std::string bd = str(b, "birth_date", 10), g = str(b, "gender", 10);
            if (!bd.empty() && (!valid_date(bd) || bd > today())) fail(400, "Tug'ilgan sana noto'g'ri");
            if (!g.empty() && g != "ayol" && g != "erkak") fail(400, "Jins noto'g'ri");
            db.exec("UPDATE users SET birth_date=?, gender=?, address=?, blood_type=?, allergies=?, chronic=? WHERE id=?",
                    {bd, g, str(b, "address", 200), str(b, "blood_type", 20), str(b, "allergies", 300), str(b, "chronic", 300), u.id});
        }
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

    // ---- Kutish zali tablosi: faqat chipta raqamlari, ism ko'rsatilmaydi ----
    app.route("GET", R"(/api/board(?:/(\d+))?)", Access::Public, [&](const Req& r, Res&, const User&) {
        json h = r.matches[1].matched ? db.one("SELECT * FROM hospitals WHERE id=?", {id_of(r)})
                                      : db.one("SELECT * FROM hospitals ORDER BY id LIMIT 1");
        if (h.is_null()) fail(404, "Shifoxona topilmadi");
        json rooms = json::array();
        std::string t = today();
        for (auto& d : db.query("SELECT u.id,u.full_name,d.specialty,d.room FROM doctors d JOIN users u ON u.id=d.user_id"
                                " JOIN departments dp ON dp.id=d.department_id WHERE dp.hospital_id=? AND u.active=1 ORDER BY d.room",
                                {h["id"]})) {
            json cur = db.one("SELECT ticket FROM appointments WHERE doctor_id=? AND date=? AND status='in_progress'", {d["id"], t});
            json next = json::array();
            for (auto& a : db.query("SELECT ticket FROM appointments WHERE doctor_id=? AND date=? AND status='confirmed' ORDER BY time LIMIT 4",
                                    {d["id"], t}))
                next.push_back(a["ticket"]);
            rooms.push_back({{"doctor", d["full_name"]}, {"specialty", d["specialty"]}, {"room", d["room"]},
                             {"current", cur.is_null() ? json(nullptr) : cur["ticket"]}, {"next", next}});
        }
        return json{{"hospital", h}, {"rooms", rooms}};
    });
}
