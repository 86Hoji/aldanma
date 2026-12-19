"""Turns the POST /check input (text / image / PDF / link) into text + images for extraction."""

import hashlib
import re
from dataclasses import dataclass, field

import httpx
from bs4 import BeautifulSoup

from app.engine.llm.base import Image
from app.errors import ApiError

TG_POST = re.compile(r"^https?://(?:www\.)?t(?:elegram)?\.me/(?:s/)?([A-Za-z0-9_]{4,})/(\d+)/?(?:\?.*)?$")
IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_PDF_PAGES = 3

MESSAGES = {
    "url_not_telegram": {
        "uz": "Faqat ochiq Telegram post havolasini tekshira olamiz. Boshqa saytlar uchun skrinshot yuboring.",
        "ru": "Можно проверить только ссылку на открытый пост в Telegram. Для других сайтов пришлите скриншот.",
    },
    "url_unreadable": {
        "uz": "Postni o'qib bo'lmadi (kanal yopiq yoki post o'chirilgan). Skrinshot yuboring.",
        "ru": "Не удалось прочитать пост (канал закрыт или пост удалён). Пришлите скриншот.",
    },
    "pdf_unreadable": {"uz": "PDF faylni o'qib bo'lmadi", "ru": "Не удалось прочитать PDF"},
}


@dataclass
class AdInput:
    text: str = ""
    images: list[Image] = field(default_factory=list)
    channel: str | None = None
    url: str | None = None

    def cache_key(self, lang: str) -> str:
        h = hashlib.sha256()
        h.update(lang.encode())
        h.update(re.sub(r"\s+", " ", self.text.strip().lower()).encode())
        for img in self.images:
            h.update(hashlib.sha256(img.data).digest())
        return h.hexdigest()


def from_file(data: bytes, content_type: str, lang: str) -> AdInput:
    if content_type in IMAGE_TYPES:
        return AdInput(images=[Image(data=data, media_type=content_type)])
    if content_type == "application/pdf":
        return _from_pdf(data, lang)
    raise ApiError("unsupported_input", lang=lang)  # type: ignore[arg-type]


def _from_pdf(data: bytes, lang: str) -> AdInput:
    import io

    import pymupdf
    from pypdf import PdfReader

    try:
        reader = PdfReader(io.BytesIO(data))
        text = "\n".join((p.extract_text() or "") for p in reader.pages[:MAX_PDF_PAGES]).strip()
    except Exception as e:  # malformed PDF
        raise ApiError("unsupported_input", MESSAGES["pdf_unreadable"][lang], lang) from e  # type: ignore[arg-type]
    if len(text) >= 40:
        return AdInput(text=text)
    # scanned PDF: render pages and let the vision model read them
    doc = pymupdf.open(stream=data, filetype="pdf")
    images = [Image(data=page.get_pixmap(dpi=150).tobytes("png"), media_type="image/png")
              for page in list(doc)[:MAX_PDF_PAGES]]
    return AdInput(images=images)


def from_url(url: str, lang: str) -> AdInput:
    m = TG_POST.match(url.strip())
    if not m:
        raise ApiError("unsupported_input", MESSAGES["url_not_telegram"][lang], lang)  # type: ignore[arg-type]
    channel, post = m.groups()
    try:
        r = httpx.get(f"https://t.me/{channel}/{post}", params={"embed": "1", "mode": "tme"}, timeout=15,
                      headers={"User-Agent": "Mozilla/5.0"}, follow_redirects=True)
        r.raise_for_status()
    except httpx.HTTPError as e:
        raise ApiError("unsupported_input", MESSAGES["url_unreadable"][lang], lang) from e  # type: ignore[arg-type]
    soup = BeautifulSoup(r.text, "lxml")
    node = soup.select_one(".tgme_widget_message_text")
    if node is None:
        raise ApiError("unsupported_input", MESSAGES["url_unreadable"][lang], lang)  # type: ignore[arg-type]
    for br in node.find_all("br"):
        br.replace_with("\n")
    return AdInput(text=node.get_text().strip(), channel=f"@{channel}", url=url)
