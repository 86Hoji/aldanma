"""CheckResult (backend JSON) → Telegram HTML message, in four parts:
facts; law and honest price; red flags and country warning; legal alternatives."""

from html import escape as _escape

from aldanma_bot.locales import FACT_ICON, FLAG_ICON, LEVEL_ICON, t

LIMIT = 4000


def escape(value: str, quote: bool = False) -> str:
    """HTML-escape for Telegram; quotes only inside attributes."""
    return _escape(str(value), quote=quote)  # Telegram allows 4096 characters per message


def _src(source: dict | None) -> str:
    if not source:
        return ""
    url = source.get("url", "")
    if url.startswith("http"):
        return f' — <a href="{escape(url, quote=True)}">{escape(source.get("title", ""))}</a>'
    return f" — {escape(source.get('title', ''))}"


def money(m: dict | None) -> str:
    if not m:
        return ""
    amount = m["amount"]
    text = f"{amount:,.0f}".replace(",", " ") if float(amount).is_integer() else f"{amount:,.2f}"
    return f"{text} {m['currency']}"


def render_check(r: dict, lang: str) -> list[str]:
    """Returns one or more message texts (split at section borders when too long)."""
    risk = r["risk"]
    head = f"{LEVEL_ICON.get(risk['level'], '⚪')} <b>{escape(risk['title'])}</b>\n{escape(risk['summary'])}"
    if r.get("country"):
        head += f"\n🌍 {escape(r['country']['name'])}"
    sections = [head]

    if r.get("facts"):
        lines = [f"<b>{t('sec_facts', lang)}</b>"]
        for f in r["facts"]:
            lines.append(f"{FACT_ICON.get(f['status'], '⚪')} {escape(f['text'])}{_src(f.get('source'))}")
        sections.append("\n".join(lines))

    law, price = r.get("law"), r.get("honest_price")
    if law or price:
        lines = [f"<b>{t('sec_law', lang)}</b>"]
        if law:
            lines.append(f"<i>{escape(law['article'])}</i>: {escape(law['text'])}{_src(law.get('source'))}")
        if price:
            lines.append(f"💰 {escape(price['text'])}")
            for item in price.get("items", []):
                extra = f" ({t('refundable', lang)})" if item.get("refundable") else ""
                lines.append(f"  • {escape(item['label'])}: {money(item['amount'])}{extra}")
            if price.get("asked"):
                lines.append(t("asked", lang, money=money(price["asked"])))
        sections.append("\n".join(lines))

    flags, warning = r.get("flags") or [], r.get("country_warning")
    if flags or warning:
        lines = [f"<b>{t('sec_flags', lang)}</b>"]
        for f in flags:
            if f["code"] == "trap_country" and warning:
                continue  # shown once below, with its source
            lines.append(f"{FLAG_ICON.get(f['weight'], '•')} {escape(f['text'])}{_src(f.get('source'))}")
        if warning:
            lines.append(f"⚠️ {escape(warning['text'])}{_src(warning.get('source'))}")
        sections.append("\n".join(lines))

    graph = r.get("graph")
    if graph and graph.get("nodes"):
        sections.append(f"<b>{t('sec_links', lang)}</b>\n{escape(graph['explanation'])}")

    if r.get("alternatives"):
        lines = [f"<b>{t('sec_alt', lang)}</b>"]
        for a in r["alternatives"]:
            parts = [f"<b>{escape(a['name'])}</b>"]
            if a.get("rating"):
                parts.append(t("rating", lang, r=escape(a["rating"])))
            if a.get("phone"):
                parts.append(escape(a["phone"]))
            if a.get("url"):
                parts.append(f'<a href="{escape(a["url"], quote=True)}">{escape(a["url"])}</a>')
            lines.append("• " + " · ".join(parts))
        sections.append("\n".join(lines))

    sections.append(f"<i>{t('data_as_of', lang, d=r['data_as_of'])}. {escape(r['disclaimer'])}</i>")
    return _pack(sections)


def _pack(sections: list[str]) -> list[str]:
    messages, current = [], ""
    for s in sections:
        s = s[:LIMIT]
        if current and len(current) + 2 + len(s) > LIMIT:
            messages.append(current)
            current = s
        else:
            current = f"{current}\n\n{s}" if current else s
    if current:
        messages.append(current)
    return messages


def render_country(c: dict, lang: str) -> str:
    e = c.get("embassy")
    if e:
        text = t("country_card", lang, name=escape(c["name"]), embassy=escape(e["name"]), address=escape(e["address"]),
                 phone=escape(e["phone"]), url=escape(e["url"]), hotline=escape(c["hotline"]))
    else:  # no Uzbek mission in this country: the covering mission or the hotline
        f = c.get("fallback") or {}
        text = t("country_fallback", lang, name=escape(c["name"]), text=escape(f.get("text", "")),
                 phone=escape(f.get("phone", "")), url=escape(f.get("url", "")), hotline=escape(c["hotline"]))
    if c.get("rules"):
        text += f"\n\n<b>{t('rules', lang)}</b>\n" + "\n".join(f"• {escape(x)}" for x in c["rules"])
    if c.get("warnings"):
        text += "\n\n" + "\n".join(f"⚠️ {escape(w)}" for w in c["warnings"])
    return text


def render_help(h: dict, lang: str) -> str:
    head = t("help_sent", lang, n=h["notified"]) if h["notified"] else t("help_no_family", lang)
    steps = "\n".join(f"{i}. {escape(s)}" for i, s in enumerate(h["steps"], 1))
    return f"{head}\n\n{render_country(h['country'], lang)}\n\n<b>{t('steps', lang)}</b>\n{steps}"
