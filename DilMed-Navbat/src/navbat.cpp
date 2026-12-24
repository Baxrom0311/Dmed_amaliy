// Navbat mantig'i: bo'sh vaqtlar, chipta raqami, "oldingizda necha kishi" hisobi.
#include <set>

#include "app.hpp"

const char* APPT_SELECT =
    "SELECT a.*, du.full_name AS doctor, d.specialty, d.room, dp.name AS department, h.name AS hospital, h.id AS hospital_id,"
    " pu.full_name AS patient, pu.phone AS patient_phone, pu.birth_date AS patient_birth "
    "FROM appointments a JOIN doctors d ON d.user_id=a.doctor_id JOIN users du ON du.id=a.doctor_id"
    " JOIN departments dp ON dp.id=d.department_id JOIN hospitals h ON h.id=dp.hospital_id JOIN users pu ON pu.id=a.patient_id ";

const char* DOCTOR_SELECT =
    "SELECT u.id, u.full_name, u.phone, u.login, u.active, d.department_id, d.specialty, d.room, d.experience, d.bio,"
    " d.slot_minutes, d.accepting, d.not_accepting_reason, dp.name AS department, h.id AS hospital_id, h.name AS hospital,"
    " (SELECT COUNT(*) FROM appointments x WHERE x.doctor_id=u.id AND x.date=date('now','localtime')"
    "   AND x.status IN ('pending','confirmed','in_progress')) AS queue_today "
    "FROM doctors d JOIN users u ON u.id=d.user_id JOIN departments dp ON dp.id=d.department_id JOIN hospitals h ON h.id=dp.hospital_id ";

json doctor_card(DB& db, long long id) {
    json d = db.one(std::string(DOCTOR_SELECT) + " WHERE u.id=?", {id});
    if (d.is_null()) fail(404, "Shifokor topilmadi");
    return d;
}

json doctor_schedule(DB& db, long long id) {
    json days = db.query("SELECT weekday, start_time AS start, end_time AS end, active FROM schedules WHERE doctor_id=? ORDER BY weekday", {id});
    json offs = db.query("SELECT id, date, reason FROM day_offs WHERE doctor_id=? AND date>=? ORDER BY date", {id, today()});
    return {{"days", days}, {"day_offs", offs}};
}

// Kun uchun barcha vaqtlar va ularning bandligi
json free_slots(DB& db, long long doctor_id, const std::string& date) {
    json out = {{"date", date}, {"working", false}, {"reason", ""}, {"slots", json::array()}};
    json off = db.one("SELECT reason FROM day_offs WHERE doctor_id=? AND date=?", {doctor_id, date});
    if (!off.is_null()) {
        std::string why = off["reason"].get<std::string>();
        out["reason"] = "Dam olish kuni" + (why.empty() ? std::string(".") : ": " + why);
        return out;
    }
    json s = db.one("SELECT start_time, end_time, active FROM schedules WHERE doctor_id=? AND weekday=?", {doctor_id, weekday(date)});
    if (s.is_null() || s["active"] == 0) {
        out["reason"] = "Bu kun shifokorning dam olish kuni.";
        return out;
    }
    int slot = (int)db.scalar("SELECT slot_minutes FROM doctors WHERE user_id=?", {doctor_id});
    if (slot < 5) slot = 20;
    std::set<std::string> busy;
    for (auto& a : db.query("SELECT time FROM appointments WHERE doctor_id=? AND date=? AND status NOT IN ('cancelled','rejected')",
                            {doctor_id, date}))
        busy.insert(a["time"].get<std::string>());
    bool is_today = date == today();
    int now = now_minutes();
    int st = to_min(s["start_time"]), en = to_min(s["end_time"]);
    for (int m = st; m >= 0 && m + slot <= en; m += slot) {
        std::string t = from_min(m);
        out["slots"].push_back({{"time", t}, {"free", !busy.count(t) && !(is_today && m <= now)}});
    }
    out["working"] = true;
    return out;
}

// Chipta raqami = kun ichidagi vaqt tartib raqami (08:00 dan 15 daqiqalik bo'lsa: 08:00 → 001, 08:15 → 002 ...)
std::string make_ticket(DB& db, long long doctor_id, const std::string& date, const std::string& time) {
    json s = db.one("SELECT start_time FROM schedules WHERE doctor_id=? AND weekday=?", {doctor_id, weekday(date)});
    int slot = (int)db.scalar("SELECT slot_minutes FROM doctors WHERE user_id=?", {doctor_id});
    int start = s.is_null() ? 8 * 60 : to_min(s["start_time"]);
    int n = slot > 0 ? (to_min(time) - start) / slot + 1 : 1;
    if (n < 1) n = 1;
    char b[16];
    std::snprintf(b, sizeof b, "%03d", n);
    return b;
}

// Bemorning eng yaqin faol chiptasi va jonli navbat holati
json patient_ticket(DB& db, long long patient_id) {
    std::string t = today();
    json a = db.one(std::string(APPT_SELECT) +
                        "WHERE a.patient_id=? AND a.date>=? AND a.status IN ('pending','confirmed','cancel_requested','in_progress')"
                        " ORDER BY (a.status='in_progress') DESC, a.date, a.time LIMIT 1",
                    {patient_id, t});
    if (a.is_null()) return nullptr;
    long long ahead = db.scalar("SELECT COUNT(*) FROM appointments WHERE doctor_id=? AND date=? AND status='confirmed' AND time<?",
                                {a["doctor_id"], a["date"], a["time"]});
    long long slot = db.scalar("SELECT slot_minutes FROM doctors WHERE user_id=?", {a["doctor_id"]});
    json cur = db.one("SELECT ticket FROM appointments WHERE doctor_id=? AND date=? AND status='in_progress'", {a["doctor_id"], a["date"]});
    a["ahead"] = ahead;
    a["wait_min"] = ahead * slot;
    a["now_serving"] = cur.is_null() ? json(nullptr) : cur["ticket"];
    a["today"] = t;
    return a;
}
