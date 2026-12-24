// Umumiy turlar va yordamchi funksiyalar: foydalanuvchi, xatolar, marshrut qo'shish, sana/vaqt.
#pragma once
#include <functional>
#include <string>

#include "db.hpp"
#include "httplib.h"
#include "json.hpp"

using json = nlohmann::json;
using Req = httplib::Request;
using Res = httplib::Response;

// Kirgan foydalanuvchi
struct User {
    long long id = 0;
    std::string role;  // patient | doctor | admin
    std::string login;
    std::string full_name;
};

// Handler ichida tashlansa, mijozga {"error": msg} va status qaytadi
struct ApiError {
    int status;
    std::string msg;
};
[[noreturn]] inline void fail(int status, const std::string& msg) { throw ApiError{status, msg}; }

// Marshrut turi: kim kira oladi
enum class Access { Public, AnyUser, Patient, Doctor, Admin };
using Handler = std::function<json(const Req&, Res&, const User&)>;

struct App {
    httplib::Server& svr;
    DB& db;
    void route(const char* method, const std::string& pattern, Access acc, Handler h);
};

// ---- JSON tanadan qiymat olish ----
json body(const Req& r);
std::string str(const json& b, const char* key, size_t max_len = 500);  // trim qilingan satr
long long num(const json& b, const char* key, long long def = 0);
bool flag(const json& b, const char* key);

// ---- Sana va vaqt (mahalliy vaqt) ----
std::string today();                         // YYYY-MM-DD
std::string now_str();                       // YYYY-MM-DD HH:MM:SS
std::string add_days(const std::string& ymd, int days);
int weekday(const std::string& ymd);         // 1 = dushanba ... 7 = yakshanba
int to_min(const std::string& hhmm);         // "09:30" -> 570, noto'g'ri bo'lsa -1
std::string from_min(int m);
bool valid_date(const std::string& ymd);
int now_minutes();

// ---- Umumiy amallar ----
void notify(DB& db, long long user_id, const std::string& text, const std::string& kind = "info");
void audit(DB& db, long long user_id, const std::string& action, const std::string& details);
json public_user(DB& db, long long id);

// ---- Navbat mantig'i (navbat.cpp) ----
extern const char* APPT_SELECT;    // navbat + shifokor + bemor ma'lumotlari
extern const char* DOCTOR_SELECT;  // shifokor kartasi
json doctor_card(DB& db, long long id);
json doctor_schedule(DB& db, long long id);
json free_slots(DB& db, long long doctor_id, const std::string& date);
std::string make_ticket(DB& db, long long doctor_id, const std::string& date, const std::string& time);
// Avtomatik qoidalar (har so'rovda tekshiriladi):
//  - qabulgacha AUTO_MIN daqiqa qolganda javobsiz yangi navbat tasdiqlanadi, javobsiz bekor so'rovi qabul qilinadi;
//  - o'tgan kunlardan qolgan tasdiqlangan navbat "kelmadi" bo'ladi.
constexpr int AUTO_MIN = 60;
void auto_rules(DB& db);
std::string queue_frontier(DB& db, long long doctor_id, const std::string& date);
json patient_ticket(DB& db, long long patient_id);

// ---- Marshrutlar ----
void register_auth(App& app);
void register_common(App& app);
void register_patient(App& app);
void register_doctor(App& app);
void register_admin(App& app);

// ---- Baza: sxema va namunaviy ma'lumot ----
void init_schema(DB& db, const std::string& schema_path);
void seed_demo(DB& db);
std::string seed_clean(DB& db);  // faqat admin; yangi parolni qaytaradi
