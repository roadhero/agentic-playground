#ifndef DOUBLE_SHA512_HPP
#define DOUBLE_SHA512_HPP

#include <array>
#include <cstdint>
#include <string>

// Self-contained double SHA-512: returns SHA512(SHA512(input)).
//
// The task targets a "64-bit string" (an 8-byte input), but the
// implementation accepts an arbitrary-length string so it stays useful
// for any payload. The result is always the 64-byte SHA-512 digest of
// the first digest.

namespace crypto {

// Raw 64-byte digest of SHA512(SHA512(input)).
std::array<uint8_t, 64> double_sha512(const std::string& input);

// Same result rendered as a 128-character lowercase hex string.
std::string double_sha512_hex(const std::string& input);

} // namespace crypto

#endif // DOUBLE_SHA512_HPP
