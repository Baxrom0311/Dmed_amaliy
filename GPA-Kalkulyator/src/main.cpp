// GPA-Kalkulyator — talabalar GPA hisobi: o'qituvchi baho qo'yadi, GPA o'zi hisoblanadi.
// Server: C++17 + cpp-httplib, baza: SQLite. Brauzer oynalari static/ papkasida (HTML, CSS, JS).
//
// Ishga tushirish:  GPA-Kalkulyator            (http://localhost:5100, brauzer o'zi ochiladi)
//   --port 8080     boshqa port
//   --lan           tarmoqdagi boshqa kompyuterlar ham kira olsin (masalan, kompyuter sinfi)
//   --no-browser    brauzerni ochmaslik
//   --toza          eski bazani zaxiraga olib, faqat admin bilan toza baza yaratish
#include <filesystem>
#include <iostream>
#include <string>

#include "app.hpp"

#ifdef _WIN32
#include <windows.h>
#include <shellapi.h>
#endif

namespace fs = std::filesystem;

// Windows'da ham yo'lni UTF-8 ko'rinishida beramiz (httplib va SQLite shuni kutadi; kirill harfli papkalar uchun muhim)
static std::string u8(const fs::path& p) { return p.u8string(); }

static fs::path exe_dir() {
#ifdef _WIN32
    wchar_t buf[MAX_PATH];
    GetModuleFileNameW(nullptr, buf, MAX_PATH);
    return fs::path(buf).parent_path();
#else
    std::error_code ec;
    fs::path p = fs::read_symlink("/proc/self/exe", ec);
    return ec ? fs::current_path() : p.parent_path();
#endif
}

// static/ va sql/ papkalari bor joyni topish (exe yonida yoki bir pog'ona yuqorida, masalan build/ ichidan ishga tushirilsa)
static fs::path find_root() {
    for (fs::path p : {exe_dir(), exe_dir().parent_path(), fs::current_path()})
        if (fs::exists(p / "static" / "index.html") && fs::exists(p / "sql" / "schema.sql")) return p;
    return exe_dir();
}

static void open_browser(const std::string& url) {
#ifdef _WIN32
    ShellExecuteA(nullptr, "open", url.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
#elif defined(__APPLE__)
    if (std::system(("open " + url + " >/dev/null 2>&1 &").c_str())) {}
#else
    if (std::system(("xdg-open " + url + " >/dev/null 2>&1 &").c_str())) {}
#endif
}

int main(int argc, char** argv) {
#ifdef _WIN32
    SetConsoleOutputCP(CP_UTF8);
#endif
    int port = 5100;
    bool lan = false, browser = true, clean = false;
    for (int i = 1; i < argc; ++i) {
        std::string a = argv[i];
        if (a == "--port" && i + 1 < argc) port = std::atoi(argv[++i]);
        else if (a == "--lan") lan = true;
        else if (a == "--no-browser") browser = false;
        else if (a == "--toza") clean = true;
        else if (a == "--help" || a == "-h") {
            std::cout << "GPA-Kalkulyator [--port N] [--lan] [--no-browser] [--toza]\n";
            return 0;
        }
    }

    try {
        fs::path root = find_root();
        fs::path data = root / "data";
        fs::create_directories(data);
        fs::path dbfile = data / "gpa.db";

        if (clean && fs::exists(dbfile)) {
            std::string stamp = now_str();
            for (auto& c : stamp) if (c == ':' || c == ' ') c = '-';
            fs::path bak = data / fs::u8path("gpa-zaxira-" + stamp + ".db");
            fs::rename(dbfile, bak);
            for (const char* ext : {"-wal", "-shm"}) fs::remove(fs::u8path(u8(dbfile) + ext));
            std::cout << "Eski baza zaxiraga olindi: " << u8(bak) << "\n";
        }

        bool fresh = !fs::exists(dbfile);
        DB db(u8(dbfile));
        init_schema(db, u8(root / "sql" / "schema.sql"));
        if (fresh) {
            if (clean) {
                std::string pw = seed_clean(db);
                std::cout << "\n  Toza baza yaratildi. Admin login: admin   parol: " << pw << "\n"
                          << "  Parolni yozib oling va kirgach Profil bo'limida o'zgartiring.\n\n";
            } else {
                std::cout << "Namunaviy ma'lumotlar bilan yangi baza yaratilmoqda...\n";
                seed_demo(db);
            }
        }

        httplib::Server svr;
        App app{svr, db};
        register_auth(app);
        register_common(app);
        register_student(app);
        register_teacher(app);
        register_admin(app);

        svr.Get("/api/.*", [](const Req&, Res& res) {
            res.status = 404;
            res.set_content(R"({"error":"Bunday API yo'q"})", "application/json; charset=utf-8");
        });
        if (!svr.set_mount_point("/", u8(root / "static")))
            throw std::runtime_error("static/ papkasi topilmadi: " + u8(root / "static"));
        svr.set_file_request_handler([](const Req&, Res& res) { res.set_header("Cache-Control", "no-cache"); });
        svr.set_default_headers({{"X-Content-Type-Options", "nosniff"}, {"X-Frame-Options", "SAMEORIGIN"}, {"Referrer-Policy", "same-origin"}});
        svr.set_payload_max_length(1024 * 1024);

        std::string host = lan ? "0.0.0.0" : "127.0.0.1";
        if (!svr.bind_to_port(host, port)) {
            std::cerr << "\n  " << port << "-port band. Dastur allaqachon ochiq bo'lishi mumkin.\n"
                      << "  Boshqa port bilan ishga tushiring: GPA-Kalkulyator --port 8080\n";
            return 1;
        }
        std::string url = "http://localhost:" + std::to_string(port);
        std::cout << "\n  GPA-Kalkulyator ishga tushdi:  " << url << "\n"
                  << "  Baza: " << u8(dbfile) << "\n"
                  << (lan ? "  Tarmoqdagi kompyuterlar ham kira oladi (--lan).\n" : "")
                  << "  To'xtatish uchun shu oynani yoping yoki Ctrl+C bosing.\n\n";
        if (browser) open_browser(url);
        svr.listen_after_bind();
    } catch (const std::exception& e) {
        std::cerr << "\n  Xatolik: " << e.what() << "\n";
#ifdef _WIN32
        std::cerr << "  Oynani yopish uchun Enter bosing...";
        std::cin.get();
#endif
        return 1;
    }
    return 0;
}
