"""ROT13 cipher utility (standard library only)."""


def rot13(text: str) -> str:
    """Apply the ROT13 substitution to letters, preserving case.

    Non-letter characters are returned unchanged.
    """
    result = []
    for char in text:
        if "a" <= char <= "z":
            result.append(chr((ord(char) - ord("a") + 13) % 26 + ord("a")))
        elif "A" <= char <= "Z":
            result.append(chr((ord(char) - ord("A") + 13) % 26 + ord("A")))
        else:
            result.append(char)
    return "".join(result)


if __name__ == "__main__":
    print(rot13("Hello, World!"))

    for sample in ("Hello, World!", "", "12345", "The quick brown fox."):
        assert rot13(rot13(sample)) == sample
