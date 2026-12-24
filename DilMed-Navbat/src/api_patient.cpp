// Bemor API: bosh sahifa chiptasi, navbat olish va bekor qilish, kasallik tarixi.
#include "app.hpp"

void register_patient(App& app) {
    DB& db = app.db;

    app.route("GET", "/api/patient/home", Access::Patient, [&](const Req&, Res&, const User& u) {
        json hosp = db.query("SELECT * FROM hospitals ORDER BY id");
        json ticket = patient_ticket(db, u.id);
        long long tid = ticket.is_null() ? 0 : ticket["id"].get<long long>();
        json next = db.one(std::string(APPT_SELECT) +
                               "WHERE a.patient_id=? AND a.id<>? AND a.date>=? AND a.status IN ('pending','confirmed','cancel_requested')"
                               " ORDER BY a.date, a.time LIMIT 1",
                           {u.id, tid, today()});
        json rec = db.one("SELECT r.date, r.title, r.diagnosis, COALESCE(du.full_name,'') AS doctor FROM medical_records r"
                          " LEFT JOIN users du ON du.id=r.doctor_id WHERE r.patient_id=? ORDER BY r.date DESC, r.id DESC LIMIT 1",
                          {u.id});
        json med = db.one("SELECT blood_type, allergies, chronic FROM users WHERE id=?", {u.id});
        return json{{"ticket", ticket}, {"hospitals", hosp}, {"next", next}, {"last_record", rec}, {"medical", med}};
    });

    app.route("GET", "/api/patient/appointments", Access::Patient, [&](const Req&, Res&, const User& u) {
        return db.query(std::string(APPT_SELECT) + "WHERE a.patient_id=? ORDER BY a.date DESC, a.time DESC", {u.id});
    });

    // ---- Navbat olish ----
    app.route("POST", "/api/patient/appointments", Access::Patient, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        long long did = num(b, "doctor_id");
        std::string date = str(b, "date", 10), time = str(b, "time", 5), complaint = str(b, "complaint", 500);
        json d = doctor_card(db, did);
        if (d["active"] == 0) fail(400, "Shifokor hozir ishlamaydi");
        if (d["accepting"] == 0) fail(400, "Shifokor yangi bemor qabul qilmayapti: " + d["not_accepting_reason"].get<std::string>());
        std::string t = today();
        if (!valid_date(date) || date < t) fail(400, "Sana noto'g'ri yoki o'tib ketgan");
        if (date > add_days(t, 30)) fail(400, "Faqat 30 kun oldinga navbat olish mumkin");
        json slots = free_slots(db, did, date);
        if (!slots["working"].get<bool>()) fail(400, slots["reason"].get<std::string>());
        bool ok = false;
        for (auto& s : slots["slots"])
            if (s["time"] == time) { ok = s["free"].get<bool>(); break; }
        if (!ok) fail(409, "Bu vaqt band yoki o'tib ketgan. Boshqa vaqtni tanlang.");
        if (db.scalar("SELECT COUNT(*) FROM appointments WHERE patient_id=? AND doctor_id=? AND date=?"
                      " AND status IN ('pending','confirmed','cancel_requested','in_progress')", {u.id, did, date}))
            fail(409, "Shu kunga bu shifokorda navbatingiz bor");
        if (db.scalar("SELECT COUNT(*) FROM appointments WHERE patient_id=? AND date>=?"
                      " AND status IN ('pending','confirmed','cancel_requested')", {u.id, t}) >= 3)
            fail(409, "Bir vaqtda ko'pi bilan 3 ta faol navbat olish mumkin");
        std::string ticket = make_ticket(db, did, date, time);
        db.exec("INSERT INTO appointments(patient_id,doctor_id,date,time,ticket,complaint) VALUES(?,?,?,?,?,?)",
                {u.id, did, date, time, ticket, complaint});
        long long id = db.last_id();
        notify(db, did, u.full_name + " " + ticket + "-chipta oldi (" + date + ", " + time + "). Tasdiqlashingiz kutilmoqda.");
        audit(db, u.id, "book", d["full_name"].get<std::string>() + " — " + ticket + "-chipta olindi (" + date + " " + time + ")");
        return db.one(std::string(APPT_SELECT) + "WHERE a.id=?", {id});
    });

    // ---- Bekor qilish: tasdiqlanmagan — darhol, tasdiqlangan — shifokor roziligi bilan ----
    app.route("POST", R"(/api/patient/appointments/(\d+)/cancel)", Access::Patient, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        std::string reason = str(b, "reason", 300);
        json a = db.one(std::string(APPT_SELECT) + "WHERE a.id=? AND a.patient_id=?", {std::stoll(r.matches[1]), u.id});
        if (a.is_null()) fail(404, "Navbat topilmadi");
        std::string st = a["status"];
        if (st == "pending") {
            db.exec("UPDATE appointments SET status='cancelled', cancel_reason=? WHERE id=?", {reason, a["id"]});
            notify(db, a["doctor_id"], u.full_name + " " + a["ticket"].get<std::string>() + "-chiptani bekor qildi.");
            audit(db, u.id, "cancel", a["ticket"].get<std::string>() + "-chipta bekor qilindi");
            return json{{"status", "cancelled"}};
        }
        if (st == "confirmed") {
            if (reason.size() < 3) fail(400, "Bekor qilish sababini yozing");
            db.exec("UPDATE appointments SET status='cancel_requested', cancel_reason=?, cancel_reply='' WHERE id=?", {reason, a["id"]});
            notify(db, a["doctor_id"], u.full_name + " " + a["ticket"].get<std::string>() + "-chiptani bekor qilishni so'radi: " + reason);
            audit(db, u.id, "cancel.request", a["ticket"].get<std::string>() + "-chipta uchun bekor qilish so'raldi");
            return json{{"status", "cancel_requested"}};
        }
        fail(400, "Bu navbatni endi bekor qilib bo'lmaydi");
    });

    // ---- Kasallik tarixi ----
    app.route("GET", "/api/patient/records", Access::Patient, [&](const Req&, Res&, const User& u) {
        return db.query(
            "SELECT r.*, du.full_name AS doctor, d.specialty, (r.doctor_id IS NULL) AS own, (r.doctor_id IS NULL) AS can_delete "
            "FROM medical_records r LEFT JOIN users du ON du.id=r.doctor_id LEFT JOIN doctors d ON d.user_id=r.doctor_id "
            "WHERE r.patient_id=? ORDER BY r.date DESC, r.id DESC",
            {u.id});
    });

    app.route("POST", "/api/patient/records", Access::Patient, [&](const Req& r, Res&, const User& u) {
        json b = body(r);
        std::string date = str(b, "date", 10), title = str(b, "title", 200), notes = str(b, "notes", 2000);
        if (!valid_date(date) || date > today()) fail(400, "Sana noto'g'ri");
        if (title.size() < 2) fail(400, "Sarlavha yoki tashxisni yozing");
        db.exec("INSERT INTO medical_records(patient_id,date,title,notes) VALUES(?,?,?,?)", {u.id, date, title, notes});
        audit(db, u.id, "record.add", "Shaxsiy yozuv qo'shildi: " + title);
        return json{{"id", db.last_id()}};
    });

    app.route("DELETE", R"(/api/patient/records/(\d+))", Access::Patient, [&](const Req& r, Res&, const User& u) {
        int n = db.exec("DELETE FROM medical_records WHERE id=? AND patient_id=? AND doctor_id IS NULL", {std::stoll(r.matches[1]), u.id});
        if (!n) fail(404, "Yozuv topilmadi yoki uni o'chirib bo'lmaydi (shifokor xulosasi)");
        return json{{"ok", true}};
    });
}
