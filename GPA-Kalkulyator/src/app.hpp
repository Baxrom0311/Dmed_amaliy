// Umumiy turlar va yordamchilar: foydalanuvchi, xatolar, marshrut qo'shish, GPA hisoblash.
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
    std::string role;  // student | teacher | admin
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
enum class Access { Public, AnyUser, Student, Teacher, Admin };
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
bool has(const json& b, const char* key);
long long id_of(const Req& r, int i = 1);
std::string now_str();  // YYYY-MM-DD HH:MM:SS
std::string add_days_now(int days);

// ---- Umumiy amallar ----
void notify(DB& db, long long user_id, const std::string& text, const std::string& kind = "info");
void audit(DB& db, long long user_id, const std::string& action, const std::string& details);
json public_user(DB& db, long long id);
bool valid_login(const std::string& login);

// ---- GPA (gpa.cpp) ----
constexpr double MAX_POINTS = 4.0;
struct Grade { std::string letter; double points; };
json scale(DB& db);                                  // [{letter,min_score,points}] — kattadan kichikka
Grade grade_of(const json& scale, double score);     // ballga mos harf va ochko
double round2(double x);
// Talabaning barcha semestrlari, fanlari va GPA'si
json student_summary(DB& db, long long student_id);
// Faqat umumiy GPA va kreditlar (tez): {gpa, credits, points}
json student_gpa(DB& db, long long student_id);
// Maqsad GPA uchun qolgan fanlardan kerakli o'rtacha ochko
json target_calc(DB& db, long long student_id, double target, bool current_only);
// Guruhdagi o'rni: {rank, of}
json group_rank(DB& db, long long student_id);
// Talabani guruhining joriy va keyingi semestr fanlariga yozish
void enroll_student_in_group(DB& db, long long student_id, long long group_id);
long long current_semester(DB& db);
long long setting_int(DB& db, const std::string& key, long long def);

// ---- Marshrutlar ----
void register_auth(App& app);
void register_common(App& app);
void register_student(App& app);
void register_teacher(App& app);
void register_admin(App& app);

// ---- Baza: sxema va namunaviy ma'lumot ----
void init_schema(DB& db, const std::string& schema_path);
void seed_demo(DB& db);
std::string seed_clean(DB& db);  // faqat admin va shkala; yangi parolni qaytaradi
