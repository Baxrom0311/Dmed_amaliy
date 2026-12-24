// Baza sxemasini yaratish va birinchi ishga tushishda namunaviy ma'lumot qo'shish.
// Ismlar va baholar o'ylab topilgan — haqiqiy talabalar emas.
#include <algorithm>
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
void default_scale(DB& db) {
    struct S { const char* l; int min; double p; };
    for (S s : {S{"A", 90, 4.0}, {"A-", 85, 3.67}, {"B+", 80, 3.33}, {"B", 75, 3.0}, {"B-", 70, 2.67}, {"C+", 65, 2.33},
                {"C", 60, 2.0}, {"C-", 55, 1.67}, {"D", 50, 1.0}, {"F", 0, 0.0}})
        db.exec("INSERT OR REPLACE INTO grade_scale(letter,min_score,points) VALUES(?,?,?)", {s.l, s.min, s.p});
    db.exec("INSERT OR REPLACE INTO settings(key,value) VALUES('program_credits','240')");
}

long long add_user(DB& db, const char* role, const std::string& login, const std::string& hash, const std::string& name,
                   json group = nullptr, const std::string& dep = "") {
    db.exec("INSERT INTO users(role,login,pass_hash,full_name,group_id,department,created_at) VALUES(?,?,?,?,?,?,?)",
            {role, login, hash, name, group, dep, add_days_now(-500)});
    return db.last_id();
}

// Takrorlanadigan "tasodifiy" sonlar: har ishga tushishda bir xil namunaviy baholar
struct Rng {
    unsigned long long s;
    int next(int lo, int hi) {
        s = s * 6364136223846793005ULL + 1442695040888963407ULL;
        return lo + (int)((s >> 33) % (unsigned long long)(hi - lo + 1));
    }
};
}  // namespace

void seed_demo(DB& db) {
    db.script("BEGIN");
    default_scale(db);

    // ---- Guruhlar va semestrlar ----
    struct G { const char* name; const char* fac; };
    std::vector<long long> groups;
    for (G g : {G{"211-guruh", "Dasturiy injiniring"}, {"212-guruh", "Kompyuter injiniringi"}, {"213-guruh", "Axborot xavfsizligi"}}) {
        db.exec("INSERT INTO groups(name,faculty,year) VALUES(?,?,2)", {g.name, g.fac});
        groups.push_back(db.last_id());
    }
    std::vector<long long> sems;
    const char* sem_names[] = {"1-semestr · 2024 kuz", "2-semestr · 2025 bahor", "3-semestr · 2025 kuz", "4-semestr · 2026 bahor"};
    for (int i = 0; i < 4; ++i) {
        db.exec("INSERT INTO semesters(name,ord,is_current,locked) VALUES(?,?,?,?)", {sem_names[i], i + 1, i == 3 ? 1 : 0, i < 2 ? 1 : 0});
        sems.push_back(db.last_id());
    }

    // ---- Foydalanuvchilar ----
    add_user(db, "admin", "admin", crypto::hash_password("Admin2026!"), "Nodira Azimova", nullptr, "O'quv bo'limi");
    std::string th = crypto::hash_password("Oqituvchi2026!");
    long long qodirov = add_user(db, "teacher", "oqituvchi", th, "Rustam Qodirov", nullptr, "Dasturiy injiniring kafedrasi");
    long long saidova = add_user(db, "teacher", "saidova", th, "Nargiza Saidova", nullptr, "Oliy matematika kafedrasi");
    long long karimova = add_user(db, "teacher", "karimova", th, "Laylo Karimova", nullptr, "Xorijiy tillar kafedrasi");
    long long rahimov = add_user(db, "teacher", "rahimov", th, "Bobur Rahimov", nullptr, "Fizika kafedrasi");
    long long tosheva = add_user(db, "teacher", "tosheva", th, "Gulnoza Tosheva", nullptr, "Ijtimoiy fanlar kafedrasi");
    long long mirzayev = add_user(db, "teacher", "mirzayev", th, "Sardor Mirzayev", nullptr, "Kompyuter tizimlari kafedrasi");

    std::string sh = crypto::hash_password("Talaba2026!");  // namunaviy talabalarning hammasi uchun bir xil parol
    const char* names[3][8] = {
        {"Dilfuza Kamoladdinova", "Azizbek Tursunov", "Otabek Yo'ldoshev", "Malika Ergasheva", "Jasur Olimov", "Sevara Nazarova", "Sherzod Aliyev", "Madina Xolmatova"},
        {"Bekzod Karimov", "Zarina Usmonova", "Doniyor Rasulov", "Nilufar Ahmedova", "Ulug'bek Sobirov", "Kamola Rustamova", "Farrux Ismoilov", "Shahnoza Qosimova"},
        {"Javohir Murodov", "Gulshan Tojiyeva", "Sanjar Hamidov", "Ozoda Yusupova", "Akmal Normatov", "Feruza Abdullayeva", "Islom Zokirov", "Mohira Saidova"}};
    // Har talabaning "o'zlashtirish darajasi" (o'rtacha ball atrofi)
    const int ability[3][8] = {{86, 89, 74, 80, 55, 92, 68, 78}, {84, 90, 71, 77, 62, 81, 58, 88}, {79, 73, 66, 85, 48, 70, 76, 83}};
    std::vector<std::vector<long long>> students(3);
    long long dilfuza = 0, otabek = 0, zarina = 0;
    for (int g = 0; g < 3; ++g)
        for (int i = 0; i < 8; ++i) {
            std::string login = (g == 0 && i == 0) ? "talaba" : "t" + std::to_string(211 + g) + "_" + std::to_string(i + 1);
            long long id = add_user(db, "student", login, sh, names[g][i], groups[g]);
            students[g].push_back(id);
            if (g == 0 && i == 0) dilfuza = id;
            if (g == 0 && i == 2) otabek = id;
            if (g == 1 && i == 1) zarina = id;
        }

    // ---- O'quv reja: har semestr fanlari (hamma guruh uchun bir xil) ----
    struct C { const char* code; const char* name; int cr; long long t; };
    std::vector<std::vector<C>> plan = {
        {{"MATH101", "Oliy matematika I", 6, saidova}, {"CS101", "Dasturlash asoslari", 6, qodirov}, {"ENG101", "Ingliz tili (A2)", 4, karimova},
         {"PHYS101", "Fizika", 5, rahimov}, {"HIST101", "O'zbekiston tarixi", 3, tosheva}},
        {{"MATH102", "Oliy matematika II", 6, saidova}, {"CS102", "Obyektga yo'naltirilgan dasturlash", 6, qodirov}, {"ENG102", "Ingliz tili (B1)", 4, karimova},
         {"CS110", "Diskret matematika", 5, saidova}, {"PHIL101", "Falsafa", 3, tosheva}},
        {{"CS201", "Ma'lumotlar tuzilmasi", 6, qodirov}, {"MATH201", "Ehtimollar nazariyasi", 5, saidova}, {"ENG201", "Ingliz tili (B2)", 4, karimova},
         {"CS210", "Kompyuter arxitekturasi", 5, mirzayev}, {"ECON101", "Iqtisodiyot asoslari", 3, tosheva}},
        {{"CS220", "Veb dasturlash", 5, qodirov}, {"CS230", "Ma'lumotlar bazalari", 6, mirzayev}, {"MATH202", "Sonli usullar", 5, saidova},
         {"ENG202", "Akademik yozuv", 4, karimova}, {"CS240", "Operatsion tizimlar", 5, mirzayev}}};

    Rng rng{20260311ULL};
    std::string now = now_str();
    long long otabek_cs201 = 0, zarina_cs220 = 0, dilfuza_eng201 = 0;
    for (int s = 0; s < 4; ++s)
        for (int g = 0; g < 3; ++g)
            for (auto& c : plan[s]) {
                db.exec("INSERT INTO subjects(code,name,credits,semester_id,group_id,teacher_id) VALUES(?,?,?,?,?,?)",
                        {c.code, c.name, c.cr, sems[s], groups[g], c.t});
                long long sub = db.last_id();
                std::string code = c.code;
                // Joriy semestrda: CS240 hali baholanmagan, CS220 faqat 212-guruhda baholangan
                bool graded = s < 3 || (code != "CS240" && (code != "CS220" || g == 1));
                for (int i = 0; i < 8; ++i) {
                    long long st = students[g][i];
                    json score = nullptr;
                    if (graded) {
                        int base = ability[g][i] + s * 2;  // yildan-yilga biroz o'sish
                        score = std::clamp(base + rng.next(-11, 9), 31, 100);
                    }
                    db.exec("INSERT INTO enrollments(subject_id,student_id,score,graded_at,graded_by) VALUES(?,?,?,?,?)",
                            {sub, st, score, score.is_null() ? json(nullptr) : json(add_days_now(-(3 - s) * 150 - 20)),
                             score.is_null() ? json(nullptr) : json(c.t)});
                    long long eid = db.last_id();
                    if (st == otabek && code == "CS201") otabek_cs201 = eid;
                    if (st == zarina && code == "CS220") zarina_cs220 = eid;
                    if (st == dilfuza && code == "ENG201") dilfuza_eng201 = eid;
                }
            }

    // ---- E'tirozlar: o'qituvchi (Qodirov) uchun 2 ta ochiq, talaba uchun 1 ta ko'rib chiqilgan ----
    auto appeal = [&](long long eid, const char* reason, const char* status, const char* reply) {
        json e = db.one("SELECT score FROM enrollments WHERE id=?", {eid});
        db.exec("INSERT INTO appeals(enrollment_id,reason,status,old_score,reply,created_at,resolved_at) VALUES(?,?,?,?,?,?,?)",
                {eid, reason, status, e["score"], reply, add_days_now(-2), std::string(status) == "pending" ? json(nullptr) : json(add_days_now(-1))});
    };
    appeal(otabek_cs201, "Laboratoriya ishi №3 hisobga olinmagan, men uni muddatida topshirgan edim.", "pending", "");
    appeal(zarina_cs220, "Yakuniy loyiha himoyasida qo'shimcha savollarga to'liq javob berganman, ball pastroq qo'yilgan deb o'ylayman.", "pending", "");
    appeal(dilfuza_eng201, "Essay qismi qayta tekshirilishini so'rayman.", "rejected", "Essay qayta tekshirildi: ball to'g'ri qo'yilgan, mezonlar bo'yicha 14/20.");

    // ---- Bildirishnomalar va jurnal ----
    notify(db, dilfuza, "«Ma'lumotlar bazalari» fanidan baho qo'yildi.", "good");
    notify(db, dilfuza, "«Ingliz tili (B2)» bo'yicha e'tirozingiz ko'rib chiqildi.", "warn");
    notify(db, qodirov, "Otabek Yo'ldoshev «Ma'lumotlar tuzilmasi» fani bahosiga e'tiroz bildirdi.", "warn");
    notify(db, qodirov, "Zarina Usmonova «Veb dasturlash» fani bahosiga e'tiroz bildirdi.", "warn");
    notify(db, qodirov, "211 va 213-guruhlarda «Veb dasturlash» baholari hali kiritilmagan.", "info");
    audit(db, 1, "semester.current", std::string("Joriy semestr: ") + sem_names[3]);
    audit(db, qodirov, "grades.save", "Baho qo'ydi: Veb dasturlash (212-guruh): 8 ta baho");
    audit(db, mirzayev, "grades.save", "Baho qo'ydi: Ma'lumotlar bazalari (211-guruh): 8 ta baho");
    db.script("COMMIT");
    (void)now;
}

std::string seed_clean(DB& db) {
    std::string pw = "Admin-" + crypto::random_hex(4);
    db.script("BEGIN");
    default_scale(db);
    db.exec("INSERT INTO semesters(name,ord,is_current) VALUES('1-semestr',1,1)");
    db.exec("INSERT INTO users(role,login,pass_hash,full_name,department) VALUES('admin','admin',?,'Administrator','O''quv bo''limi')",
            {crypto::hash_password(pw)});
    db.script("COMMIT");
    return pw;
}
