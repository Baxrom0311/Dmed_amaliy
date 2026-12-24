// Admin API: statistika, shifokor/foydalanuvchi/bo'lim boshqaruvi, navbatlar va amallar jurnali.
// Kasallik tarixi bu yerda yo'q: uni faqat bemor va unga yozilgan shifokor ko'radi.
#include <regex>

#include "app.hpp"
#include "crypto.hpp"

namespace {
long long rid(const Req& r) { return std::stoll(r.matches[1]); }
void check_login(const std::string& login) {
    if (!std::regex_match(login, std::regex("^[A-Za-z0-9_.]{3,32}$"))) fail(400, "Login 3–32 belgi: lotin harflari, raqam, nuqta yoki _");
}
}  // namespace

void register_admin(App& app) {
    DB& db = app.db;

    app.route("GET", "/api/admin/stats", Access::Admin, [&](const Req&, Res&, const User&) {
        std::string t = today();
        json recent = db.query(
            "SELECT l.*, COALESCE(u.full_name,'Tizim') AS user FROM audit_log l LEFT JOIN users u ON u.id=l.user_id "
            "WHERE l.action NOT IN ('login','logout') ORDER BY l.id DESC LIMIT 7");
        json by = db.query(
            "SELECT d.name || ' · ' || h.name AS name, (SELECT COUNT(*) FROM appointments a JOIN doctors x ON x.user_id=a.doctor_id"
            " WHERE x.department_id=d.id AND a.date=? AND a.status NOT IN ('cancelled','rejected')) AS count "
            "FROM departments d JOIN hospitals h ON h.id=d.hospital_id ORDER BY count DESC, d.id",
            {t});
        return json{
            {"date", t},
            {"patients", db.scalar("SELECT COUNT(*) FROM users WHERE role='patient'")},
            {"doctors", db.scalar("SELECT COUNT(*) FROM users WHERE role='doctor' AND active=1")},
            {"today", db.scalar("SELECT COUNT(*) FROM appointments WHERE date=? AND status NOT IN ('cancelled','rejected')", {t})},
            {"done_today", db.scalar("SELECT COUNT(*) FROM appointments WHERE date=? AND status='done'", {t})},
            {"pending", db.scalar("SELECT COUNT(*) FROM appointments WHERE status='pending' AND date>=?", {t})},
            {"cancel_requests", db.scalar("SELECT COUNT(*) FROM appointments WHERE status='cancel_requested'")},
            {"closed_doctors", db.scalar("SELECT COUNT(*) FROM doctors d JOIN users u ON u.id=d.user_id WHERE d.accepting=0 AND u.active=1")},
            {"by_department", by},
            {"recent", recent}};
    });

    // ---- Shifokorlar ----
    app.route("GET", "/api/admin/doctors", Access::Admin, [&](const Req&, Res&, const User&) {
        return db.query(std::string(DOCTOR_SELECT) + " ORDER BY u.active DESC, u.full_name");
    });

    static auto doctor_fields = [](DB& db, const json& b, bool create) {
        std::string name = str(b, "full_name", 120), login = str(b, "login", 64), spec = str(b, "specialty", 100), room = str(b, "room", 20);
        if (name.size() < 3) fail(400, "Ism-familiyani yozing");
        check_login(login);
        if (create && str(b, "password", 200).size() < 6) fail(400, "Parol kamida 6 belgi bo'lsin");
        if (spec.size() < 2) fail(400, "Mutaxassislikni yozing");
        if (room.empty()) fail(400, "Xona raqamini yozing");
        if (!db.scalar("SELECT COUNT(*) FROM departments WHERE id=?", {num(b, "department_id")})) fail(400, "Bo'lim tanlanmagan");
        long long slot = num(b, "slot_minutes", 20);
        if (slot < 10 || slot > 60) fail(400, "Qabul davomiyligi 10–60 daqiqa");
    };

    app.route("POST", "/api/admin/doctors", Access::Admin, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        doctor_fields(db, b, true);
        if (db.scalar("SELECT COUNT(*) FROM users WHERE login=?", {str(b, "login")})) fail(409, "Bu login band");
        db.exec("INSERT INTO users(role,login,pass_hash,full_name,phone) VALUES('doctor',?,?,?,?)",
                {str(b, "login", 64), crypto::hash_password(str(b, "password", 200)), str(b, "full_name", 120), str(b, "phone", 40)});
        long long id = db.last_id();
        db.exec("INSERT INTO doctors(user_id,department_id,specialty,room,experience,bio,slot_minutes) VALUES(?,?,?,?,?,?,?)",
                {id, num(b, "department_id"), str(b, "specialty", 100), str(b, "room", 20), num(b, "experience"), str(b, "bio", 1000),
                 num(b, "slot_minutes", 20)});
        for (int w = 1; w <= 7; ++w)
            db.exec("INSERT INTO schedules(doctor_id,weekday,start_time,end_time,active) VALUES(?,?,?,?,?)", {id, w, "09:00", "17:00", w <= 5 ? 1 : 0});
        audit(db, u.id, "doctor.create", "Yangi shifokor: " + str(b, "full_name", 120));
        return json{{"id", id}};
    });

    app.route("PUT", R"(/api/admin/doctors/(\d+))", Access::Admin, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        long long id = rid(r);
        if (!db.scalar("SELECT COUNT(*) FROM doctors WHERE user_id=?", {id})) fail(404, "Shifokor topilmadi");
        doctor_fields(db, b, false);
        if (db.scalar("SELECT COUNT(*) FROM users WHERE login=? AND id<>?", {str(b, "login"), id})) fail(409, "Bu login band");
        db.exec("UPDATE users SET full_name=?, phone=?, login=? WHERE id=?", {str(b, "full_name", 120), str(b, "phone", 40), str(b, "login", 64), id});
        std::string pw = str(b, "password", 200);
        if (!pw.empty()) {
            if (pw.size() < 6) fail(400, "Parol kamida 6 belgi bo'lsin");
            db.exec("UPDATE users SET pass_hash=? WHERE id=?", {crypto::hash_password(pw), id});
            db.exec("DELETE FROM sessions WHERE user_id=?", {id});
        }
        db.exec("UPDATE doctors SET department_id=?, specialty=?, room=?, experience=?, bio=?, slot_minutes=? WHERE user_id=?",
                {num(b, "department_id"), str(b, "specialty", 100), str(b, "room", 20), num(b, "experience"), str(b, "bio", 1000),
                 num(b, "slot_minutes", 20), id});
        audit(db, u.id, "doctor.update", str(b, "full_name", 120) + " ma'lumotlari yangilandi");
        return json{{"ok", true}};
    });

    // ---- Foydalanuvchilar ----
    app.route("GET", "/api/admin/users", Access::Admin, [&](const Req&, Res&, const User&) {
        return db.query("SELECT id, role, login, full_name, phone, active, created_at FROM users ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'doctor' THEN 1 ELSE 2 END, full_name");
    });

    app.route("PUT", R"(/api/admin/users/(\d+)/active)", Access::Admin, [&](const Req& r, Res&, const User& u) {
        long long id = rid(r);
        if (id == u.id) fail(400, "O'zingizni bloklay olmaysiz");
        json t = db.one("SELECT full_name FROM users WHERE id=?", {id});
        if (t.is_null()) fail(404, "Foydalanuvchi topilmadi");
        bool on = flag(body(r), "active");
        db.exec("UPDATE users SET active=? WHERE id=?", {on ? 1 : 0, id});
        if (!on) db.exec("DELETE FROM sessions WHERE user_id=?", {id});
        audit(db, u.id, on ? "user.unblock" : "user.block", t["full_name"].get<std::string>() + (on ? " faollashtirildi" : " bloklandi"));
        return json{{"ok", true}};
    });

    app.route("PUT", R"(/api/admin/users/(\d+)/password)", Access::Admin, [&](const Req& r, Res&, const User& u) {
        long long id = rid(r);
        std::string pw = str(body(r), "password", 200);
        if (pw.size() < 6) fail(400, "Parol kamida 6 belgi bo'lsin");
        json t = db.one("SELECT full_name FROM users WHERE id=?", {id});
        if (t.is_null()) fail(404, "Foydalanuvchi topilmadi");
        db.exec("UPDATE users SET pass_hash=? WHERE id=?", {crypto::hash_password(pw), id});
        db.exec("DELETE FROM sessions WHERE user_id=?", {id});
        audit(db, u.id, "user.password", t["full_name"].get<std::string>() + " paroli tiklandi");
        return json{{"ok", true}};
    });

    app.route("POST", "/api/admin/admins", Access::Admin, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        std::string name = str(b, "full_name", 120), login = str(b, "login", 64), pw = str(b, "password", 200);
        if (name.size() < 3) fail(400, "Ism-familiyani yozing");
        check_login(login);
        if (pw.size() < 6) fail(400, "Parol kamida 6 belgi bo'lsin");
        if (db.scalar("SELECT COUNT(*) FROM users WHERE login=?", {login})) fail(409, "Bu login band");
        db.exec("INSERT INTO users(role,login,pass_hash,full_name,phone) VALUES('admin',?,?,?,?)", {login, crypto::hash_password(pw), name, str(b, "phone", 40)});
        audit(db, u.id, "admin.create", "Yangi admin: " + name);
        return json{{"id", db.last_id()}};
    });

    // ---- Shifoxona va bo'limlar ----
    app.route("POST", "/api/admin/hospitals", Access::Admin, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        if (str(b, "name").size() < 3) fail(400, "Nomini yozing");
        db.exec("INSERT INTO hospitals(name,address,hours,phone) VALUES(?,?,?,?)", {str(b, "name", 150), str(b, "address", 250), str(b, "hours", 50), str(b, "phone", 40)});
        audit(db, u.id, "hospital.create", "Yangi shifoxona: " + str(b, "name", 150));
        return json{{"id", db.last_id()}};
    });

    app.route("PUT", R"(/api/admin/hospitals/(\d+))", Access::Admin, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        if (str(b, "name").size() < 3) fail(400, "Nomini yozing");
        if (!db.exec("UPDATE hospitals SET name=?, address=?, hours=?, phone=? WHERE id=?",
                     {str(b, "name", 150), str(b, "address", 250), str(b, "hours", 50), str(b, "phone", 40), rid(r)}))
            fail(404, "Shifoxona topilmadi");
        audit(db, u.id, "hospital.update", str(b, "name", 150) + " yangilandi");
        return json{{"ok", true}};
    });

    app.route("POST", "/api/admin/departments", Access::Admin, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        if (str(b, "name").size() < 2) fail(400, "Bo'lim nomini yozing");
        if (!db.scalar("SELECT COUNT(*) FROM hospitals WHERE id=?", {num(b, "hospital_id")})) fail(400, "Shifoxonani tanlang");
        db.exec("INSERT INTO departments(hospital_id,name) VALUES(?,?)", {num(b, "hospital_id"), str(b, "name", 100)});
        audit(db, u.id, "department.create", "Yangi bo'lim: " + str(b, "name", 100));
        return json{{"id", db.last_id()}};
    });

    app.route("PUT", R"(/api/admin/departments/(\d+))", Access::Admin, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        if (str(b, "name").size() < 2) fail(400, "Bo'lim nomini yozing");
        if (!db.scalar("SELECT COUNT(*) FROM hospitals WHERE id=?", {num(b, "hospital_id")})) fail(400, "Shifoxonani tanlang");
        if (!db.exec("UPDATE departments SET name=?, hospital_id=? WHERE id=?", {str(b, "name", 100), num(b, "hospital_id"), rid(r)})) fail(404, "Bo'lim topilmadi");
        audit(db, u.id, "department.update", str(b, "name", 100) + " yangilandi");
        return json{{"ok", true}};
    });

    app.route("DELETE", R"(/api/admin/departments/(\d+))", Access::Admin, [&](const Req& r, Res&, const User& u) {
        if (db.scalar("SELECT COUNT(*) FROM doctors WHERE department_id=?", {rid(r)})) fail(400, "Bo'limda shifokorlar bor. Avval ularni boshqa bo'limga o'tkazing.");
        if (!db.exec("DELETE FROM departments WHERE id=?", {rid(r)})) fail(404, "Bo'lim topilmadi");
        audit(db, u.id, "department.delete", "Bo'lim o'chirildi");
        return json{{"ok", true}};
    });

    // ---- Navbatlar va jurnal ----
    app.route("GET", "/api/admin/appointments", Access::Admin, [&](const Req& r, Res&, const User&) {
        std::string date = r.get_param_value("date"), st = r.get_param_value("status");
        std::string q = std::string(APPT_SELECT) + "WHERE 1=1 ";
        Params p;
        if (!date.empty()) { q += "AND a.date=? "; p.push_back(date); }
        if (!st.empty()) { q += "AND a.status=? "; p.push_back(st); }
        q += "ORDER BY a.date DESC, a.time LIMIT 500";
        return db.query(q, p);
    });

    app.route("GET", "/api/admin/audit", Access::Admin, [&](const Req&, Res&, const User&) {
        return db.query(
            "SELECT l.*, COALESCE(u.full_name,'Tizim') AS user, COALESCE(u.role,'admin') AS role FROM audit_log l "
            "LEFT JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 300");
    });
}
