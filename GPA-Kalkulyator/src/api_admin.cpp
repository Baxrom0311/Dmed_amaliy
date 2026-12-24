// Admin (o'quv bo'limi) oynasi: statistika, foydalanuvchilar, guruhlar, semestrlar, fanlar, baho shkalasi, jurnal.
#include <algorithm>
#include <set>

#include "app.hpp"
#include "crypto.hpp"

namespace {
void check_teacher(DB& db, const json& tid) {
    if (tid.is_null()) return;
    if (!db.scalar("SELECT COUNT(*) FROM users WHERE id=? AND role='teacher' AND active=1", {tid})) fail(400, "O'qituvchi topilmadi");
}
json opt_id(const json& b, const char* k) {
    long long v = num(b, k, 0);
    return v > 0 ? json(v) : json(nullptr);
}
}  // namespace

void register_admin(App& app) {
    DB& db = app.db;

    // ---------- Umumiy holat ----------
    app.route("GET", "/api/admin/stats", Access::Admin, [&](const Req&, Res&, const User&) {
        json groups = json::array(), dist = {{"excellent", 0}, {"good", 0}, {"fair", 0}, {"risk", 0}}, all = json::array();
        double sum = 0; int cnt = 0;
        for (auto& g : db.query("SELECT * FROM groups ORDER BY name")) {
            double gs = 0; int gc = 0, total = 0;
            for (auto& s : db.query("SELECT id, full_name FROM users WHERE role='student' AND active=1 AND group_id=?", {g["id"]})) {
                ++total;
                json r = student_gpa(db, s["id"]);
                if (r["gpa"].is_null()) continue;
                double v = r["gpa"];
                gs += v; ++gc; sum += v; ++cnt;
                dist[v >= 3.5 ? "excellent" : v >= 3.0 ? "good" : v >= 2.0 ? "fair" : "risk"] = dist[v >= 3.5 ? "excellent" : v >= 3.0 ? "good" : v >= 2.0 ? "fair" : "risk"].get<int>() + 1;
                all.push_back({{"id", s["id"]}, {"full_name", s["full_name"]}, {"group_name", g["name"]}, {"gpa", v}});
            }
            groups.push_back({{"id", g["id"]}, {"name", g["name"]}, {"faculty", g["faculty"]}, {"year", g["year"]}, {"students", total},
                              {"avg_gpa", gc ? json(round2(gs / gc)) : json(nullptr)}});
        }
        std::sort(groups.begin(), groups.end(), [](const json& a, const json& b) {
            return (a["avg_gpa"].is_null() ? -1.0 : a["avg_gpa"].get<double>()) > (b["avg_gpa"].is_null() ? -1.0 : b["avg_gpa"].get<double>());
        });
        std::sort(all.begin(), all.end(), [](const json& a, const json& b) { return a["gpa"].get<double>() > b["gpa"].get<double>(); });
        json top = json::array(), risk = json::array();
        for (size_t i = 0; i < all.size() && i < 5; ++i) top.push_back(all[i]);
        for (auto it = all.rbegin(); it != all.rend(); ++it)
            if ((*it)["gpa"].get<double>() < 2.0 && risk.size() < 8) risk.push_back(*it);
        long long cur = current_semester(db);
        long long enr = db.scalar("SELECT COUNT(*) FROM enrollments e JOIN subjects s ON s.id=e.subject_id WHERE s.semester_id=?", {cur});
        long long gr = db.scalar("SELECT COUNT(*) FROM enrollments e JOIN subjects s ON s.id=e.subject_id WHERE s.semester_id=? AND e.score IS NOT NULL", {cur});
        return json{{"avg_gpa", cnt ? json(round2(sum / cnt)) : json(nullptr)},
                    {"students", db.scalar("SELECT COUNT(*) FROM users WHERE role='student' AND active=1")},
                    {"teachers", db.scalar("SELECT COUNT(*) FROM users WHERE role='teacher' AND active=1")},
                    {"groups_count", db.scalar("SELECT COUNT(*) FROM groups")},
                    {"subjects", db.scalar("SELECT COUNT(*) FROM subjects WHERE semester_id=?", {cur})},
                    {"graded_pct", enr ? (long long)(gr * 100 / enr) : 0},
                    {"open_appeals", db.scalar("SELECT COUNT(*) FROM appeals WHERE status='pending'")},
                    {"semester", db.one("SELECT * FROM semesters WHERE id=?", {cur})},
                    {"distribution", dist}, {"groups", groups}, {"top", top}, {"risk", risk},
                    {"log", db.query("SELECT l.*, u.full_name FROM audit_log l LEFT JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 6")}};
    });

    // ---------- Foydalanuvchilar ----------
    app.route("GET", "/api/admin/users", Access::Admin, [&](const Req& r, Res&, const User&) {
        std::string role = r.get_param_value("role");
        std::string q = "SELECT u.id,u.role,u.login,u.full_name,u.group_id,u.department,u.active,u.created_at,g.name AS group_name,"
                        " (SELECT COUNT(*) FROM subjects s WHERE s.teacher_id=u.id) AS subjects "
                        "FROM users u LEFT JOIN groups g ON g.id=u.group_id";
        json list = role.empty() ? db.query(q + " ORDER BY u.role, u.full_name") : db.query(q + " WHERE u.role=? ORDER BY g.name, u.full_name", {role});
        for (auto& u : list)
            if (u["role"] == "student") u["gpa"] = student_gpa(db, u["id"])["gpa"];
        return list;
    });

    app.route("POST", "/api/admin/users", Access::Admin, [&](const Req& r, Res&, const User& me) {
        json b = body(r);
        std::string role = str(b, "role", 10), login = str(b, "login", 64), pass = str(b, "password", 200), name = str(b, "full_name", 120);
        if (role != "student" && role != "teacher" && role != "admin") fail(400, "Rol noto'g'ri");
        if (name.size() < 5) fail(400, "Ism-familiyani to'liq yozing");
        if (!valid_login(login)) fail(400, "Login 3–64 belgi: lotin harflari, raqam, nuqta, @, - yoki _");
        if (pass.size() < 6) fail(400, "Parol kamida 6 belgidan iborat bo'lsin");
        json gid = role == "student" ? opt_id(b, "group_id") : json(nullptr);
        if (role == "student" && (gid.is_null() || !db.scalar("SELECT COUNT(*) FROM groups WHERE id=?", {gid}))) fail(400, "Talaba guruhini tanlang");
        if (db.scalar("SELECT COUNT(*) FROM users WHERE login=?", {login})) fail(409, "Bu login band");
        db.exec("INSERT INTO users(role,login,pass_hash,full_name,group_id,department) VALUES(?,?,?,?,?,?)",
                {role, login, crypto::hash_password(pass), name, gid, role == "teacher" ? str(b, "department", 120) : ""});
        long long id = db.last_id();
        if (role == "student") enroll_student_in_group(db, id, gid.get<long long>());
        audit(db, me.id, "user.create", role + ": " + name);
        return public_user(db, id);
    });

    app.route("PUT", R"(/api/admin/users/(\d+))", Access::Admin, [&](const Req& r, Res&, const User& me) {
        long long id = id_of(r);
        json u = public_user(db, id), b = body(r);
        std::string name = has(b, "full_name") ? str(b, "full_name", 120) : u["full_name"].get<std::string>();
        if (name.size() < 5) fail(400, "Ism-familiyani to'liq yozing");
        bool active = has(b, "active") ? flag(b, "active") : u["active"] == 1;
        if (id == me.id && !active) fail(400, "O'zingizni bloklay olmaysiz");
        if (u["role"] == "admin" && !active && db.scalar("SELECT COUNT(*) FROM users WHERE role='admin' AND active=1") <= 1) fail(400, "Oxirgi adminni bloklab bo'lmaydi");
        if (u["role"] == "teacher" && !active && db.scalar("SELECT COUNT(*) FROM subjects s JOIN semesters sm ON sm.id=s.semester_id WHERE s.teacher_id=? AND sm.is_current=1", {id}))
            fail(400, "Bu o'qituvchiga joriy semestr fanlari biriktirilgan. Avval fanlarni boshqa o'qituvchiga o'tkazing.");
        db.exec("UPDATE users SET full_name=?, active=?, department=? WHERE id=?",
                {name, active ? 1 : 0, has(b, "department") ? str(b, "department", 120) : u["department"].get<std::string>(), id});
        if (u["role"] == "student" && has(b, "group_id")) {
            json gid = opt_id(b, "group_id");
            if (gid.is_null() || !db.scalar("SELECT COUNT(*) FROM groups WHERE id=?", {gid})) fail(400, "Guruh topilmadi");
            if (gid != u["group_id"]) {
                // Eski guruhning hali baholanmagan joriy/kelgusi fanlaridan chiqarib, yangisiga yozamiz; baholar saqlanadi
                db.exec("DELETE FROM enrollments WHERE student_id=? AND score IS NULL AND subject_id IN (SELECT id FROM subjects WHERE group_id=?)", {id, u["group_id"]});
                db.exec("UPDATE users SET group_id=? WHERE id=?", {gid, id});
                enroll_student_in_group(db, id, gid.get<long long>());
                notify(db, id, "Siz boshqa guruhga o'tkazildingiz. Fanlar ro'yxati yangilandi.", "info");
            }
        }
        if (!active) db.exec("DELETE FROM sessions WHERE user_id=?", {id});
        audit(db, me.id, "user.update", name + (active ? "" : " (bloklandi)"));
        return public_user(db, id);
    });

    app.route("POST", R"(/api/admin/users/(\d+)/password)", Access::Admin, [&](const Req& r, Res&, const User& me) {
        long long id = id_of(r);
        json u = public_user(db, id);
        std::string pw = str(body(r), "password", 200);
        if (pw.size() < 6) fail(400, "Parol kamida 6 belgidan iborat bo'lsin");
        db.exec("UPDATE users SET pass_hash=? WHERE id=?", {crypto::hash_password(pw), id});
        db.exec("DELETE FROM sessions WHERE user_id=?", {id});
        audit(db, me.id, "user.password", u["full_name"].get<std::string>());
        return json{{"ok", true}};
    });

    // ---------- Guruhlar ----------
    app.route("GET", "/api/admin/groups", Access::Admin, [&](const Req&, Res&, const User&) {
        return db.query("SELECT g.*, (SELECT COUNT(*) FROM users u WHERE u.group_id=g.id AND u.role='student' AND u.active=1) AS students,"
                        " (SELECT COUNT(*) FROM subjects s WHERE s.group_id=g.id) AS subjects FROM groups g ORDER BY g.name");
    });
    app.route("POST", "/api/admin/groups", Access::Admin, [&](const Req& r, Res&, const User& me) {
        json b = body(r);
        std::string name = str(b, "name", 40);
        long long year = num(b, "year", 1);
        if (name.size() < 2) fail(400, "Guruh nomini yozing");
        if (year < 1 || year > 6) fail(400, "Kurs 1 dan 6 gacha");
        db.exec("INSERT INTO groups(name,faculty,year) VALUES(?,?,?)", {name, str(b, "faculty", 120), year});
        audit(db, me.id, "group.create", name);
        return db.one("SELECT * FROM groups WHERE id=?", {db.last_id()});
    });
    app.route("PUT", R"(/api/admin/groups/(\d+))", Access::Admin, [&](const Req& r, Res&, const User& me) {
        json b = body(r), g = db.one("SELECT * FROM groups WHERE id=?", {id_of(r)});
        if (g.is_null()) fail(404, "Guruh topilmadi");
        std::string name = str(b, "name", 40);
        long long year = num(b, "year", g["year"]);
        if (name.size() < 2) fail(400, "Guruh nomini yozing");
        if (year < 1 || year > 6) fail(400, "Kurs 1 dan 6 gacha");
        db.exec("UPDATE groups SET name=?, faculty=?, year=? WHERE id=?", {name, str(b, "faculty", 120), year, g["id"]});
        audit(db, me.id, "group.update", name);
        return db.one("SELECT * FROM groups WHERE id=?", {g["id"]});
    });
    app.route("DELETE", R"(/api/admin/groups/(\d+))", Access::Admin, [&](const Req& r, Res&, const User& me) {
        long long id = id_of(r);
        if (db.scalar("SELECT COUNT(*) FROM users WHERE group_id=?", {id}) || db.scalar("SELECT COUNT(*) FROM subjects WHERE group_id=?", {id}))
            fail(400, "Guruhda talaba yoki fan bor — o'chirib bo'lmaydi");
        if (!db.exec("DELETE FROM groups WHERE id=?", {id})) fail(404, "Guruh topilmadi");
        audit(db, me.id, "group.delete", std::to_string(id));
        return json{{"ok", true}};
    });

    // ---------- Semestrlar ----------
    app.route("POST", "/api/admin/semesters", Access::Admin, [&](const Req& r, Res&, const User& me) {
        json b = body(r);
        std::string name = str(b, "name", 60);
        if (name.size() < 2) fail(400, "Semestr nomini yozing");
        long long ord = db.scalar("SELECT COALESCE(MAX(ord),0)+1 FROM semesters");
        db.exec("INSERT INTO semesters(name,ord) VALUES(?,?)", {name, ord});
        audit(db, me.id, "semester.create", name);
        return db.one("SELECT * FROM semesters WHERE id=?", {db.last_id()});
    });
    // {"name"?, "is_current"?: true, "locked"?: bool}
    app.route("PUT", R"(/api/admin/semesters/(\d+))", Access::Admin, [&](const Req& r, Res&, const User& me) {
        json b = body(r), s = db.one("SELECT * FROM semesters WHERE id=?", {id_of(r)});
        if (s.is_null()) fail(404, "Semestr topilmadi");
        if (has(b, "name")) {
            std::string name = str(b, "name", 60);
            if (name.size() < 2) fail(400, "Semestr nomini yozing");
            db.exec("UPDATE semesters SET name=? WHERE id=?", {name, s["id"]});
        }
        if (has(b, "locked")) {
            bool lock = flag(b, "locked");
            if (lock && db.scalar("SELECT COUNT(*) FROM appeals a JOIN enrollments e ON e.id=a.enrollment_id JOIN subjects x ON x.id=e.subject_id"
                                  " WHERE x.semester_id=? AND a.status='pending'", {s["id"]}))
                fail(400, "Semestrda ochiq e'tirozlar bor — avval o'qituvchilar ularni hal qilsin");
            db.exec("UPDATE semesters SET locked=? WHERE id=?", {lock ? 1 : 0, s["id"]});
            audit(db, me.id, lock ? "semester.lock" : "semester.unlock", s["name"]);
        }
        if (flag(b, "is_current")) {
            db.exec("UPDATE semesters SET is_current=(id=?)", {s["id"]});
            audit(db, me.id, "semester.current", s["name"]);
        }
        return db.one("SELECT * FROM semesters WHERE id=?", {s["id"]});
    });

    // ---------- Fanlar ----------
    app.route("GET", "/api/admin/subjects", Access::Admin, [&](const Req& r, Res&, const User&) {
        long long sem = r.has_param("semester_id") ? std::atoll(r.get_param_value("semester_id").c_str()) : current_semester(db);
        return db.query("SELECT s.*, g.name AS group_name, t.full_name AS teacher, sm.name AS semester, sm.locked,"
                        " (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id=s.id) AS students,"
                        " (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id=s.id AND e.score IS NOT NULL) AS graded "
                        "FROM subjects s JOIN groups g ON g.id=s.group_id JOIN semesters sm ON sm.id=s.semester_id LEFT JOIN users t ON t.id=s.teacher_id"
                        " WHERE s.semester_id=? ORDER BY g.name, s.name", {sem});
    });

    // Fan qo'shish: guruhning barcha faol talabalari avtomatik yoziladi
    app.route("POST", "/api/admin/subjects", Access::Admin, [&](const Req& r, Res&, const User& me) {
        json b = body(r);
        std::string code = str(b, "code", 20), name = str(b, "name", 120);
        long long credits = num(b, "credits", 0);
        json sem = opt_id(b, "semester_id"), gid = opt_id(b, "group_id"), tid = opt_id(b, "teacher_id");
        if (code.size() < 2) fail(400, "Fan kodini yozing (masalan, CS201)");
        if (name.size() < 3) fail(400, "Fan nomini yozing");
        if (credits < 1 || credits > 15) fail(400, "Kredit 1 dan 15 gacha");
        json sm = sem.is_null() ? json(nullptr) : db.one("SELECT * FROM semesters WHERE id=?", {sem});
        if (sm.is_null()) fail(400, "Semestrni tanlang");
        if (sm["locked"] == 1) fail(400, "Yopilgan semestrga fan qo'shib bo'lmaydi");
        if (gid.is_null() || !db.scalar("SELECT COUNT(*) FROM groups WHERE id=?", {gid})) fail(400, "Guruhni tanlang");
        check_teacher(db, tid);
        db.exec("INSERT INTO subjects(code,name,credits,semester_id,group_id,teacher_id) VALUES(?,?,?,?,?,?)", {code, name, credits, sem, gid, tid});
        long long id = db.last_id();
        db.exec("INSERT OR IGNORE INTO enrollments(subject_id,student_id) SELECT ?, id FROM users WHERE role='student' AND active=1 AND group_id=?", {id, gid});
        if (!tid.is_null()) notify(db, tid, "Sizga yangi fan biriktirildi: " + name + ".", "info");
        audit(db, me.id, "subject.create", code + " " + name);
        return db.one("SELECT s.*, (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id=s.id) AS students FROM subjects s WHERE s.id=?", {id});
    });

    app.route("PUT", R"(/api/admin/subjects/(\d+))", Access::Admin, [&](const Req& r, Res&, const User& me) {
        json b = body(r), s = db.one("SELECT s.*, sm.locked FROM subjects s JOIN semesters sm ON sm.id=s.semester_id WHERE s.id=?", {id_of(r)});
        if (s.is_null()) fail(404, "Fan topilmadi");
        std::string name = has(b, "name") ? str(b, "name", 120) : s["name"].get<std::string>();
        long long credits = has(b, "credits") ? num(b, "credits", 0) : s["credits"].get<long long>();
        json tid = has(b, "teacher_id") ? opt_id(b, "teacher_id") : s["teacher_id"];
        if (name.size() < 3) fail(400, "Fan nomini yozing");
        if (credits < 1 || credits > 15) fail(400, "Kredit 1 dan 15 gacha");
        if (s["locked"] == 1 && credits != s["credits"].get<long long>()) fail(400, "Yopilgan semestrda kreditni o'zgartirib bo'lmaydi");
        check_teacher(db, tid);
        db.exec("UPDATE subjects SET name=?, credits=?, teacher_id=? WHERE id=?", {name, credits, tid, s["id"]});
        if (!tid.is_null() && tid != s["teacher_id"]) notify(db, tid, "Sizga fan biriktirildi: " + name + ".", "info");
        audit(db, me.id, "subject.update", s["code"].get<std::string>() + " " + name);
        return db.one("SELECT * FROM subjects WHERE id=?", {s["id"]});
    });

    app.route("DELETE", R"(/api/admin/subjects/(\d+))", Access::Admin, [&](const Req& r, Res&, const User& me) {
        long long id = id_of(r);
        if (db.scalar("SELECT COUNT(*) FROM enrollments WHERE subject_id=? AND score IS NOT NULL", {id}))
            fail(400, "Bu fandan baho qo'yilgan — o'chirib bo'lmaydi");
        json s = db.one("SELECT * FROM subjects WHERE id=?", {id});
        if (s.is_null()) fail(404, "Fan topilmadi");
        db.exec("DELETE FROM subjects WHERE id=?", {id});
        audit(db, me.id, "subject.delete", s["code"].get<std::string>() + " " + s["name"].get<std::string>());
        return json{{"ok", true}};
    });

    // ---------- Baho shkalasi ----------
    // {"items":[{"letter":"A","min_score":90,"points":4}, ...]} — butun shkala almashtiriladi
    app.route("PUT", "/api/admin/scale", Access::Admin, [&](const Req& r, Res&, const User& me) {
        json b = body(r);
        if (!b.contains("items") || !b["items"].is_array() || b["items"].size() < 2 || b["items"].size() > 15) fail(400, "Shkalada 2 tadan 15 tagacha baho bo'lsin");
        std::vector<std::tuple<long long, double, std::string>> items;
        std::set<std::string> letters;
        for (auto& it : b["items"]) {
            std::string l = str(it, "letter", 3);
            long long mn = num(it, "min_score", -1);
            double pts = it.contains("points") && it["points"].is_number() ? it["points"].get<double>() : -1;
            if (l.empty()) fail(400, "Harf bo'sh bo'lmasin");
            if (!letters.insert(l).second) fail(400, "Harflar takrorlanmasin: " + l);
            if (mn < 0 || mn > 100) fail(400, l + ": eng kam ball 0–100 oralig'ida bo'lsin");
            if (pts < 0 || pts > MAX_POINTS) fail(400, l + ": ochko 0 dan 4 gacha bo'lsin");
            items.emplace_back(mn, round2(pts), l);
        }
        std::sort(items.begin(), items.end(), [](auto& a, auto& b) { return std::get<0>(a) > std::get<0>(b); });
        for (size_t i = 1; i < items.size(); ++i) {
            if (std::get<0>(items[i]) == std::get<0>(items[i - 1])) fail(400, "Ikki harfning eng kam bali bir xil bo'lmasin");
            if (std::get<1>(items[i]) > std::get<1>(items[i - 1])) fail(400, "Ball kamaygan sari ochko oshmasin: " + std::get<2>(items[i]));
        }
        if (std::get<0>(items.back()) != 0) fail(400, "Eng past baho 0 balldan boshlanishi kerak (masalan, F: 0)");
        db.exec("DELETE FROM grade_scale");
        for (auto& [mn, pts, l] : items) db.exec("INSERT INTO grade_scale(letter,min_score,points) VALUES(?,?,?)", {l, mn, pts});
        audit(db, me.id, "scale.update", std::to_string(items.size()) + " ta baho");
        return json{{"scale", scale(db)}};
    });

    app.route("PUT", "/api/admin/settings", Access::Admin, [&](const Req& r, Res&, const User& me) {
        long long pc = num(body(r), "program_credits", 0);
        if (pc < 30 || pc > 400) fail(400, "Dastur kreditlari 30 dan 400 gacha");
        db.exec("INSERT OR REPLACE INTO settings(key,value) VALUES('program_credits',?)", {std::to_string(pc)});
        audit(db, me.id, "settings", "program_credits=" + std::to_string(pc));
        return json{{"program_credits", pc}};
    });
    app.route("GET", "/api/admin/settings", Access::Admin, [&](const Req&, Res&, const User&) {
        return json{{"program_credits", setting_int(db, "program_credits", 240)}};
    });

    app.route("GET", "/api/admin/audit", Access::Admin, [&](const Req&, Res&, const User&) {
        return db.query("SELECT l.*, u.full_name, u.role FROM audit_log l LEFT JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 300");
    });
}
