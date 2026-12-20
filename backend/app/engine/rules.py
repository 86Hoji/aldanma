"""All verdict rules in one place: code, weight, condition, text (uz/ru), source.

The verdict comes only from these rules, never from the LLM. Each flag states a checkable fact
with its source; the texts never call anyone a fraudster.

Verdict: any red → red; two or more high → red; one high → high; only medium → medium;
nothing serious → green; not about work abroad → unknown.
"""

import re
from collections.abc import Callable
from dataclasses import dataclass, field

from app.db.models import Agency
from app.engine.extract import Extraction
from app.models.check import Flag
from app.models.common import Source

ZRU_501 = "https://lex.uz/docs/-3992869"  # Uzbek text
ZRU_501_RU = "https://lex.uz/docs/3992894"  # Russian text
REGISTRY_URL = "https://gov.uz/oz/migration/activity_page/xususiy-bandlik-agentliklari_"
J1_URL = "https://www.state.gov/eca/exchange-vistor-program/j1-sponsor-directory/"

SRC_LICENCE = Source(title="ZRU-501, 13-modda — lex.uz", url=ZRU_501)
SRC_PAYMENT = Source(title="ZRU-501, 15-modda — lex.uz", url=ZRU_501)
RU_TITLES = {SRC_LICENCE.title: "ЗРУ-501, статья 13 — lex.uz", SRC_PAYMENT.title: "ЗРУ-501, статья 15 — lex.uz"}


def localize(source: Source | None, lang: str) -> Source | None:
    """Law sources point to the text in the reader's language."""
    if source is None or lang != "ru" or source.url != ZRU_501:
        return source
    return Source(title=RU_TITLES.get(source.title, source.title), url=ZRU_501_RU)
SRC_REGISTRY = Source(title="Reestr — gov.uz/migration", url=REGISTRY_URL)
SRC_STATE = Source(title="Migratsiya agentligi — rasmiy kanal", url="https://t.me/migratsiyaagentligi")
SRC_J1 = Source(title="J-1 Sponsor Directory — U.S. Department of State", url=J1_URL)


@dataclass
class Context:
    """Everything the rules may look at for one ad."""

    ex: Extraction
    segment: str
    agency: Agency | None = None
    sponsor_listed: bool | None = None  # None: no sponsor named
    payee_seen: int = 0
    linked_revoked: str | None = None  # one-sentence explanation from the graph
    official_total_usd: float | None = None  # required official fees for the segment
    rating_source: Source | None = None
    warning: tuple[str, Source] | None = None
    warning_short: str | None = None  # e.g. "Tailand — Myanmaga olib ketish sxemasi"

    @property
    def licensed(self) -> bool:
        return bool(self.agency and self.agency.in_registry and self.agency.status == "active")

    @property
    def state_program(self) -> bool:
        """The ad presents itself as a program of the state Migration Agency (it needs no private-agency licence).

        This is only a claim: the facts tell the reader to confirm it through the official channel, and payment
        to a card or in cash stays red whoever claims to run the program.
        """
        return not self.licensed and (self.ex.agency_role == "state" or claims_state(self.ex.ad_text))

    @property
    def needs_licence(self) -> bool:
        """The named organisation places people abroad, so it must be in the private-agency registry.

        A foreign employer hiring directly and a state program do not need that licence; the money rules still apply.
        """
        return not self.state_program and self.ex.agency_role != "employer"

    @property
    def abroad(self) -> bool:
        return self.segment != "unknown"

    @property
    def amount_usd(self) -> float | None:
        if self.ex.amount and (self.ex.currency or "").upper() in ("USD", "EUR"):
            return self.ex.amount
        return None


@dataclass
class Rule:
    code: str
    weight: str  # red | high | medium | warning
    when: Callable[[Context], bool]
    text: dict[str, str]
    source: Callable[[Context], Source | None] = field(default=lambda c: None)


PERSONAL = ("personal_card", "cash", "crypto")
STATE = re.compile(
    r"migratsiya\s+agentlig|миграция\s+агентлиг|tashqi\s+mehnat\s+migratsiyasi\s+agentlig"
    r"|агентств\w*\s+(?:по\s+вопросам\s+)?(?:внешней\s+трудовой\s+)?миграци"
    r"|migration\.gov\.uz|@migratsiyaagentligi|@uzmigration", re.I)


def claims_state(text: str | None) -> bool:
    return bool(STATE.search(text or ""))


def _name(c: Context) -> str:
    return c.ex.agency_name or ""


RULES: list[Rule] = [
    Rule(
        "not_in_registry", "red",
        lambda c: c.segment in ("labor_agency", "korea_eps") and bool(c.ex.agency_name)
        and (c.agency is None or not c.agency.in_registry) and c.needs_licence,
        {"uz": "\"{name}\" litsenziyalangan xususiy bandlik agentliklari reestrida yo'q. Xorijda ishga joylashtirish faqat litsenziya bilan mumkin",
         "ru": "«{name}» нет в реестре лицензированных частных агентств занятости. Трудоустройство за рубежом — только по лицензии"},
        lambda c: SRC_REGISTRY,
    ),
    Rule(
        "not_in_registry", "high",
        lambda c: c.segment in ("labor_agency", "korea_eps") and not c.ex.agency_name and not c.state_program,
        {"uz": "E'londa agentlik nomi va litsenziyasi ko'rsatilmagan",
         "ru": "В объявлении не указаны название агентства и лицензия"},
        lambda c: SRC_LICENCE,
    ),
    Rule(
        "license_revoked", "red",
        lambda c: c.agency is not None and c.agency.status in ("revoked", "suspended"),
        {"uz": "Agentlikning litsenziyasi bekor qilingan yoki to'xtatilgan",
         "ru": "Лицензия агентства отозвана или приостановлена"},
        lambda c: SRC_REGISTRY,
    ),
    # ZRU-501 art. 15 as amended by ZRU-1095 (11.11.2025): a licensed agency may charge, but only under a
    # contract registered in "Xorijda ish", paid into a bank deposit. The red signal is payment outside that path.
    Rule(
        "payment_outside_deposit", "red",
        lambda c: c.segment == "labor_agency" and c.ex.asks_money and (
            (not c.licensed and c.needs_licence) or c.ex.payment_method in PERSONAL),
        {"uz": "To'lov depozit va ro'yxatdan o'tgan shartnomasiz so'ralmoqda. Qonun bo'yicha agentlik pulni faqat \"Xorijda ish\" tizimida ro'yxatdan o'tgan shartnoma bo'yicha, bankdagi maxsus depozit orqali oladi",
         "ru": "Деньги просят мимо депозита и без зарегистрированного договора. По закону агентство получает деньги только по договору, зарегистрированному в системе «Xorijda ish», через специальный депозит в банке"},
        lambda c: SRC_PAYMENT,
    ),
    Rule(
        "personal_card", "red",
        lambda c: c.abroad and c.ex.asks_money and c.ex.payment_method in PERSONAL,
        {"uz": "Pul shaxsiy kartaga, naqd yoki kriptoda so'ralmoqda — bankdagi depozitga emas, qonun himoyasidan tashqarida",
         "ru": "Деньги просят на личную карту, наличными или в крипте — не на депозит в банке, вне защиты закона"},
        lambda c: SRC_PAYMENT if c.segment == "labor_agency" else None,
    ),
    Rule(
        "contract_not_registered", "medium",
        lambda c: c.segment == "labor_agency" and c.ex.asks_money and c.licensed
        and c.ex.payment_method not in PERSONAL and c.ex.contract_before_departure == "not_mentioned",
        {"uz": "Pul so'ralmoqda, lekin shartnoma haqida aytilmagan. To'lashdan oldin shartnoma \"Xorijda ish\" tizimida ro'yxatdan o'tganini tekshiring",
         "ru": "Деньги просят, но о договоре ничего не сказано. Перед оплатой проверьте, что договор зарегистрирован в системе «Xorijda ish»"},
        lambda c: SRC_PAYMENT,
    ),
    Rule(
        "eps_paid_selection", "red",
        lambda c: c.segment == "korea_eps" and c.ex.asks_money and (c.amount_usd is None or c.amount_usd > 50),
        {"uz": "Koreyaga EPS bo'yicha tanlov faqat davlat orqali o'tadi. \"Tanlovga yordam\" uchun pul so'rash — xavf belgisi",
         "ru": "Отбор в Корею по EPS проводит только государство. Деньги за «помощь с отбором» — признак риска"},
        lambda c: Source(title="Migratsiya agentligi", url="https://gov.uz/oz/migration"),
    ),
    Rule(
        "sponsor_not_listed", "red",
        lambda c: c.segment == "wat_usa" and c.sponsor_listed is False,
        {"uz": "\"{sponsor}\" AQSH Davlat departamentining J-1 Summer Work Travel homiylari ro'yxatida yo'q",
         "ru": "«{sponsor}» нет в списке спонсоров J-1 Summer Work Travel Госдепартамента США"},
        lambda c: SRC_J1,
    ),
    Rule(
        "sponsor_not_listed", "high",
        lambda c: c.segment == "wat_usa" and c.sponsor_listed is None,
        {"uz": "E'londa J-1 homiy tashkiloti ko'rsatilmagan — uni rasmiy ro'yxatdan tekshiring",
         "ru": "В объявлении не указан спонсор J-1 — проверьте его по официальному списку"},
        lambda c: SRC_J1,
    ),
    Rule(
        "linked_to_revoked", "high",
        lambda c: bool(c.linked_revoked),
        {"uz": "{linked}", "ru": "{linked}"},
    ),
    Rule(
        "price_above_official", "high",
        # Korea EPS only: W&T sponsors legally charge program fees, so a high W&T price alone proves nothing
        lambda c: c.segment == "korea_eps" and c.amount_usd is not None and bool(c.official_total_usd)
        and c.amount_usd > 3 * c.official_total_usd,
        {"uz": "So'ralgan summa rasmiy majburiy to'lovlardan bir necha barobar ko'p",
         "ru": "Запрошенная сумма в несколько раз больше официальных обязательных сборов"},
    ),
    Rule(
        "payee_in_complaints", "high",
        lambda c: c.payee_seen > 0,
        {"uz": "Bu karta yoki telefon raqami shikoyat qilingan boshqa e'lonlarda ham uchragan",
         "ru": "Эта карта или телефон встречались в других объявлениях с жалобами"},
    ),
    Rule(
        "tourist_visa", "high",
        lambda c: c.abroad and c.ex.visa_type == "tourist",
        {"uz": "Ishga turistik viza bilan yuborish va'da qilinmoqda — bu noqonuniy ishlashga olib keladi",
         "ru": "Предлагают ехать на работу по туристической визе — это ведёт к нелегальной работе"},
    ),
    Rule(
        "no_contract", "high",
        lambda c: c.abroad and c.ex.contract_before_departure == "no",
        {"uz": "Shartnoma ketishdan oldin emas, borgandan keyin berilishi aytilmoqda",
         "ru": "Договор обещают не до отъезда, а уже на месте"},
        lambda c: SRC_PAYMENT,
    ),
    Rule(
        "low_rating", "medium",
        lambda c: c.agency is not None and c.agency.rating == "qoniqarsiz",
        {"uz": "Agentlikning Migratsiya agentligi reytingidagi bahosi: qoniqarsiz ({score} ball)",
         "ru": "Оценка агентства в рейтинге Агентства миграции: неудовлетворительно ({score} баллов)"},
        lambda c: c.rating_source,
    ),
    Rule(
        "time_pressure", "medium",
        lambda c: c.abroad and "time_pressure" in c.ex.pressure,
        {"uz": "\"Joylar tugayapti\" kabi shoshiltirish — qaror qabul qilishga vaqt bermaslik usuli",
         "ru": "Давление сроками («места заканчиваются») — способ не дать время подумать"},
    ),
    Rule(
        "free_ticket", "medium",
        lambda c: c.abroad and "free_ticket" in c.ex.pressure,
        {"uz": "\"Bilet bepul\" — ko'p uchraydigan qopqon", "ru": "«Бесплатный билет» — частая приманка"},
    ),
    Rule(
        "trap_country", "warning",
        lambda c: c.abroad and c.warning is not None,
        {"uz": "{warning}", "ru": "{warning}"},
        lambda c: c.warning[1] if c.warning else None,
    ),
]


def evaluate(c: Context, lang: str) -> list[Flag]:
    flags: list[Flag] = []
    seen: set[str] = set()
    for rule in RULES:
        if rule.code in seen or not rule.when(c):
            continue
        seen.add(rule.code)
        text = rule.text[lang].format(
            name=_name(c), sponsor=c.ex.sponsor or "", linked=c.linked_revoked or "",
            score=c.agency.rating_score if c.agency else "", warning=c.warning[0] if c.warning else "",
        )
        flags.append(Flag(code=rule.code, weight=rule.weight, text=text, source=localize(rule.source(c), lang)))
    order = {"red": 0, "high": 1, "medium": 2, "warning": 3}
    return sorted(flags, key=lambda f: order[f.weight])


# risk.title is exactly the label of its level (contract: the title starts with it)
LABELS = {
    "red": {"uz": "Jiddiy xavf", "ru": "Серьёзный риск"},
    "high": {"uz": "Yuqori xavf", "ru": "Высокий риск"},
    "medium": {"uz": "Oʻrtacha xavf", "ru": "Средний риск"},
    "green": {"uz": "Jiddiy belgi topilmadi", "ru": "Серьёзных признаков нет"},
    "unknown": {"uz": "Aniqlanmadi", "ru": "Не определено"},
}

# A few words per flag for risk.summary. Facts only: no "the law bans it", no "fraudsters".
SHORT = {
    "not_in_registry": {"uz": "agentlik reestrda yoʻq", "ru": "агентства нет в реестре"},
    "license_revoked": {"uz": "agentlik litsenziyasi bekor qilingan yoki toʻxtatilgan",
                        "ru": "лицензия агентства отозвана или приостановлена"},
    "personal_card": {"uz": "pul depozit va shartnomasiz shaxsiy kartaga soʻralmoqda",
                      "ru": "деньги просят на личную карту без депозита и договора"},
    "payment_outside_deposit": {"uz": "pul depozit va roʻyxatdan oʻtgan shartnomasiz soʻralmoqda",
                                "ru": "деньги просят без депозита и зарегистрированного договора"},
    "eps_paid_selection": {"uz": "EPS tanlovi uchun pul soʻralmoqda", "ru": "просят деньги за отбор по EPS"},
    "sponsor_not_listed": {"uz": "homiy J-1 rasmiy roʻyxatida yoʻq", "ru": "спонсора нет в официальном списке J-1"},
    "linked_to_revoked": {"uz": "litsenziyasi bekor qilingan agentlik bilan bogʻliq",
                          "ru": "связь с агентством с отозванной лицензией"},
    "price_above_official": {"uz": "summa rasmiy toʻlovlardan bir necha barobar koʻp",
                             "ru": "сумма в разы больше официальных сборов"},
    "payee_in_complaints": {"uz": "karta yoki raqam shikoyatlarda uchragan", "ru": "карта или номер есть в жалобах"},
    "tourist_visa": {"uz": "ishga turistik viza bilan yuborilmoqda", "ru": "на работу отправляют по туристической визе"},
    "no_contract": {"uz": "shartnoma ketishdan oldin berilmaydi", "ru": "договор не дают до отъезда"},
    "low_rating": {"uz": "agentlik reytingi qoniqarsiz", "ru": "рейтинг агентства неудовлетворительный"},
    "contract_not_registered": {"uz": "shartnoma haqida aytilmagan", "ru": "о договоре не сказано"},
    "time_pressure": {"uz": "shoshiltirish bor", "ru": "есть давление сроками"},
    "free_ticket": {"uz": "«bilet bepul» vaʼdasi", "ru": "обещают «бесплатный билет»"},
}
MISSING_NAME = {"uz": "agentlik nomi koʻrsatilmagan", "ru": "название агентства не указано"}


def summary(flags: list[Flag], c: Context, lang: str) -> str:
    """Two most serious signs, plus the country scheme: "Agentlik reestrda yoʻq, pul …, Tailand — …"."""
    codes = [f.code for f in flags]
    top = [f for f in flags if f.weight in ("red", "high")] or [f for f in flags if f.weight == "medium"]
    parts: list[str] = []
    for f in top:
        if f.code == "payment_outside_deposit" and "personal_card" in codes:
            continue  # the card phrase says it more precisely
        if f.code == "not_in_registry" and f.weight == "high":
            text = MISSING_NAME[lang]
        else:
            text = SHORT.get(f.code, {}).get(lang)
        if text and text not in parts:
            parts.append(text)
        if len(parts) == 2:
            break
    if "trap_country" in codes and c.warning_short:
        parts.append(c.warning_short)
    if not parts:
        return ""
    out = ", ".join(parts)
    return out[0].upper() + out[1:] + "."


def verdict(flags: list[Flag], about_work_abroad: bool) -> str:
    if not about_work_abroad:
        return "unknown"
    weights = [f.weight for f in flags]
    if "red" in weights or weights.count("high") >= 2:
        return "red"
    if "high" in weights:
        return "high"
    if "medium" in weights:
        return "medium"
    return "green"
