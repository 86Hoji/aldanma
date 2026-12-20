"""Normalising and masking phones and cards."""

import re

_DIGITS = re.compile(r"\D+")


def digits(value: str) -> str:
    return _DIGITS.sub("", value)


def normalize_phone(value: str) -> str:
    """'+998 (90) 123-45-67', '90 123 45 67', '998901234567' → '+998901234567'."""
    d = digits(value)
    if len(d) == 9:
        d = "998" + d
    return "+" + d if d else ""


def mask_phone(value: str) -> str:
    """'+998901234567' → '+998 90 *** ** 67'. Non-Uzbek numbers keep the first 4 and last 2 digits."""
    d = digits(normalize_phone(value))
    if len(d) == 12 and d.startswith("998"):
        return f"+998 {d[3:5]} *** ** {d[-2:]}"
    if len(d) <= 6:
        return "+" + d
    return f"+{d[:4]} *** {d[-2:]}"


def normalize_card(value: str) -> str:
    return digits(value)


def mask_card(value: str) -> str:
    """'8600123412344417' → '8600 **** **** 4417'."""
    d = normalize_card(value)
    if len(d) < 8:
        return "*" * len(d)
    middle = len(d) - 8
    groups = ["****"] * (middle // 4) + (["*" * (middle % 4)] if middle % 4 else [])
    return " ".join([d[:4], *groups, d[-4:]])


def text_fingerprint(text: str | None) -> str:
    """Letters and digits only, lower case: the same ad forwarded or copied twice gets the same fingerprint."""
    return re.sub(r"[\W_]+", "", (text or "").lower())
