"""Agency name normalisation for matching: lowercase, Cyrillic → Latin, drop legal forms and quotes."""

import re

_CYR = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "yo", "ж": "j", "з": "z", "и": "i",
    "й": "y", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t",
    "у": "u", "ф": "f", "х": "x", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "sh", "ъ": "", "ы": "i", "ь": "",
    "э": "e", "ю": "yu", "я": "ya", "ў": "o", "қ": "q", "ғ": "g", "ҳ": "h",
}
# Uzbek Latin variants seen on gov.uz ("ş", "ç", "ö", "ğ") and apostrophes
_LAT = {"ş": "sh", "ç": "ch", "ö": "o", "ğ": "g", "ı": "i", "ʻ": "", "ʼ": "", "‘": "", "’": "", "'": "", "`": ""}

LEGAL_FORMS = re.compile(
    r"\b(xususiy bandlik agentligi|xususiy xususiy bandlik agentligi|частное агентство занятости|"
    r"xba|mchj|mch|xk|qk|ooo|ооо|llc|ltd|inc|chp|ичп|мчж|хк|ик)\b"
)


def translit(text: str) -> str:
    out = []
    for ch in text.lower():
        out.append(_CYR.get(ch, _LAT.get(ch, ch)))
    return "".join(out)


def normalize_name(name: str) -> str:
    t = translit(name)
    t = re.sub(r"[\"“”«»„‟″]", " ", t)
    t = LEGAL_FORMS.sub(" ", t)
    t = LEGAL_FORMS.sub(" ", t)  # nested forms
    t = re.sub(r"[^a-z0-9 ]+", " ", t)
    return re.sub(r"\s+", " ", t).strip()


_STREET_HOUSE = re.compile(r"([a-z][a-z ]{2,40}?)\s+(?:kochasi|ko chasi|shoh kochasi|kuchasi|street|ulitsa)\W+(\d+[a-z]?)")


def normalize_address(address: str) -> str:
    """Building-level key: 'street|house' when the address has 'X ko'chasi, N-uy', else the cleaned text.

    Flat / office numbers and MFY (neighbourhood) names are dropped: they are written inconsistently."""
    t = translit(address)
    t = re.sub(r"[^a-z0-9 ,]+", " ", t)
    t = re.sub(r"\s+", " ", t)
    m = _STREET_HOUSE.search(t)
    if m:
        street = m.group(1).split(",")[-1].strip()
        street = re.sub(r"\b(mfy|tumani|shahri|shahar|shaxar|shaxri)\b", "", street).strip()
        return f"{street}|{m.group(2)}"
    t = re.sub(r"\b(shahri|shahar|shaxar|shaxri|tumani|uy|mfy|viloyati|respublikasi)\b", " ", t)
    return re.sub(r"[\s,]+", " ", t).strip()


def normalize_person(name: str) -> str:
    """Director names: translit + drop patronymic suffixes, keep surname + first name."""
    t = translit(name)
    t = re.sub(r"[^a-z ]+", " ", t)
    parts = [p for p in t.split() if p not in {"ogli", "o", "gli", "qizi", "ugli"}]
    return " ".join(parts[:2])
