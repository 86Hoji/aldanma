"""Parser for the registry of licensed private employment agencies (XBA) on gov.uz/migration.

The page holds one HTML table: №, name, address, "director, phone, e-mail", "licence no. and date".
Works on the live page and on Wayback Machine copies (used for the history / revocation hunt).
Director names are kept only for the internal link graph and are never returned by the API.
"""

import re
from dataclasses import dataclass, field
from datetime import date, datetime

from bs4 import BeautifulSoup

LIVE_URL = "https://gov.uz/oz/migration/activity_page/xususiy-bandlik-agentliklari_"

PHONE_RE = re.compile(r"(?:\+?\s*998|\b)[\s(\-]*\d{2}[\s)\-]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}\b|\+\d[\d\s()\-]{8,16}\d")
EMAIL_RE = re.compile(r"[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+")
LICENSE_RE = re.compile(r"№\s*([0-9]+)")
DATE_RE = re.compile(r"(\d{1,2})[./](\d{1,2})[./](\d{4})")


@dataclass
class RegistryRow:
    number: int | None
    name: str
    address: str
    director: str | None
    phones: list[str] = field(default_factory=list)
    emails: list[str] = field(default_factory=list)
    license_no: str | None = None
    license_date: date | None = None


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("\xa0", " ")).strip()


def normalize_phone(raw: str) -> str | None:
    d = re.sub(r"\D", "", raw)
    if len(d) == 9:
        d = "998" + d
    if len(d) == 12 and d.startswith("998"):
        return "+" + d
    if 10 <= len(d) <= 15:
        return "+" + d
    return None


def parse_contacts(cell: str) -> tuple[str | None, list[str], list[str]]:
    """'Ivanov Ivan +998(90) 123-45-67, +99871... info@x.uz' → (director, phones, emails)."""
    cell = _clean(cell)
    emails = [e.lower() for e in EMAIL_RE.findall(cell)]
    rest = EMAIL_RE.sub(" ", cell)
    phones: list[str] = []
    for m in PHONE_RE.finditer(rest):
        p = normalize_phone(m.group(0))
        if p and p not in phones:
            phones.append(p)
    first = PHONE_RE.search(rest)
    director = _clean(rest[: first.start()] if first else rest).strip(" ,;:-") or None
    if director and not re.search(r"[A-Za-zА-Яа-яЎўҚқҒғҲҳ]{3}", director):
        director = None
    return director, phones, emails


def parse_license(cell: str) -> tuple[str | None, date | None]:
    cell = _clean(cell)
    no = LICENSE_RE.search(cell)
    d = DATE_RE.search(cell)
    parsed = None
    if d:
        try:
            parsed = date(int(d.group(3)), int(d.group(2)), int(d.group(1)))
        except ValueError:
            parsed = None
    return (no.group(1) if no else None), parsed


def parse_registry_html(html: str) -> list[RegistryRow]:
    soup = BeautifulSoup(html, "lxml")
    rows: list[RegistryRow] = []
    for table in soup.find_all("table"):
        for tr in table.find_all("tr"):
            cells = [_clean(td.get_text(" ", strip=True)) for td in tr.find_all(["td", "th"])]
            if len(cells) < 5 or not re.match(r"^\d+\.?$", cells[0]):
                continue  # header or broken row
            director, phones, emails = parse_contacts(cells[3])
            license_no, license_date = parse_license(cells[4])
            rows.append(
                RegistryRow(
                    number=int(cells[0].rstrip(".")),
                    name=cells[1],
                    address=cells[2],
                    director=director,
                    phones=phones,
                    emails=emails,
                    license_no=license_no,
                    license_date=license_date,
                )
            )
    return rows


def fetch_live(timeout: float = 30) -> str:
    import httpx

    r = httpx.get(LIVE_URL, timeout=timeout, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0"})
    r.raise_for_status()
    return r.text


def snapshot_date(filename: str) -> date:
    """'wb_20250118111150.html' / 'live_20261219.html' → date."""
    m = re.search(r"(\d{8})", filename)
    if not m:
        raise ValueError(filename)
    return datetime.strptime(m.group(1), "%Y%m%d").date()
