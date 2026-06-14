"""ROT13 cipher utility (standard library only).

Usable as a library function or from the command line:

    $ python rot13.py "Hello, World!"
    Uryyb, Jbeyq!

    $ echo "Uryyb, Jbeyq!" | python rot13.py
    Hello, World!
"""

import sys

# Precomputed translation table: a<->n, A<->N, etc. Building it once and
# reusing str.translate is both clearer and faster than per-character math.
_ROT13_TABLE = str.maketrans(
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "nopqrstuvwxyzabcdefghijklmNOPQRSTUVWXYZABCDEFGHIJKLM",
)


def rot13(text: str) -> str:
    """Apply the ROT13 substitution to letters, preserving case.

    Non-letter characters are returned unchanged. ROT13 is its own
    inverse, so ``rot13(rot13(text)) == text``.
    """
    return text.translate(_ROT13_TABLE)


def main(argv: list[str] | None = None) -> int:
    """Encode arguments (or stdin when none are given) with ROT13."""
    args = sys.argv[1:] if argv is None else argv
    text = " ".join(args) if args else sys.stdin.read()
    sys.stdout.write(rot13(text))
    if args and not text.endswith("\n"):
        sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
