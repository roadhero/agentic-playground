import hashlib


def double_sha256(number):
    """Return the double SHA-256 digest of an integer.

    The number is converted to its minimal big-endian byte representation
    (the empty byte string for 0) and hashed with SHA-256 twice, matching
    the Bitcoin-style "hash256" construction.

    Args:
        number: A non-negative integer to hash.

    Returns:
        The 32-byte double SHA-256 digest as a bytes object.
    """
    if number < 0:
        raise ValueError("number must be non-negative")

    length = (number.bit_length() + 7) // 8
    data = number.to_bytes(length, byteorder="big")
    return hashlib.sha256(hashlib.sha256(data).digest()).digest()


if __name__ == "__main__":
    n = 12345
    print(f"double_sha256({n}) = {double_sha256(n).hex()}")
