// O'qituvchi oynasi: o'z fanlari, baho kiritish, e'tirozlarni ko'rib chiqish.
#include <cmath>

#include "app.hpp"

namespace {
const char* SUBJ_STATS =
    "SELECT s.*, sm.name AS semester, sm.ord, sm.is_current, sm.locked, g.name AS group_name,"
    " (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id=s.id) AS students,"
    " (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id=s.id AND e.score IS NOT NULL) AS graded,"
    " (SELECT ROUND(AVG(e.score),1) FROM enrollments e WHERE e.subject_id=s.id AND e.score IS NOT NULL) AS avg_score,"
    " (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id=s.id AND e.score < (SELECT MIN(min_score) FROM grade_scale WHERE points>0)) AS failed,"
    " (SELECT COUNT(*) FROM appeals a JOIN enrollments e ON e.id=a.enrollment_id WHERE e.subject_id=s.id AND a.status='pending') AS appeals "
    "FROM subjects s JOIN semesters sm ON sm.id=s.semester_id JOIN groups g ON g.id=s.group_id ";

json own_subject(DB& db, long long id, const User& u) {
    json s = db.one(std::string(SUBJ_STATS) + "WHERE s.id=?", {id});
    if (s.is_null() || s["teacher_id"] != u.id) fail(404, "Fan topilmadi yoki sizga biriktirilmagan");
    return s;
}

// Ballni tekshirish: null (o'chirish) yoki 0–100, 0.5 aniqlikda
json parse_score(const json& v) {
    if (v.is_null() || (v.is_string() && v.get<std::string>().empty())) return nullptr;
    double x;
    if (v.is_number()) x = v.get<double>();
    else if (v.is_string()) {
        try { size_t p; x = std::stod(v.get<std::string>(), &p); if (p != v.get<std::string>().size()) throw 1; }
        catch (...) { fail(400, "Ball son bo'lishi kerak: «" + v.get<std::string>() + "»"); }
    } else fail(400, "Ball noto'g'ri");
    if (!(x >= 0 && x <= 100)) fail(400, "Ball 0 dan 100 gacha bo'lishi kerak");
    return std::round(x * 2) / 2;
}
}  // namespace

void register_teacher(App& app) {
    DB& db = app.db;

    app.route("GET", "/api/teacher/subjects", Access::Teacher, [&](const Req&, Res&, const User& u) {
        json list = db.query(std::string(SUBJ_STATS) + "WHERE s.teacher_id=? ORDER BY sm.is_current DESC, sm.ord DESC, s.name, g.name", {u.id});
        long long pend = db.scalar("SELECT COUNT(*) FROM appeals a JOIN enrollments e ON e.id=a.enrollment_id JOIN subjects s ON s.id=e.subject_id"
                                   " WHERE s.teacher_id=? AND a.status='pending'", {u.id});
        return json{{"subjects", list}, {"pending_appeals", pend}, {"current_semester", current_semester(db)}};
    });

    app.route("GET", R"(/api/teacher/subjects/(\d+))", Access::Teacher, [&](const Req& r, Res&, const User& u) {
        json s = own_subject(db, id_of(r), u);
        json sc = scale(db), rows = json::array();
        for (auto& e : db.query("SELECT e.id AS enrollment_id, e.score, e.graded_at, u.id AS student_id, u.full_name, u.login,"
                                " (SELECT status FROM appeals a WHERE a.enrollment_id=e.id ORDER BY a.id DESC LIMIT 1) AS appeal_status"
                                " FROM enrollments e JOIN users u ON u.id=e.student_id WHERE e.subject_id=? ORDER BY u.full_name", {s["id"]})) {
            if (!e["score"].is_null()) { Grade g = grade_of(sc, e["score"].get<double>()); e["letter"] = g.letter; e["points"] = g.points; }
            else { e["letter"] = nullptr; e["points"] = nullptr; }
            e["gpa"] = student_gpa(db, e["student_id"])["gpa"];
            rows.push_back(e);
        }
        return json{{"subject", s}, {"students", rows}, {"scale", sc}};
    });

    // Baholarni bir yo'la saqlash: {"grades":[{"enrollment_id":1,"score":88}, ...]}; null — bahoni o'chirish
    app.route("PUT", R"(/api/teacher/subjects/(\d+)/grades)", Access::Teacher, [&](const Req& r, Res&, const User& u) {
        json s = own_subject(db, id_of(r), u);
        if (s["locked"] == 1) fail(400, "Semestr yopilgan — baholarni o'zgartirib bo'lmaydi");
        json b = body(r);
        if (!b.contains("grades") || !b["grades"].is_array()) fail(400, "Baholar ro'yxati yo'q");
        json sc = scale(db);
        int changed = 0;
        for (auto& g : b["grades"]) {
            long long eid = num(g, "enrollment_id");
            json e = db.one("SELECT e.*, u.full_name FROM enrollments e JOIN users u ON u.id=e.student_id WHERE e.id=? AND e.subject_id=?", {eid, s["id"]});
            if (e.is_null()) fail(400, "Talaba bu fanga yozilmagan");
            json sc_new = parse_score(g.contains("score") ? g["score"] : json(nullptr));
            if (sc_new == e["score"] || (!sc_new.is_null() && !e["score"].is_null() && std::fabs(sc_new.get<double>() - e["score"].get<double>()) < 1e-9))
                continue;
            if (db.scalar("SELECT COUNT(*) FROM appeals WHERE enrollment_id=? AND status='pending'", {eid}))
                fail(409, e["full_name"].get<std::string>() + " bahosi bo'yicha ochiq e'tiroz bor — avval uni E'tirozlar bo'limida hal qiling");
            db.exec("UPDATE enrollments SET score=?, graded_at=?, graded_by=? WHERE id=?",
                    {sc_new, sc_new.is_null() ? json(nullptr) : json(now_str()), sc_new.is_null() ? json(nullptr) : json(u.id), eid});
            std::string subj = s["name"];
            if (!sc_new.is_null()) {
                Grade gr = grade_of(sc, sc_new.get<double>());
                char buf[16]; std::snprintf(buf, sizeof buf, "%g", sc_new.get<double>());
                notify(db, e["student_id"], "«" + subj + "» fanidan baho qo'yildi: " + buf + " ball (" + gr.letter + ").", gr.points > 0 ? "good" : "warn");
            }
            ++changed;
        }
        if (changed) audit(db, u.id, "grades.save", "Baho qo'ydi: " + s["name"].get<std::string>() + " (" + s["group_name"].get<std::string>() + "): " + std::to_string(changed) + " ta baho");
        return json{{"changed", changed}, {"subject", own_subject(db, s["id"], u)}};
    });

    app.route("GET", "/api/teacher/appeals", Access::Teacher, [&](const Req&, Res&, const User& u) {
        json sc = scale(db), list = db.query(
            "SELECT a.*, s.id AS subject_id, s.name AS subject, s.code, g.name AS group_name, st.full_name AS student, e.score AS current_score "
            "FROM appeals a JOIN enrollments e ON e.id=a.enrollment_id JOIN subjects s ON s.id=e.subject_id JOIN groups g ON g.id=s.group_id"
            " JOIN users st ON st.id=e.student_id WHERE s.teacher_id=? ORDER BY a.status='pending' DESC, a.id DESC LIMIT 200",
            {u.id});
        for (auto& a : list)
            if (!a["current_score"].is_null()) a["letter"] = grade_of(sc, a["current_score"].get<double>()).letter;
        return list;
    });

    // E'tirozni hal qilish: {"action":"accept","new_score":74,"reply":"..."} yoki {"action":"reject","reply":"sabab"}
    app.route("POST", R"(/api/teacher/appeals/(\d+))", Access::Teacher, [&](const Req& r, Res&, const User& u) {
        json a = db.one("SELECT a.*, e.student_id, e.id AS eid, s.name AS subject, s.teacher_id, sm.locked FROM appeals a"
                        " JOIN enrollments e ON e.id=a.enrollment_id JOIN subjects s ON s.id=e.subject_id JOIN semesters sm ON sm.id=s.semester_id"
                        " WHERE a.id=?", {id_of(r)});
        if (a.is_null() || a["teacher_id"] != u.id) fail(404, "E'tiroz topilmadi");
        if (a["status"] != "pending") fail(409, "Bu e'tiroz allaqachon ko'rib chiqilgan");
        if (a["locked"] == 1) fail(400, "Semestr yopilgan");
        json b = body(r);
        std::string action = str(b, "action", 10), reply = str(b, "reply", 600), subj = a["subject"];
        if (action == "accept") {
            json ns = parse_score(b.contains("new_score") ? b["new_score"] : json(nullptr));
            if (ns.is_null()) fail(400, "Yangi ballni kiriting");
            db.exec("UPDATE enrollments SET score=?, graded_at=?, graded_by=? WHERE id=?", {ns, now_str(), u.id, a["eid"]});
            db.exec("UPDATE appeals SET status='accepted', new_score=?, reply=?, resolved_at=? WHERE id=?", {ns, reply, now_str(), a["id"]});
            char buf[16]; std::snprintf(buf, sizeof buf, "%g", ns.get<double>());
            notify(db, a["student_id"], "«" + subj + "» bo'yicha e'tirozingiz qabul qilindi. Yangi ball: " + std::string(buf) + ".", "good");
            audit(db, u.id, "appeal.accept", "E'tirozni qabul qildi: " + subj + " → " + buf);
        } else if (action == "reject") {
            if (reply.size() < 5) fail(400, "Rad etish sababini yozing — talaba uni ko'radi");
            db.exec("UPDATE appeals SET status='rejected', reply=?, resolved_at=? WHERE id=?", {reply, now_str(), a["id"]});
            notify(db, a["student_id"], "«" + subj + "» bo'yicha e'tirozingiz rad etildi: " + reply, "warn");
            audit(db, u.id, "appeal.reject", "E'tirozni rad etdi: " + subj);
        } else fail(400, "Amal noto'g'ri");
        return db.one("SELECT * FROM appeals WHERE id=?", {a["id"]});
    });
}
