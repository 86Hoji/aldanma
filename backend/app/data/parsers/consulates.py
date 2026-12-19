"""Uzbek embassies and consulates abroad from the MFA world map on gov.uz.

gov.uz/oz/mfa loads this data client-side from api-portal.gov.uz:
  GET /authorities/main/world-map                       → countries (code, name)
  GET /authorities/main/get-embassy-info?country_code=pl → missions serving that country
Headers: code=mfa, language=oz (the ru version returns no missions). A mission that serves several countries comes back for each of
them, which gives the consular district. Heads of mission are not stored.
"""

import html
import re
import time

SOURCE_URL = "https://gov.uz/oz/mfa/sections/o-zbekiston-respublikasining-xorijdagi-diplomatik-vakolatxonalari-va-konsullik-muassasalari_"
API = "https://api-portal.gov.uz/authorities/main"

EMAIL_RE = re.compile(r"[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+")
WEB_RE = re.compile(r"(?:https?://)?(?:www\.)?(?:[a-z0-9\-]+\.)+[a-z]{2,}(?:/[^\s,;]*)?", re.I)


def parse_mission(raw: dict) -> dict:
    text = html.unescape(re.sub(r"<[^>]+>", " ", raw.get("address") or ""))
    emails = EMAIL_RE.findall(text)
    no_mail = EMAIL_RE.sub(" ", text)
    # hosts are lower-case: "P.O.Box" or "Av.F.Roosevelt" in an address are not websites
    sites = [s for s in WEB_RE.findall(no_mail)
             if "taplink" not in s.lower() and s.split("/")[0 if not s.startswith("http") else 2] == s.split("/")[0 if not s.startswith("http") else 2].lower()]
    address = re.split(r"(?i)\b(e-?mail|veb-sahifa|web|сайт|тел)", text)[0]
    address = re.sub(r"\s+", " ", address).strip(" .;,")
    code = (raw.get("p_code") or "").strip()
    phone = (raw.get("phone") or "").strip()
    full_phone = f"+{code.lstrip('+')}-{phone}" if code and phone else phone
    url = sites[0] if sites else ""
    if url and not url.startswith("http"):
        url = "https://" + url
    return {
        "mission_id": raw["id"],
        "name": html.unescape(raw.get("title") or "").strip(),
        "address": address,
        "phone": full_phone,
        "email": emails[0] if emails else "",
        "url": url,
    }


def fetch_raw(language: str = "oz", pause: float = 0.3) -> dict[str, dict]:
    """{ISO2: {"name": <English name from the map>, "missions": [raw API objects]}}"""
    import httpx

    out: dict[str, dict] = {}
    with httpx.Client(timeout=30, headers={"code": "mfa", "language": language}) as client:
        world = client.get(f"{API}/world-map").json()
        for layer in world["layers"]:
            cc = layer["code"].lower()
            r = client.get(f"{API}/get-embassy-info", params={"country_code": cc})
            time.sleep(pause)
            missions = (r.json().get("data") or []) if r.status_code == 200 else []
            if missions:
                out[cc.upper()] = {"name": layer["name"], "missions": missions}
    return out


def parse_raw(raw: dict[str, dict]) -> list[dict]:
    """One row per (country, mission)."""
    rows = []
    for cc, entry in sorted(raw.items()):
        for m in entry["missions"]:
            rows.append({"country_code": cc, **parse_mission(m)})
    return rows
