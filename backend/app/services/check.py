"""POST /check pipeline: input → extraction (LLM reads) → segment → lookups → rules (decide) → result.

The LLM only turns the ad into facts. Registry, ratings, sponsors, complaint ads and the graph are
looked up in our DB, and the verdict comes from app.engine.rules.
"""

import logging
import secrets
from datetime import UTC, date, datetime

from sqlalchemy.orm import Session

from app.data.countries import country_name
from app.db.models import Ad, Agency, Check, CountryWarning, HonestPrice, J1Sponsor, Rating, Revocation
from app.engine import rules, segment
from app.engine.extract import Extraction, extract_llm, extract_regex
from app.engine.fuzzy import best_match
from app.engine.graph import build_graph, subgraph_for
from app.engine.inputs import AdInput
from app.engine.llm import LLMError
from app.engine.normalize import mask_card
from app.errors import ApiError
from app.models import CheckResult
from app.models.check import (
    Alternative,
    CheckPayee,
    CountryRef,
    Extracted,
    Fact,
    HelpInfo,
    Law,
    PriceItem,
    Risk,
)
from app.models.check import CountryWarning as CountryWarningOut
from app.models.check import HonestPrice as HonestPriceOut
from app.models.common import Lang, Money, Source
from app.services.countries import HOTLINE, MRC
from app.services.data_as_of import data_as_of
from app.services.payee import seen_count

log = logging.getLogger("aldanma.check")

T = {
    "green_summary": {
        "uz": "Bu kafolat emas: shartnomani ketishdan oldin o'qing, pulni faqat shartnoma bo'yicha bank orqali to'lang.",
        "ru": "Это не гарантия: прочитайте договор до отъезда, платите только по договору через банк.",
    },
    "unknown_summary": {
        "uz": "Chet elda ish, Work and Travel yoki EPS e'lonini yuboring.",
        "ru": "Пришлите объявление о работе за рубежом, Work and Travel или EPS.",
    },
    "disclaimer": {
        "uz": "Yashil = jiddiy firibgarlik belgilari topilmadi, \"xavfsiz\" degani emas. Aldanma ochiq ma'lumotlar va qonun asosida tekshiradi; bu yuridik xulosa emas.",
        "ru": "Зелёный = серьёзных признаков мошенничества не найдено, а не «безопасно». Aldanma проверяет по открытым данным и закону; это не юридическое заключение.",
    },
    "registry_ok": {"uz": "Agentlik reestrda bor: litsenziya {no}, {date}",
                    "ru": "Агентство есть в реестре: лицензия {no}, {date}"},
    "registry_bad": {"uz": "\"{name}\" litsenziyalangan agentliklar reestrida topilmadi",
                     "ru": "«{name}» не найдено в реестре лицензированных агентств"},
    "registry_left": {"uz": "\"{name}\" reestrda bo'lgan, hozir yo'q",
                      "ru": "«{name}» было в реестре, сейчас его там нет"},
    "registry_missing": {"uz": "E'londa agentlik nomi ko'rsatilmagan — reestrdan tekshirib bo'lmaydi",
                         "ru": "В объявлении нет названия агентства — проверить по реестру нельзя"},
    "license_bad": {"uz": "Litsenziya: {kind} ({date}). {reason}", "ru": "Лицензия: {kind} ({date}). {reason}"},
    "kind": {"terminated": {"uz": "faoliyat tugatilgan", "ru": "действие прекращено"},
             "revoked": {"uz": "bekor qilingan", "ru": "отозвана"},
             "suspended": {"uz": "to'xtatilgan", "ru": "приостановлена"}},
    "rating": {"uz": "Migratsiya agentligi reytingi: {cat}, {score} ball ({period})",
               "ru": "Рейтинг Агентства миграции: {cat}, {score} баллов ({period})"},
    "sponsor_ok": {"uz": "\"{name}\" J-1 Summer Work Travel rasmiy homiylari ro'yxatida bor",
                   "ru": "«{name}» есть в официальном списке спонсоров J-1 Summer Work Travel"},
    "sponsor_bad": {"uz": "\"{name}\" J-1 Summer Work Travel rasmiy homiylari ro'yxatida yo'q",
                    "ru": "«{name}» нет в официальном списке спонсоров J-1 Summer Work Travel"},
    "sponsor_missing": {"uz": "Homiy tashkilot ko'rsatilmagan", "ru": "Спонсор не указан"},
    "payee_seen": {"uz": "Bu karta yoki telefon shikoyat qilingan {n} ta e'londa uchragan",
                   "ru": "Эта карта или телефон встречались в {n} объявлениях с жалобами"},
    "payee_unseen": {"uz": "Karta va telefon shikoyatlar bazasida uchramadi (baza to'liq emas)",
                     "ru": "Карты и телефона нет в базе жалоб (база неполная)"},
    "law": {
        "uz": "Chet elda ishga joylashtirish faqat litsenziyali xususiy bandlik agentligi orqali mumkin. Xizmat haqi faqat yozma shartnoma bo'yicha olinadi: pul bankdagi maxsus depozitga qo'yiladi va agentlik majburiyatini bajargandan keyingina unga o'tadi. Shartnoma \"Xorijda ish\" tizimida ro'yxatdan o'tkaziladi.",
        "ru": "Трудоустройство за рубежом — только через лицензированное частное агентство занятости. Плата за услуги — только по письменному договору: деньги вносятся на специальный депозит в банке и переходят агентству лишь после выполнения обязательств. Договор регистрируется в системе «Xorijda ish».",
    },
    "registry_state": {
        "uz": "E'lon Migratsiya agentligi dasturi sifatida berilgan: davlat agentligiga litsenziya kerak emas. "
              "Dastur haqiqiyligini rasmiy kanal @migratsiyaagentligi yoki 1282 ishonch telefoni orqali tasdiqlang",
        "ru": "Объявление подано как программа Агентства миграции: государственному агентству лицензия не нужна. "
              "Подтвердите программу через официальный канал @migratsiyaagentligi или горячую линию 1282",
    },
    "registry_employer": {
        "uz": "\"{name}\" — xorijiy ish beruvchi deb ko'rsatilgan. To'g'ridan-to'g'ri yollasa, litsenziya kerak emas; "
              "agar o'rtada vositachi bo'lsa, u reestrda bo'lishi shart. Ish beruvchi ishchidan pul olmaydi",
        "ru": "«{name}» указан как иностранный работодатель. Если он нанимает напрямую, лицензия не нужна; "
              "если есть посредник, он должен быть в реестре. Работодатель не берёт денег с работника",
    },
    "law_article": {"uz": "ZRU-501, 15-modda (ZRU-1095, 11.11.2025 tahririda)",
                    "ru": "ЗРУ-501, статья 15 (в редакции ЗРУ-1095 от 11.11.2025)"},
    "contract_registration": {
        "uz": "To'lashdan oldin agentlikdan shartnoma \"Xorijda ish\" tizimida ro'yxatdan o'tganini so'rang: pul faqat shunda, bank depoziti orqali to'lanadi",
        "ru": "Перед оплатой спросите у агентства, зарегистрирован ли договор в системе «Xorijda ish»: платить можно только тогда и только через депозит в банке",
    },
    "price_labor": {
        "uz": "Litsenziyali agentlik bilan: narx yozma shartnomada, to'lov bankdagi maxsus depozitga. Kartaga yoki naqd — yo'q.",
        "ru": "С лицензированным агентством: цена в письменном договоре, оплата на специальный депозит в банке. Не на карту и не наличными.",
    },
    "price_official": {
        "uz": "Rasmiy majburiy to'lovlar: {total} (homiy yoki dastur to'lovi bundan tashqari)",
        "ru": "Официальные обязательные сборы: {total} (взнос спонсора или программы — отдельно)",
    },
    "price_official_refundable": {
        "uz": "AQSh davlat to'lovlari: ≈ {total}, shundan {refundable} qaytariladigan (Visa Integrity Fee). "
              "Homiy yoki dastur to'lovi, sug'urta va chiptalar bundan tashqari",
        "ru": "Госсборы США: ≈ {total}, из них {refundable} возвратные (Visa Integrity Fee). "
              "Взнос спонсора или программы, страховка и билеты — отдельно",
    },
    "eps_program": {"uz": "EPS — faqat Migratsiya agentligi orqali", "ru": "EPS — только через Агентство миграции"},
    "j1_program": {"uz": "J-1 homiylarining rasmiy ro'yxati", "ru": "Официальный список спонсоров J-1"},
}


def _money(amount: float | None, currency: str | None) -> Money | None:
    if amount is None:
        return None
    return Money(amount=int(amount) if float(amount).is_integer() else amount, currency=(currency or "UZS").upper())


def _match_agency(db: Session, ex: Extraction) -> Agency | None:
    agencies = db.query(Agency).all()
    if ex.agency_name:
        hit = best_match(ex.agency_name, {a.id: a.name_norm for a in agencies})
        if hit:
            return db.get(Agency, hit[0])
    phones = set(ex.phones)
    by_phone = [a for a in agencies if phones & set(a.phones)]
    return by_phone[0] if len(by_phone) == 1 else None


def _sponsor_listed(db: Session, ex: Extraction) -> bool | None:
    if not ex.sponsor:
        return None
    sponsors = {str(s.id): s.name_norm for s in db.query(J1Sponsor).all()}
    return best_match(ex.sponsor, sponsors) is not None


def _warning_row(db: Session, code: str | None) -> CountryWarning | None:
    if not code:
        return None
    rows = db.query(CountryWarning).all()
    return next((w for w in rows if w.country_code == code), None) or next(
        (w for w in rows if code in (w.related_countries or [])), None)


def _warning(db: Session, code: str | None, lang: Lang) -> tuple[str, Source] | None:
    if not code:
        return None
    rows = db.query(CountryWarning).all()
    row = next((w for w in rows if w.country_code == code), None) or next(
        (w for w in rows if code in (w.related_countries or [])), None)
    if row is None:
        return None
    return (row.text_ru if lang == "ru" else row.text_uz), Source(title=row.source_title, url=row.source_url)


def _official_prices(db: Session, seg: str, lang: Lang) -> list[HonestPrice]:
    """Required fees: what the price rule compares against."""
    return [p for p in db.query(HonestPrice).filter(HonestPrice.segment == seg).all() if p.required]


def _shown_prices(db: Session, seg: str) -> list[HonestPrice]:
    """What the reader sees: required fees plus refundable state fees (W&T: Visa Integrity Fee)."""
    return [p for p in db.query(HonestPrice).filter(HonestPrice.segment == seg).all() if p.required or p.refundable]


def _graph(db: Session, ex: Extraction, agency: Agency | None, lang: Lang):
    probe = Ad(id="ad_this", text=ex.ad_text, agency_name=ex.agency_name or None, phones=ex.phones,
               cards=[c for c in ex.cards], asks_money=ex.asks_money)
    g = build_graph(db, extra_ads=[probe])
    linked = None
    for root in filter(None, [agency.id if agency else None, "ad_this"]):
        for feature in g.neighbors(root) if root in g else []:
            for other in g.neighbors(feature):
                if other != root and g.nodes[other].get("status") in ("revoked", "suspended"):
                    linked = linked or subgraph_for(g, root, lang).explanation
    root = agency.id if agency and agency.id in g and g.degree(agency.id) else "ad_this"
    graph = subgraph_for(g, root, lang) if root in g and g.degree(root) else None
    return graph, linked


def _facts(db: Session, ctx: rules.Context, seen: int, as_of: date, lang: Lang) -> list[Fact]:
    ex, agency, facts = ctx.ex, ctx.agency, []
    src_db = Source(title="Aldanma — база объявлений" if lang == "ru" else "Aldanma — e'lonlar bazasi", url="/api/v1/datasets")
    if ctx.segment in ("labor_agency", "korea_eps"):
        if ctx.state_program:
            facts.append(Fact(key="registry", status="unknown", source=rules.SRC_STATE, as_of=as_of,
                              text=T["registry_state"][lang]))
        elif ex.agency_role == "employer" and not (agency and agency.in_registry):
            facts.append(Fact(key="registry", status="unknown", source=rules.SRC_REGISTRY, as_of=as_of,
                              text=T["registry_employer"][lang].format(name=ex.agency_name or "")))
        elif agency and agency.in_registry:
            facts.append(Fact(key="registry", status="ok", source=rules.SRC_REGISTRY, as_of=agency.updated_at,
                              text=T["registry_ok"][lang].format(no=agency.license_no, date=agency.license_date or "")))
        elif agency:
            facts.append(Fact(key="registry", status="bad", source=rules.SRC_REGISTRY, as_of=agency.updated_at,
                              text=T["registry_left"][lang].format(name=ex.agency_name)))
        elif ex.agency_name:
            facts.append(Fact(key="registry", status="bad", source=rules.SRC_REGISTRY, as_of=as_of,
                              text=T["registry_bad"][lang].format(name=ex.agency_name)))
        else:
            facts.append(Fact(key="registry", status="missing", source=rules.SRC_REGISTRY, as_of=as_of,
                              text=T["registry_missing"][lang]))
    if agency:
        rev = db.query(Revocation).filter(Revocation.agency_id == agency.id).order_by(Revocation.date.desc()).first()
        if rev and agency.status in ("revoked", "suspended"):
            facts.append(Fact(key="license", status="bad", as_of=rev.updated_at,
                              source=Source(title=rev.source_title, url=rev.source_url),
                              text=T["license_bad"][lang].format(kind=T["kind"][rev.kind][lang], date=rev.date,
                                                                  reason=rev.reason_ru if lang == "ru" else rev.reason_uz)))
        rating = db.query(Rating).filter(Rating.agency_id == agency.id).first()
        if rating:
            facts.append(Fact(key="rating", status="bad" if rating.category == "qoniqarsiz" else "ok",
                              source=Source(title=rating.source_title, url=rating.source_url), as_of=rating.updated_at,
                              text=T["rating"][lang].format(cat=_rating(rating.category, lang), score=rating.score, period=rating.period)))
    if ctx.segment == "labor_agency" and ex.asks_money:
        facts.append(Fact(key="contract_registration", status="unknown", as_of=as_of,
                          source=rules.localize(rules.SRC_PAYMENT, lang), text=T["contract_registration"][lang]))
    if ctx.segment == "wat_usa":
        key = {True: "sponsor_ok", False: "sponsor_bad", None: "sponsor_missing"}[ctx.sponsor_listed]
        status = {True: "ok", False: "bad", None: "missing"}[ctx.sponsor_listed]
        facts.append(Fact(key="sponsor_list", status=status, source=rules.SRC_J1, as_of=as_of,
                          text=T[key][lang].format(name=ex.sponsor or "")))
    if ex.cards or ex.phones:
        facts.append(Fact(key="payee", status="bad" if seen else "unknown", source=src_db, as_of=as_of,
                          text=T["payee_seen"][lang].format(n=seen) if seen else T["payee_unseen"][lang]))
    return facts


RATING_RU = {"namunali": "образцовый", "yaxshi": "хороший", "qoniqarli": "удовлетворительный",
             "qoniqarsiz": "неудовлетворительный"}


def _rating(cat: str | None, lang: Lang) -> str | None:
    return RATING_RU.get(cat or "", cat) if lang == "ru" else cat


def _honest_price(ctx: rules.Context, prices: list[HonestPrice], lang: Lang) -> HonestPriceOut | None:
    asked = _money(ctx.ex.amount, ctx.ex.currency)
    if ctx.segment == "labor_agency":
        return HonestPriceOut(text=T["price_labor"][lang], items=[], asked=asked,
                              source=rules.localize(rules.SRC_PAYMENT, lang))
    if ctx.segment in ("wat_usa", "korea_eps") and prices:
        items = [PriceItem(label=p.label_ru if lang == "ru" else p.label_uz,
                           amount=_money(p.amount, p.currency), refundable=p.refundable) for p in prices]
        total = sum(p.amount for p in prices if p.currency == "USD")
        refundable = sum(p.amount for p in prices if p.currency == "USD" and p.refundable)
        text = (T["price_official_refundable"][lang].format(total=f"${total:g}", refundable=f"${refundable:g}")
                if refundable else T["price_official"][lang].format(total=f"${total:g}"))
        return HonestPriceOut(text=text, items=items, asked=asked,
                              source=Source(title=prices[0].source_title, url=prices[0].source_url))
    return None


def _alternatives(db: Session, ctx: rules.Context, lang: Lang) -> list[Alternative]:
    """Ordered only by the official rating. Agencies never pay to be listed here."""
    if ctx.segment == "labor_agency":
        rows = (db.query(Agency).filter(Agency.in_registry.is_(True), Agency.status == "active",
                                        Agency.rating_score.is_not(None)).order_by(Agency.rating_score.desc()).all())
        rows = [a for a in rows if not ctx.agency or a.id != ctx.agency.id][:3]
        return [Alternative(type="agency", id=a.id, name=a.name, rating=_rating(a.rating, lang),
                            phone=a.phones[0] if a.phones else None, url=None) for a in rows]
    if ctx.segment == "korea_eps":
        return [Alternative(type="program", id=None, name=T["eps_program"][lang], rating=None, phone=HOTLINE,
                            url=MRC["url"])]
    if ctx.segment == "wat_usa":
        return [Alternative(type="program", id=None, name=T["j1_program"][lang], rating=None, phone=None,
                            url=rules.J1_URL)]
    return []


def build_result(db: Session, ex: Extraction, lang: Lang, check_id: str) -> CheckResult:
    seg = segment.detect(ex)
    agency = _match_agency(db, ex) if seg != "unknown" else None
    rating_row = db.query(Rating).filter(Rating.agency_id == agency.id).first() if agency else None
    prices = _official_prices(db, seg, lang)
    graph, linked = _graph(db, ex, agency, lang) if seg != "unknown" else (None, None)
    seen = seen_count(db, ex.cards, ex.phones, text=ex.ad_text)
    ctx = rules.Context(
        ex=ex, segment=seg, agency=agency, sponsor_listed=_sponsor_listed(db, ex) if seg == "wat_usa" else None,
        payee_seen=seen, linked_revoked=linked,
        official_total_usd=sum(p.amount for p in prices if p.currency == "USD") or None,
        rating_source=Source(title=rating_row.source_title, url=rating_row.source_url) if rating_row else None,
        warning=_warning(db, ex.country_code, lang),
    )
    wrow = _warning_row(db, ex.country_code)
    if wrow:
        ctx.warning_short = wrow.short_ru if lang == "ru" else wrow.short_uz
    flags = rules.evaluate(ctx, lang)
    level = rules.verdict(flags, seg != "unknown")
    as_of = data_as_of(db)
    if level == "green":
        summary = T["green_summary"][lang]
    elif level == "unknown":
        summary = T["unknown_summary"][lang]
    else:
        summary = rules.summary(flags, ctx, lang)
    return CheckResult(
        id=check_id,
        created_at=datetime.now(UTC),
        segment=seg,
        country=CountryRef(code=ex.country_code, name=country_name(ex.country_code, lang)) if ex.country_code else None,
        risk=Risk(level=level, title=rules.LABELS[level][lang], summary=summary),
        extracted=Extracted(
            agency_name=ex.agency_name, phones=ex.phones, cards=[mask_card(c) for c in ex.cards],
            amount=_money(ex.amount, ex.currency), payment_method=ex.payment_method, visa_type=ex.visa_type,
            sponsor=ex.sponsor,
        ),
        facts=_facts(db, ctx, seen, as_of, lang) if seg != "unknown" else [],
        law=Law(applies=True, article=T["law_article"][lang], text=T["law"][lang],
                source=rules.localize(rules.SRC_PAYMENT, lang)) if seg == "labor_agency" else None,
        honest_price=_honest_price(ctx, _shown_prices(db, seg), lang),
        flags=flags,
        country_warning=CountryWarningOut(text=ctx.warning[0], source=ctx.warning[1]) if ctx.warning and seg != "unknown" else None,
        alternatives=_alternatives(db, ctx, lang),
        payee=CheckPayee(seen_count=seen, text=T["payee_seen"][lang].format(n=seen)) if seen else None,
        graph=graph,
        help=HelpInfo(hotline=HOTLINE, mrc_url=MRC["url"]),
        data_as_of=as_of,
        disclaimer=T["disclaimer"][lang],
    )


def extract(ad: AdInput, lang: Lang) -> Extraction:
    try:
        return extract_llm(ad.text, ad.images)
    except LLMError as e:
        if ad.text and not ad.images:
            log.warning("LLM unavailable, regex fallback: %s", e)
            return extract_regex(ad.text)
        raise ApiError("ocr_failed" if ad.images else "llm_failed", lang=lang) from e


def run_check(db: Session, ad: AdInput, lang: Lang, source: str) -> CheckResult:
    key = ad.cache_key(lang)
    cached = db.query(Check).filter(Check.input_hash == key, Check.lang == lang).first()
    if cached:
        return CheckResult.model_validate(cached.result)
    ex = extract(ad, lang)
    result = build_result(db, ex, lang, f"chk_{secrets.token_hex(4)}")
    # a regex-only result is stored (stats, GET /checks/{id}) but never served from the cache:
    # the next request for the same ad should get the full LLM reading
    db.add(Check(id=result.id, input_hash=key if ex.source == "llm" else f"regex:{key}", lang=lang, source=source,
                 risk_level=result.risk.level, asks_money=ex.asks_money, result=result.model_dump(mode="json"),
                 created_at=result.created_at))
    db.commit()
    log.info("check %s seg=%s level=%s via=%s", result.id, result.segment, result.risk.level, ex.source)
    return result


def get_check(db: Session, check_id: str) -> CheckResult | None:
    row = db.get(Check, check_id)
    return CheckResult.model_validate(row.result) if row else None
