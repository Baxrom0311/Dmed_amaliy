// Talaba oynasi: GPA, baholar, maqsad kalkulyatori, bahoga e'tiroz.
#include "app.hpp"

void register_student(App& app) {
    DB& db = app.db;

    app.route("GET", "/api/student/home", Access::Student, [&](const Req&, Res&, const User& u) {
        json out = student_summary(db, u.id);
        out["rank"] = group_rank(db, u.id);
        out["user"] = public_user(db, u.id);
        out["open_appeals"] = db.scalar("SELECT COUNT(*) FROM appeals a JOIN enrollments e ON e.id=a.enrollment_id"
                                        " WHERE e.student_id=? AND a.status='pending'", {u.id});
        out["recent"] = db.query("SELECT text,kind,created_at FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 4", {u.id});
        return out;
    });

    app.route("GET", "/api/student/grades", Access::Student, [&](const Req&, Res&, const User& u) { return student_summary(db, u.id); });

    // Maqsad kalkulyatori: ?target=3.6&scope=current|all
    app.route("GET", "/api/student/target", Access::Student, [&](const Req& r, Res&, const User& u) {
        double t = 0;
        try { t = std::stod(r.get_param_value("target")); } catch (...) { fail(400, "Maqsad GPA ni son bilan yozing, masalan 3.5"); }
        return target_calc(db, u.id, t, r.get_param_value("scope") != "all");
    });

    app.route("GET", "/api/student/appeals", Access::Student, [&](const Req&, Res&, const User& u) {
        return db.query(
            "SELECT a.*, s.name AS subject, s.code, t.full_name AS teacher FROM appeals a JOIN enrollments e ON e.id=a.enrollment_id"
            " JOIN subjects s ON s.id=e.subject_id LEFT JOIN users t ON t.id=s.teacher_id WHERE e.student_id=? ORDER BY a.id DESC",
            {u.id});
    });

    // Bahoga e'tiroz: faqat baholangan fan, ochiq semestr, bir vaqtda bitta ochiq e'tiroz, bir fanga ko'pi bilan 2 ta
    app.route("POST", "/api/student/appeals", Access::Student, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        long long eid = num(b, "enrollment_id");
        std::string reason = str(b, "reason", 600);
        json e = db.one("SELECT e.*, s.name, s.teacher_id, sm.locked FROM enrollments e JOIN subjects s ON s.id=e.subject_id"
                        " JOIN semesters sm ON sm.id=s.semester_id WHERE e.id=? AND e.student_id=?", {eid, u.id});
        if (e.is_null()) fail(404, "Fan topilmadi");
        if (e["score"].is_null()) fail(400, "Bu fan hali baholanmagan");
        if (e["locked"] == 1) fail(400, "Semestr yopilgan — e'tiroz qabul qilinmaydi");
        if (reason.size() < 10) fail(400, "Sababni batafsilroq yozing (kamida 10 belgi)");
        if (db.scalar("SELECT COUNT(*) FROM appeals WHERE enrollment_id=? AND status='pending'", {eid}))
            fail(409, "Bu fan bo'yicha e'tirozingiz ko'rib chiqilmoqda");
        if (db.scalar("SELECT COUNT(*) FROM appeals WHERE enrollment_id=?", {eid}) >= 2) fail(409, "Bir fan bo'yicha ko'pi bilan 2 marta e'tiroz bildirish mumkin");
        db.exec("INSERT INTO appeals(enrollment_id,reason,old_score) VALUES(?,?,?)", {eid, reason, e["score"]});
        json a = db.one("SELECT * FROM appeals WHERE id=?", {db.last_id()});
        if (!e["teacher_id"].is_null())
            notify(db, e["teacher_id"], u.full_name + " «" + e["name"].get<std::string>() + "» fani bahosiga e'tiroz bildirdi.", "warn");
        audit(db, u.id, "appeal.create", "E'tiroz bildirdi: " + e["name"].get<std::string>());
        return a;
    });
}
