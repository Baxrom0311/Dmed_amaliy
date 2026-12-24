// Shifokor API: bugungi qabul, so'rovlarni tasdiqlash/rad etish, ish vaqti, bemor kartasi.
#include "app.hpp"

namespace {
json my_appt(DB& db, const Req& r, const User& u) {
    json a = db.one(std::string(APPT_SELECT) + "WHERE a.id=? AND a.doctor_id=?", {std::stoll(r.matches[1]), u.id});
    if (a.is_null()) fail(404, "Navbat topilmadi");
    return a;
}
void need_status(const json& a, std::initializer_list<const char*> allowed) {
    for (auto s : allowed)
        if (a["status"] == s) return;
    fail(409, "Navbat holati o'zgargan. Sahifani yangilang.");
}
std::string T(const json& a) { return a["ticket"].get<std::string>(); }
}  // namespace

void register_doctor(App& app) {
    DB& db = app.db;

    app.route("GET", "/api/doctor/counts", Access::Doctor, [&](const Req&, Res&, const User& u) {
        return json{{"requests", db.scalar("SELECT COUNT(*) FROM appointments WHERE doctor_id=? AND status IN ('pending','cancel_requested')", {u.id})},
                    {"notifications", db.scalar("SELECT COUNT(*) FROM notifications WHERE user_id=? AND read=0", {u.id})}};
    });

    app.route("GET", "/api/doctor/today", Access::Doctor, [&](const Req&, Res&, const User& u) {
        std::string t = today();
        std::string q = std::string(APPT_SELECT) + "WHERE a.doctor_id=? AND a.date=? ";
        json cur = db.one(q + "AND a.status='in_progress'", {u.id, t});
        json queue = db.query(q + "AND a.status='confirmed' ORDER BY a.time", {u.id, t});
        std::string frontier = queue_frontier(db, u.id, t);
        for (auto& a : queue) a["late"] = !frontier.empty() && a["time"].get<std::string>() < frontier;
        json pending = db.query(std::string(APPT_SELECT) + "WHERE a.doctor_id=? AND a.status='pending' AND a.date>=? ORDER BY a.date, a.time", {u.id, t});
        json stats = {
            {"total", db.scalar("SELECT COUNT(*) FROM appointments WHERE doctor_id=? AND date=? AND status NOT IN ('cancelled','rejected')", {u.id, t})},
            {"waiting", queue.size()},
            {"done", db.scalar("SELECT COUNT(*) FROM appointments WHERE doctor_id=? AND date=? AND status='done'", {u.id, t})},
            {"requests", pending.size()},
            {"no_show", db.scalar("SELECT COUNT(*) FROM appointments WHERE doctor_id=? AND date=? AND status='no_show'", {u.id, t})},
            {"cancel_requests", db.scalar("SELECT COUNT(*) FROM appointments WHERE doctor_id=? AND status='cancel_requested'", {u.id})}};
        return json{{"date", t}, {"auto_min", AUTO_MIN}, {"doctor", doctor_card(db, u.id)}, {"current", cur}, {"queue", queue}, {"pending", pending}, {"stats", stats}};
    });

    app.route("GET", "/api/doctor/requests", Access::Doctor, [&](const Req&, Res&, const User& u) {
        std::string q = std::string(APPT_SELECT) + "WHERE a.doctor_id=? AND a.status=? ORDER BY a.date, a.time";
        return json{{"pending", db.query(q, {u.id, "pending"})}, {"cancel_requests", db.query(q, {u.id, "cancel_requested"})}};
    });

    // ---- Navbat ustidagi amallar ----
    app.route("POST", R"(/api/doctor/appointments/(\d+)/confirm)", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        json a = my_appt(db, r, u);
        need_status(a, {"pending"});
        db.exec("UPDATE appointments SET status='confirmed' WHERE id=?", {a["id"]});
        notify(db, a["patient_id"], u.full_name + " " + T(a) + "-chiptangizni tasdiqladi. " + a["date"].get<std::string>() + ", soat " +
                                        a["time"].get<std::string>() + " — " + a["room"].get<std::string>() + "-xona.", "good");
        audit(db, u.id, "confirm", T(a) + "-chipta tasdiqlandi (" + a["patient"].get<std::string>() + ")");
        return json{{"ok", true}};
    });

    app.route("POST", R"(/api/doctor/appointments/(\d+)/reject)", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        json a = my_appt(db, r, u);
        need_status(a, {"pending"});
        std::string reason = str(body(r), "reason", 300);
        if (reason.size() < 3) fail(400, "Rad etish sababini yozing");
        db.exec("UPDATE appointments SET status='rejected', reject_reason=? WHERE id=?", {reason, a["id"]});
        notify(db, a["patient_id"], u.full_name + " " + T(a) + "-chipta bo'yicha navbatingizni rad etdi. Sabab: " + reason, "bad");
        audit(db, u.id, "reject", T(a) + "-chipta rad etildi: " + reason);
        return json{{"ok", true}};
    });

    app.route("POST", R"(/api/doctor/appointments/(\d+)/call)", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        json a = my_appt(db, r, u);
        need_status(a, {"confirmed"});
        if (a["date"] != today()) fail(400, "Faqat bugungi navbatdagi bemorni chaqirish mumkin");
        if (db.scalar("SELECT COUNT(*) FROM appointments WHERE doctor_id=? AND status='in_progress'", {u.id}))
            fail(409, "Avval qabuldagi bemorni yakunlang");
        db.exec("UPDATE appointments SET status='in_progress', called_at=? WHERE id=?", {now_str(), a["id"]});
        notify(db, a["patient_id"], "Navbatingiz keldi! " + T(a) + "-chipta: " + a["room"].get<std::string>() + "-xonaga kiring.", "good");
        audit(db, u.id, "call", T(a) + "-chipta qabulga chaqirildi");
        return json{{"ok", true}};
    });

    app.route("POST", R"(/api/doctor/appointments/(\d+)/noshow)", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        json a = my_appt(db, r, u);
        need_status(a, {"in_progress", "confirmed"});
        db.exec("UPDATE appointments SET status='no_show', finished_at=? WHERE id=?", {now_str(), a["id"]});
        notify(db, a["patient_id"], T(a) + "-chipta: qabulga kelmadingiz deb belgilandi. Kerak bo'lsa, yangi navbat oling.", "bad");
        audit(db, u.id, "noshow", T(a) + "-chipta: bemor kelmadi");
        return json{{"ok", true}};
    });

    app.route("POST", R"(/api/doctor/appointments/(\d+)/finish)", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        json a = my_appt(db, r, u);
        need_status(a, {"in_progress"});
        json b = body(r);
        std::string dx = str(b, "diagnosis", 300);
        if (dx.size() < 2) fail(400, "Tashxisni yozing");
        db.exec("UPDATE appointments SET status='done', finished_at=? WHERE id=?", {now_str(), a["id"]});
        db.exec("INSERT INTO medical_records(patient_id,doctor_id,appointment_id,date,diagnosis,complaints,treatment,notes) VALUES(?,?,?,?,?,?,?,?)",
                {a["patient_id"], u.id, a["id"], a["date"], dx, str(b, "complaints", 1000), str(b, "treatment", 2000), str(b, "notes", 2000)});
        notify(db, a["patient_id"], "Qabul yakunlandi. " + u.full_name + " xulosasi kasallik tarixingizga qo'shildi.", "good");
        audit(db, u.id, "finish", T(a) + "-chipta yakunlandi, xulosa yozildi");
        return json{{"ok", true}};
    });

    app.route("POST", R"(/api/doctor/appointments/(\d+)/cancel-decision)", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        json a = my_appt(db, r, u);
        need_status(a, {"cancel_requested"});
        json b = body(r);
        if (flag(b, "approve")) {
            db.exec("UPDATE appointments SET status='cancelled' WHERE id=?", {a["id"]});
            notify(db, a["patient_id"], u.full_name + " " + T(a) + "-chiptani bekor qilish so'rovingizni qabul qildi.", "good");
            audit(db, u.id, "cancel.approve", T(a) + "-chipta bekor qilindi (bemor so'rovi)");
        } else {
            std::string reply = str(b, "reply", 300);
            if (reply.size() < 3) fail(400, "Rad etish sababini yozing");
            db.exec("UPDATE appointments SET status='confirmed', cancel_reply=? WHERE id=?", {reply, a["id"]});
            notify(db, a["patient_id"], u.full_name + " bekor qilishni rad etdi, navbat kuchida. Sabab: " + reply, "bad");
            audit(db, u.id, "cancel.reject", T(a) + "-chipta: bekor qilish rad etildi");
        }
        return json{{"ok", true}};
    });

    // ---- Qabul holati va ish vaqti ----
    app.route("PUT", "/api/doctor/accepting", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        bool on = flag(b, "accepting");
        std::string reason = str(b, "reason", 200);
        if (!on && reason.size() < 3) fail(400, "Yozilishni yopish sababini yozing");
        db.exec("UPDATE doctors SET accepting=?, not_accepting_reason=? WHERE user_id=?", {on ? 1 : 0, on ? "" : reason, u.id});
        audit(db, u.id, "accepting", on ? "Yangi yozilish ochildi" : "Yangi yozilish yopildi: " + reason);
        return json{{"ok", true}};
    });

    app.route("GET", "/api/doctor/schedule", Access::Doctor, [&](const Req&, Res&, const User& u) {
        json d = db.one("SELECT slot_minutes, accepting, not_accepting_reason FROM doctors WHERE user_id=?", {u.id});
        json s = doctor_schedule(db, u.id);
        d["days"] = s["days"];
        d["day_offs"] = s["day_offs"];
        return d;
    });

    app.route("PUT", "/api/doctor/schedule", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        long long slot = num(b, "slot_minutes", 20);
        if (slot != 10 && slot != 15 && slot != 20 && slot != 30 && slot != 45 && slot != 60) fail(400, "Qabul davomiyligi noto'g'ri");
        if (!b.contains("days") || !b["days"].is_array()) fail(400, "Jadval yuborilmadi");
        for (auto& d : b["days"]) {
            long long w = num(d, "weekday");
            std::string st = str(d, "start", 5), en = str(d, "end", 5);
            bool on = flag(d, "active");
            if (w < 1 || w > 7) fail(400, "Hafta kuni noto'g'ri");
            if (to_min(st) < 0 || to_min(en) < 0) fail(400, "Vaqt formati noto'g'ri (SS:DD)");
            if (on && to_min(en) - to_min(st) < slot) fail(400, "Ish vaqti tugashi boshlanishidan keyin bo'lishi va kamida bitta qabulga yetishi kerak");
            db.exec("INSERT INTO schedules(doctor_id,weekday,start_time,end_time,active) VALUES(?,?,?,?,?)"
                    " ON CONFLICT(doctor_id,weekday) DO UPDATE SET start_time=excluded.start_time, end_time=excluded.end_time, active=excluded.active",
                    {u.id, w, st, en, on ? 1 : 0});
        }
        db.exec("UPDATE doctors SET slot_minutes=? WHERE user_id=?", {slot, u.id});
        audit(db, u.id, "schedule", "Ish vaqti yangilandi");
        return json{{"ok", true}};
    });

    // Dam olish kuni: o'sha kundagi navbatlar bekor qilinadi va bemorlarga xabar boradi
    app.route("POST", "/api/doctor/dayoffs", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        std::string date = str(b, "date", 10), reason = str(b, "reason", 200);
        if (!valid_date(date) || date < today()) fail(400, "Bugungi yoki keyingi sanani tanlang");
        db.exec("INSERT INTO day_offs(doctor_id,date,reason) VALUES(?,?,?)", {u.id, date, reason});
        json hit = db.query("SELECT id, patient_id, ticket FROM appointments WHERE doctor_id=? AND date=? AND status IN ('pending','confirmed','cancel_requested')",
                            {u.id, date});
        for (auto& a : hit) {
            db.exec("UPDATE appointments SET status='cancelled', cancel_reply=? WHERE id=?", {"Shifokorning dam olish kuni", a["id"]});
            notify(db, a["patient_id"], u.full_name + " " + date + " kuni ishlamaydi" + (reason.empty() ? "" : " (" + reason + ")") + ". " +
                                            a["ticket"].get<std::string>() + "-chiptangiz bekor qilindi, iltimos boshqa kunga navbat oling.", "bad");
        }
        audit(db, u.id, "dayoff", "Dam olish kuni: " + date);
        return json{{"cancelled", hit.size()}};
    });

    app.route("DELETE", R"(/api/doctor/dayoffs/(\d+))", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        db.exec("DELETE FROM day_offs WHERE id=? AND doctor_id=?", {std::stoll(r.matches[1]), u.id});
        return json{{"ok", true}};
    });

    // ---- Bemorlar: faqat shu shifokorga yozilganlar ----
    app.route("GET", "/api/doctor/patients", Access::Doctor, [&](const Req&, Res&, const User& u) {
        return db.query(
            "SELECT p.id, p.full_name, p.phone, p.birth_date, SUM(a.status='done') AS visits, MAX(a.date) AS last_visit "
            "FROM appointments a JOIN users p ON p.id=a.patient_id WHERE a.doctor_id=? GROUP BY p.id ORDER BY last_visit DESC",
            {u.id});
    });

    app.route("GET", R"(/api/doctor/patients/(\d+))", Access::Doctor, [&](const Req& r, Res&, const User& u) {
        long long pid = std::stoll(r.matches[1]);
        if (!db.scalar("SELECT COUNT(*) FROM appointments WHERE doctor_id=? AND patient_id=?", {u.id, pid}))
            fail(403, "Bu bemor sizga yozilmagan — kasallik tarixini ko'rish mumkin emas");
        json recs = db.query(
            "SELECT r.*, du.full_name AS doctor, d.specialty, (r.doctor_id IS NULL) AS own, 0 AS can_delete "
            "FROM medical_records r LEFT JOIN users du ON du.id=r.doctor_id LEFT JOIN doctors d ON d.user_id=r.doctor_id "
            "WHERE r.patient_id=? ORDER BY r.date DESC, r.id DESC", {pid});
        json appts = db.query(std::string(APPT_SELECT) + "WHERE a.patient_id=? AND a.doctor_id=? ORDER BY a.date DESC, a.time DESC", {pid, u.id});
        audit(db, u.id, "record.view", "Bemor kartasi ko'rildi: " + public_user(db, pid)["full_name"].get<std::string>());
        return json{{"patient", public_user(db, pid)}, {"records", recs}, {"appointments", appts}};
    });
}
