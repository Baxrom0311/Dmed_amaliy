// SQLite bilan ishlash uchun yupqa qobiq: so'rov parametrlari va natijalar JSON ko'rinishida.
#pragma once
#include <mutex>
#include <stdexcept>
#include <string>
#include <vector>

#include "json.hpp"
#include "sqlite3.h"

using json = nlohmann::json;
using Params = std::vector<json>;  // so'rov parametrlari (? o'rniga)

class DB {
public:
    explicit DB(const std::string& path);
    ~DB();
    DB(const DB&) = delete;
    DB& operator=(const DB&) = delete;

    // SELECT: har bir qator — {ustun: qiymat} obyekti
    json query(const std::string& sql, const Params& params = {});
    // Bitta qator yoki null
    json one(const std::string& sql, const Params& params = {});
    // Bitta son (COUNT va h.k.)
    long long scalar(const std::string& sql, const Params& params = {});
    // INSERT/UPDATE/DELETE: o'zgargan qatorlar soni
    int exec(const std::string& sql, const Params& params = {});
    // Parametrsiz bir nechta buyruq (sxema)
    void script(const std::string& sql);
    long long last_id() const;

    // Butun so'rov davomida bazani band qilish uchun (ko'p oqimli server)
    std::recursive_mutex mtx;

private:
    sqlite3* h_ = nullptr;
    sqlite3_stmt* prepare(const std::string& sql, const Params& params);
};

// Baza cheklovlari buzilganda (masalan, UNIQUE) tashlanadi
struct DbConstraint : std::runtime_error {
    using std::runtime_error::runtime_error;
};
