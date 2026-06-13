#include "double_sha512.hpp"

#include <iostream>

int main() {
    // A 64-bit (8-byte) string, as the task targets.
    const std::string input = "12345678";
    std::cout << "input : " << input << "\n";
    std::cout << "double sha512: " << crypto::double_sha512_hex(input) << "\n";
    return 0;
}
