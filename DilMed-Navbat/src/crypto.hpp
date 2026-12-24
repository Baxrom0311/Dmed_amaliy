// Parollarni xavfsiz saqlash: PBKDF2-HMAC-SHA256 (tashqi kutubxonasiz) va tasodifiy tokenlar.
#pragma once
#include <string>

namespace crypto {
std::string sha256_hex(const std::string& data);
std::string random_hex(size_t bytes);
// Natija: "pbkdf2$<iteratsiya>$<tuz>$<xesh>"
std::string hash_password(const std::string& password);
bool verify_password(const std::string& password, const std::string& stored);
}  // namespace crypto
