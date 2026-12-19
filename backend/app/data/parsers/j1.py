"""Parser for the U.S. State Department J-1 sponsor directory (all categories in one HTML table)."""

import re

from bs4 import BeautifulSoup

DIRECTORY_URL = "https://www.state.gov/eca/exchange-vistor-program/j1-sponsor-directory/"
SWT_CATEGORY = "Summer Work/Travel"


def parse_sponsors(html: str, category: str | None = SWT_CATEGORY) -> list[dict[str, str]]:
    soup = BeautifulSoup(html, "lxml")
    out: list[dict[str, str]] = []
    for table in soup.find_all("table"):
        for tr in table.find_all("tr"):
            cells = [re.sub(r"\s+", " ", td.get_text(" ", strip=True)) for td in tr.find_all("td")]
            if len(cells) < 6 or not cells[1]:
                continue
            if category and cells[0] != category:
                continue
            out.append(
                {
                    "category": cells[0],
                    "name": cells[1],
                    "address": cells[2],
                    "state": cells[3],
                    "phone": cells[4],
                    "website": cells[5],
                }
            )
    return out


def fetch(timeout: float = 60) -> str:
    import httpx

    r = httpx.get(DIRECTORY_URL, timeout=timeout, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0"})
    r.raise_for_status()
    return r.text
