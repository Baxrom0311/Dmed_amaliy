// Baza sxemasini yaratish va birinchi ishga tushishda namunaviy ma'lumot qo'shish.
// Ismlar va tashxislar o'ylab topilgan — haqiqiy bemorlar emas.
#include <filesystem>
#include <fstream>
#include <sstream>

#include "app.hpp"
#include "crypto.hpp"

void init_schema(DB& db, const std::string& path) {
    std::ifstream f(std::filesystem::u8path(path), std::ios::binary);
    if (!f) throw std::runtime_error("Sxema fayli topilmadi: " + path);
    std::stringstream ss;
    ss << f.rdbuf();
    db.script(ss.str());
}

namespace {
long long add_user(DB& db, const char* role, const std::string& login, const std::string& pass, const std::string& name, const std::string& phone,
                   const std::string& birth = "", const std::string& gender = "", const std::string& blood = "", const std::string& allergy = "",
                   const std::string& chronic = "", const std::string& address = "") {
    db.exec("INSERT INTO users(role,login,pass_hash,full_name,phone,birth_date,gender,blood_type,allergies,chronic,address,created_at)"
            " VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
            {role, login, crypto::hash_password(pass), name, phone, birth, gender, blood, allergy, chronic, address, add_days(today(), -60) + " 10:00:00"});
    return db.last_id();
}

long long add_doctor(DB& db, const std::string& login, const std::string& name, const std::string& phone, long long dep, const std::string& spec,
                     const std::string& room, int exp, int slot, const std::string& end, bool saturday, const std::string& bio = "") {
    long long id = add_user(db, "doctor", login, "Shifokor2026!", name, phone);
    db.exec("INSERT INTO doctors(user_id,department_id,specialty,room,experience,bio,slot_minutes) VALUES(?,?,?,?,?,?,?)",
            {id, dep, spec, room, exp, bio, slot});
    for (int w = 1; w <= 7; ++w) {
        bool sat = w == 6;
        db.exec("INSERT INTO schedules(doctor_id,weekday,start_time,end_time,active) VALUES(?,?,?,?,?)",
                {id, w, sat ? "09:00" : "08:00", sat ? "13:00" : end, (w <= 5 || (sat && saturday)) ? 1 : 0});
    }
    return id;
}

long long appt(DB& db, long long p, long long d, const std::string& date, const std::string& time, const std::string& st, const std::string& complaint = "",
               const std::string& reject = "", const std::string& cancel = "") {
    db.exec("INSERT INTO appointments(patient_id,doctor_id,date,time,ticket,status,complaint,reject_reason,cancel_reason,created_at)"
            " VALUES(?,?,?,?,?,?,?,?,?,?)",
            {p, d, date, time, make_ticket(db, d, date, time), st, complaint, reject, cancel, add_days(today(), -2) + " 09:1" + std::to_string(time[4] - '0') + ":00"});
    return db.last_id();
}
}  // namespace

void seed_demo(DB& db) {
    db.script("BEGIN");
    const std::string T = today();
    auto D = [&](int n) { return add_days(T, n); };

    db.exec("INSERT INTO hospitals(name,address,hours,phone) VALUES(?,?,?,?)",
            {"Shifo Markaziy Klinikasi", "Toshkent sh., Chilonzor tumani, Bunyodkor ko'chasi 12", "08:00 – 18:00", "+998 71 200 10 10"});
    long long h1 = db.last_id();
    db.exec("INSERT INTO hospitals(name,address,hours,phone) VALUES(?,?,?,?)",
            {"DilMed Oilaviy Poliklinikasi", "Toshkent sh., Yunusobod tumani, Amir Temur ko'chasi 108", "08:00 – 20:00", "+998 71 233 45 45"});
    long long h2 = db.last_id();
    long long dep[9];
    const char* names[] = {"Terapiya", "Kardiologiya", "Nevrologiya", "Pediatriya", "Stomatologiya", "Terapiya", "LOR", "Ginekologiya"};
    for (int i = 0; i < 8; ++i) {
        db.exec("INSERT INTO departments(hospital_id,name) VALUES(?,?)", {i < 5 ? h1 : h2, names[i]});
        dep[i] = db.last_id();
    }

    long long admin = add_user(db, "admin", "admin", "Admin2026!", "Sherzod Umarov", "+998 90 100 00 01");
    long long dr = add_doctor(db, "shifokor", "Aziza Rahimova", "+998 90 200 11 22", dep[0], "Terapevt", "101", 12, 15, "14:00", true,
                              "Umumiy amaliyot shifokori. Shamollash, bosh og'rig'i, qon bosimi va profilaktik ko'riklar.");
    long long kar = add_doctor(db, "karimov", "Bekzod Karimov", "+998 90 200 33 44", dep[1], "Kardiolog", "204", 15, 20, "16:00", false,
                               "Yurak-qon tomir kasalliklari, EKG va qon bosimini nazorat qilish.");
    long long nev = add_doctor(db, "yusupova", "Malika Yusupova", "", dep[2], "Nevrolog", "305", 9, 20, "16:00", false);
    long long ped = add_doctor(db, "toshmatov", "Sardor Toshmatov", "", dep[3], "Pediatr", "112", 7, 20, "16:00", false);
    db.exec("UPDATE doctors SET accepting=0, not_accepting_reason=? WHERE user_id=?", {"Malaka oshirish kursida, 10-yanvargacha", ped});
    long long sto = add_doctor(db, "aliyeva", "Nodira Aliyeva", "", dep[4], "Stomatolog", "015", 11, 30, "16:00", false);
    long long ter2 = add_doctor(db, "ergashev", "Javlon Ergashev", "", dep[5], "Terapevt", "201", 6, 15, "16:00", true);
    long long lor = add_doctor(db, "saidova", "Gulnora Saidova", "", dep[6], "LOR (otorinolaringolog)", "210", 13, 20, "16:00", false);
    long long gin = add_doctor(db, "qodirova", "Shahnoza Qodirova", "", dep[7], "Ginekolog", "301", 18, 30, "16:00", false);
    db.exec("INSERT INTO day_offs(doctor_id,date,reason) VALUES(?,?,?)", {dr, D(9), "Tibbiy konferensiya"});

    long long me = add_user(db, "patient", "bemor", "Bemor2026!", "Dilfuza Rasulova", "+998 93 555 12 34", "1996-04-12", "ayol", "A(II) Rh+", "Penitsillin", "",
                            "Toshkent sh., Chilonzor 9-kvartal");
    struct P { const char *n, *g, *b, *blood, *chronic; };
    P ps[] = {{"Akmal Nazarov", "erkak", "1985-02-03", "O(I) Rh+", ""},       {"Zarina Xolmatova", "ayol", "1990-07-21", "A(II) Rh+", ""},
              {"Otabek Sobirov", "erkak", "1978-11-30", "B(III) Rh+", ""},     {"Madina Ismoilova", "ayol", "2001-01-15", "AB(IV) Rh+", ""},
              {"Jasur Qosimov", "erkak", "1969-05-09", "A(II) Rh−", "Gipertoniya"}, {"Feruza Abdullayeva", "ayol", "1988-09-02", "O(I) Rh+", ""},
              {"Rustam Mirzayev", "erkak", "1995-12-19", "A(II) Rh+", ""},     {"Kamola Tursunova", "ayol", "1999-03-27", "B(III) Rh+", ""},
              {"Bobur Hakimov", "erkak", "1982-08-08", "AB(IV) Rh+", ""}};
    long long pid[9];
    for (int i = 0; i < 9; ++i) {
        char phone[32];
        std::snprintf(phone, sizeof phone, "+998 9%d 4%d%d 2%d 1%d", i, i, i, i, i);
        pid[i] = add_user(db, "patient", "bemor" + std::to_string(i + 2), "Bemor2026!", ps[i].n, phone, ps[i].b, ps[i].g, ps[i].blood, "", ps[i].chronic);
    }

    // Bugungi navbat (Aziza Rahimova, 15 daqiqalik): 011 qabulda, 014 — bemor
    appt(db, pid[0], dr, T, "08:00", "done");
    appt(db, pid[1], dr, T, "09:00", "done");
    appt(db, pid[2], dr, T, "09:30", "no_show");
    appt(db, pid[3], dr, T, "10:15", "done");
    appt(db, pid[0], dr, T, "10:30", "in_progress", "Yo'tal, tomoq og'rig'i");
    appt(db, pid[1], dr, T, "10:45", "confirmed", "Bosh aylanishi");
    appt(db, pid[4], dr, T, "11:00", "confirmed", "Profilaktik ko'rik");
    appt(db, me, dr, T, "11:15", "confirmed", "Harorat 37.8, holsizlik");
    appt(db, pid[5], dr, T, "11:30", "pending", "Qon bosimi oshishi");
    appt(db, pid[6], dr, D(1), "09:00", "pending", "Oshqozon og'rig'i");
    appt(db, pid[7], dr, D(2), "08:30", "cancel_requested", "", "", "Xizmat safariga ketyapman");
    long long a1 = appt(db, me, dr, D(-90), "09:15", "done");
    long long a2 = appt(db, me, kar, D(-40), "10:00", "done");
    appt(db, me, nev, D(-15), "14:00", "rejected", "", "Kun to'liq band");
    appt(db, pid[2], kar, T, "09:00", "in_progress");
    appt(db, pid[3], kar, T, "09:20", "confirmed");
    appt(db, pid[4], nev, T, "10:00", "confirmed");
    appt(db, pid[5], sto, T, "11:00", "in_progress");
    appt(db, pid[6], ter2, T, "08:30", "confirmed");
    appt(db, pid[7], lor, T, "09:00", "confirmed");
    appt(db, pid[8], gin, T, "10:30", "in_progress");

    db.exec("INSERT INTO medical_records(patient_id,doctor_id,appointment_id,date,diagnosis,complaints,treatment,notes) VALUES(?,?,?,?,?,?,?,?)",
            {me, dr, a1, D(-90), "O'tkir respirator virusli infeksiya (O'RVI)", "Harorat 38.2, yo'tal, holsizlik",
             "Paratsetamol 500 mg kuniga 3 mahal, ko'p iliq suyuqlik", "5 kun uy rejimi. Yaxshilanmasa qayta ko'rik."});
    db.exec("INSERT INTO medical_records(patient_id,doctor_id,appointment_id,date,diagnosis,complaints,treatment,notes) VALUES(?,?,?,?,?,?,?,?)",
            {me, kar, a2, D(-40), "Arterial gipotoniya", "Bosh aylanishi, ertalab holsizlik", "EKG — me'yorda. Dori talab etilmaydi.",
             "Kuniga 2 litr suv, uyquni tartibga solish. 3 oydan keyin nazorat."});
    db.exec("INSERT INTO medical_records(patient_id,date,title,notes) VALUES(?,?,?,?)",
            {me, D(-200), "Appenditsit (operatsiya)", "Respublika shoshilinch tibbiy yordam markazida laparoskopik operatsiya."});

    notify(db, me, "Aziza Rahimova 014-chiptangizni tasdiqladi. Bugun soat 11:15 da, 101-xona.", "good");
    notify(db, me, "Malika Yusupova navbatingizni rad etdi. Sabab: Kun to'liq band", "bad");
    db.exec("UPDATE notifications SET read=1 WHERE user_id=? AND kind='bad'", {me});
    notify(db, dr, std::string(ps[7].n) + " " + make_ticket(db, dr, D(2), "08:30") + "-chiptani bekor qilishni so'radi: Xizmat safariga ketyapman");
    audit(db, admin, "setup", "Namunaviy ma'lumotlar bilan baza yaratildi");
    db.script("COMMIT");
}

std::string seed_clean(DB& db) {
    std::string pw = "Admin-" + crypto::random_hex(4);
    db.script("BEGIN");
    add_user(db, "admin", "admin", pw, "Administrator", "");
    audit(db, 0, "setup", "Toza baza yaratildi");
    db.script("COMMIT");
    return pw;
}
