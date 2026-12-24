#include "db.hpp"

DB::DB(const std::string& path) {
    if (sqlite3_open(path.c_str(), &h_) != SQLITE_OK) {
        std::string e = h_ ? sqlite3_errmsg(h_) : "noma'lum";
        throw std::runtime_error("Bazani ochib bo'lmadi: " + e);
    }
    sqlite3_busy_timeout(h_, 5000);
    script("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;");
}

DB::~DB() {
    if (h_) sqlite3_close(h_);
}

sqlite3_stmt* DB::prepare(const std::string& sql, const Params& params) {
    sqlite3_stmt* st = nullptr;
    if (sqlite3_prepare_v2(h_, sql.c_str(), -1, &st, nullptr) != SQLITE_OK)
        throw std::runtime_error(std::string("SQL xato: ") + sqlite3_errmsg(h_) + " | " + sql);
    int i = 1;
    for (const auto& p : params) {
        if (p.is_null()) sqlite3_bind_null(st, i);
        else if (p.is_boolean()) sqlite3_bind_int(st, i, p.get<bool>() ? 1 : 0);
        else if (p.is_number_integer()) sqlite3_bind_int64(st, i, p.get<long long>());
        else if (p.is_number()) sqlite3_bind_double(st, i, p.get<double>());
        else if (p.is_string()) {
            const auto& s = p.get_ref<const std::string&>();
            sqlite3_bind_text(st, i, s.c_str(), (int)s.size(), SQLITE_TRANSIENT);
        } else {
            std::string s = p.dump();
            sqlite3_bind_text(st, i, s.c_str(), (int)s.size(), SQLITE_TRANSIENT);
        }
        ++i;
    }
    return st;
}

json DB::query(const std::string& sql, const Params& params) {
    std::lock_guard<std::recursive_mutex> lk(mtx);
    sqlite3_stmt* st = prepare(sql, params);
    json rows = json::array();
    int rc;
    while ((rc = sqlite3_step(st)) == SQLITE_ROW) {
        json row = json::object();
        int n = sqlite3_column_count(st);
        for (int c = 0; c < n; ++c) {
            const char* name = sqlite3_column_name(st, c);
            switch (sqlite3_column_type(st, c)) {
                case SQLITE_INTEGER: row[name] = (long long)sqlite3_column_int64(st, c); break;
                case SQLITE_FLOAT: row[name] = sqlite3_column_double(st, c); break;
                case SQLITE_NULL: row[name] = nullptr; break;
                default: row[name] = std::string(reinterpret_cast<const char*>(sqlite3_column_text(st, c)),
                                                 (size_t)sqlite3_column_bytes(st, c));
            }
        }
        rows.push_back(std::move(row));
    }
    std::string err = rc == SQLITE_DONE ? "" : sqlite3_errmsg(h_);
    sqlite3_finalize(st);
    if (!err.empty()) throw std::runtime_error("SQL xato: " + err);
    return rows;
}

json DB::one(const std::string& sql, const Params& params) {
    json r = query(sql, params);
    return r.empty() ? json(nullptr) : r[0];
}

long long DB::scalar(const std::string& sql, const Params& params) {
    json r = query(sql, params);
    if (r.empty() || r[0].empty()) return 0;
    const json& v = r[0].begin().value();
    return v.is_number() ? v.get<long long>() : 0;
}

int DB::exec(const std::string& sql, const Params& params) {
    std::lock_guard<std::recursive_mutex> lk(mtx);
    sqlite3_stmt* st = prepare(sql, params);
    int rc = sqlite3_step(st);
    std::string err = sqlite3_errmsg(h_);
    sqlite3_finalize(st);
    if (rc == SQLITE_CONSTRAINT || (rc & 0xff) == SQLITE_CONSTRAINT) throw DbConstraint(err);
    if (rc != SQLITE_DONE && rc != SQLITE_ROW) throw std::runtime_error("SQL xato: " + err);
    return sqlite3_changes(h_);
}

void DB::script(const std::string& sql) {
    std::lock_guard<std::recursive_mutex> lk(mtx);
    char* err = nullptr;
    if (sqlite3_exec(h_, sql.c_str(), nullptr, nullptr, &err) != SQLITE_OK) {
        std::string e = err ? err : "";
        sqlite3_free(err);
        throw std::runtime_error("SQL xato: " + e);
    }
}

long long DB::last_id() const { return sqlite3_last_insert_rowid(h_); }
