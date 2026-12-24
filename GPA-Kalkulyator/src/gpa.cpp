// GPA hisoblash: shkala, semestr va umumiy GPA, guruhdagi o'rin, maqsad kalkulyatori.
// Formula: GPA = Σ(ochko × kredit) / Σ(kredit) — faqat baholangan fanlar bo'yicha. F (0 ochko) ham hisobga kiradi.
#include <cmath>

#include "app.hpp"

json scale(DB& db) { return db.query("SELECT letter,min_score,points FROM grade_scale ORDER BY min_score DESC"); }

Grade grade_of(const json& sc, double score) {
    for (const auto& g : sc)
        if (score + 1e-9 >= g["min_score"].get<double>()) return {g["letter"], g["points"].get<double>()};
    return {"F", 0.0};
}

double round2(double x) { return std::round(x * 100.0) / 100.0; }

long long setting_int(DB& db, const std::string& key, long long def) {
    json r = db.one("SELECT value FROM settings WHERE key=?", {key});
    if (r.is_null()) return def;
    try { return std::stoll(r["value"].get<std::string>()); } catch (...) { return def; }
}

long long current_semester(DB& db) {
    json r = db.one("SELECT id FROM semesters ORDER BY is_current DESC, ord DESC LIMIT 1");
    return r.is_null() ? 0 : r["id"].get<long long>();
}

static long long current_ord(DB& db) {
    json r = db.one("SELECT ord FROM semesters ORDER BY is_current DESC, ord DESC LIMIT 1");
    return r.is_null() ? 0 : r["ord"].get<long long>();
}

json student_gpa(DB& db, long long sid) {
    json sc = scale(db);
    double pts = 0, cr = 0, earned = 0;
    for (auto& r : db.query("SELECT e.score, s.credits FROM enrollments e JOIN subjects s ON s.id=e.subject_id"
                            " WHERE e.student_id=? AND e.score IS NOT NULL", {sid})) {
        Grade g = grade_of(sc, r["score"].get<double>());
        double c = r["credits"].get<double>();
        pts += g.points * c;
        cr += c;
        if (g.points > 0) earned += c;
    }
    return {{"gpa", cr > 0 ? json(round2(pts / cr)) : json(nullptr)}, {"credits", (long long)cr},
            {"earned", (long long)earned}, {"points", pts}};
}

json student_summary(DB& db, long long sid) {
    json sc = scale(db);
    json rows = db.query(
        "SELECT e.id AS enrollment_id, e.score, e.graded_at, s.id AS subject_id, s.code, s.name, s.credits,"
        " sm.id AS semester_id, sm.name AS semester, sm.ord, sm.is_current, sm.locked, t.full_name AS teacher,"
        " (SELECT a.status FROM appeals a WHERE a.enrollment_id=e.id ORDER BY a.id DESC LIMIT 1) AS appeal_status "
        "FROM enrollments e JOIN subjects s ON s.id=e.subject_id JOIN semesters sm ON sm.id=s.semester_id"
        " LEFT JOIN users t ON t.id=s.teacher_id WHERE e.student_id=? ORDER BY sm.ord, s.name",
        {sid});
    json sems = json::array();
    double tp = 0, tc = 0, earned = 0, enrolled = 0;
    for (auto& r : rows) {
        if (sems.empty() || sems.back()["id"] != r["semester_id"])
            sems.push_back({{"id", r["semester_id"]}, {"name", r["semester"]}, {"ord", r["ord"]}, {"is_current", r["is_current"]},
                            {"locked", r["locked"]}, {"subjects", json::array()}, {"p", 0.0}, {"c", 0.0}, {"total", 0}});
        json& s = sems.back();
        json sub = {{"enrollment_id", r["enrollment_id"]}, {"subject_id", r["subject_id"]}, {"code", r["code"]}, {"name", r["name"]},
                    {"credits", r["credits"]}, {"teacher", r["teacher"]}, {"score", r["score"]}, {"graded_at", r["graded_at"]},
                    {"appeal_status", r["appeal_status"]}, {"letter", nullptr}, {"points", nullptr}, {"quality", nullptr}};
        double c = r["credits"].get<double>();
        s["total"] = s["total"].get<long long>() + (long long)c;
        enrolled += c;
        if (!r["score"].is_null()) {
            Grade g = grade_of(sc, r["score"].get<double>());
            sub["letter"] = g.letter;
            sub["points"] = g.points;
            sub["quality"] = round2(g.points * c);
            s["p"] = s["p"].get<double>() + g.points * c;
            s["c"] = s["c"].get<double>() + c;
            tp += g.points * c;
            tc += c;
            if (g.points > 0) earned += c;
        }
        s["subjects"].push_back(sub);
    }
    json prev = nullptr;
    for (auto& s : sems) {
        double c = s["c"], p = s["p"];
        s["gpa"] = c > 0 ? json(round2(p / c)) : json(nullptr);
        s["credits_graded"] = (long long)c;
        s["credits_total"] = s["total"];
        s["delta"] = (!prev.is_null() && !s["gpa"].is_null()) ? json(round2(s["gpa"].get<double>() - prev.get<double>())) : json(nullptr);
        if (!s["gpa"].is_null()) prev = s["gpa"];
        s.erase("p"); s.erase("c"); s.erase("total");
    }
    return {{"semesters", sems},
            {"cumulative", {{"gpa", tc > 0 ? json(round2(tp / tc)) : json(nullptr)}, {"credits", (long long)tc},
                            {"earned", (long long)earned}, {"enrolled", (long long)enrolled},
                            {"required", setting_int(db, "program_credits", 240)}}},
            {"current_semester", current_semester(db)}};
}

json group_rank(DB& db, long long sid) {
    json me = db.one("SELECT group_id FROM users WHERE id=?", {sid});
    if (me.is_null() || me["group_id"].is_null()) return {{"rank", nullptr}, {"of", 0}};
    json my = student_gpa(db, sid);
    int rank = 1, of = 0;
    for (auto& s : db.query("SELECT id FROM users WHERE role='student' AND active=1 AND group_id=?", {me["group_id"]})) {
        json g = student_gpa(db, s["id"]);
        if (g["gpa"].is_null()) continue;
        ++of;
        if (!my["gpa"].is_null() && g["gpa"].get<double>() > my["gpa"].get<double>()) ++rank;
    }
    return {{"rank", my["gpa"].is_null() ? json(nullptr) : json(rank)}, {"of", of}};
}

json target_calc(DB& db, long long sid, double target, bool current_only) {
    if (!(target > 0) || target > MAX_POINTS) fail(400, "Maqsad GPA 0.01 dan 4.00 gacha bo'lsin");
    json now = student_gpa(db, sid);
    double G = now["credits"].get<double>(), P = now["points"].get<double>();
    std::string q = "SELECT COALESCE(SUM(s.credits),0) FROM enrollments e JOIN subjects s ON s.id=e.subject_id JOIN semesters sm ON sm.id=s.semester_id"
                    " WHERE e.student_id=? AND e.score IS NULL AND ";
    q += current_only ? "sm.id=?" : "sm.ord>=(SELECT ord FROM semesters WHERE id=?)";
    double R = (double)db.scalar(q, {sid, current_semester(db)});
    json out = {{"target", round2(target)}, {"current_gpa", now["gpa"]}, {"graded_credits", (long long)G}, {"remaining_credits", (long long)R}};
    if (R <= 0) {
        out["status"] = "no_credits";
        out["message"] = "Baholanmagan fan qolmagan — GPA endi faqat yangi semestr fanlari bilan o'zgaradi.";
        return out;
    }
    double need = (target * (G + R) - P) / R;
    out["required_points"] = round2(need);
    out["max_gpa"] = round2((P + MAX_POINTS * R) / (G + R));
    out["min_gpa"] = round2(P / (G + R));
    if (need > MAX_POINTS + 1e-9) {
        out["status"] = "impossible";
        out["message"] = "Bu fanlar bilan maqsadga yetib bo'lmaydi: hammasidan A olsangiz ham GPA " +
                         std::to_string(out["max_gpa"].get<double>()).substr(0, 4) + " bo'ladi.";
        return out;
    }
    if (need <= 0) {
        out["status"] = "reached";
        out["letter"] = nullptr;
        out["message"] = "Maqsadga allaqachon yetgansiz: qolgan fanlardan qanday baho olsangiz ham GPA maqsaddan past tushmaydi.";
        return out;
    }
    // Kerakli ochkoni beradigan eng past harf
    json sc = scale(db), best = nullptr;
    for (auto& g : sc)
        if (g["points"].get<double>() + 1e-9 >= need) best = g;
    out["status"] = "ok";
    out["letter"] = best["letter"];
    out["min_score"] = best["min_score"];
    out["message"] = "Qolgan fanlardan o'rtacha kamida " + best["letter"].get<std::string>() + " (" +
                     std::to_string(best["min_score"].get<long long>()) + "+ ball) olishingiz kerak.";
    return out;
}

void enroll_student_in_group(DB& db, long long sid, long long gid) {
    db.exec("INSERT OR IGNORE INTO enrollments(subject_id,student_id) SELECT s.id, ? FROM subjects s JOIN semesters sm ON sm.id=s.semester_id"
            " WHERE s.group_id=? AND sm.ord>=?",
            {sid, gid, current_ord(db)});
}
