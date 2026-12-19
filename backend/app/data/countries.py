"""Country names in Uzbek (Latin) and Russian for the countries Aldanma deals with."""

NAMES: dict[str, tuple[str, str]] = {
    "AE": ("BAA", "ОАЭ"), "AF": ("Afg'oniston", "Афганистан"), "AM": ("Armaniston", "Армения"),
    "AT": ("Avstriya", "Австрия"), "AU": ("Avstraliya", "Австралия"), "AZ": ("Ozarbayjon", "Азербайджан"),
    "BA": ("Bosniya va Gertsegovina", "Босния и Герцеговина"), "BE": ("Belgiya", "Бельгия"),
    "BG": ("Bolgariya", "Болгария"), "BY": ("Belarus", "Беларусь"), "CA": ("Kanada", "Канада"),
    "CH": ("Shveytsariya", "Швейцария"), "CN": ("Xitoy", "Китай"), "CY": ("Kipr", "Кипр"),
    "CZ": ("Chexiya", "Чехия"), "DE": ("Germaniya", "Германия"), "DK": ("Daniya", "Дания"),
    "EE": ("Estoniya", "Эстония"), "EG": ("Misr", "Египет"), "ES": ("Ispaniya", "Испания"),
    "FI": ("Finlyandiya", "Финляндия"), "FR": ("Fransiya", "Франция"), "GB": ("Buyuk Britaniya", "Великобритания"),
    "GE": ("Gruziya", "Грузия"), "GR": ("Gretsiya", "Греция"), "HR": ("Xorvatiya", "Хорватия"),
    "HU": ("Vengriya", "Венгрия"), "ID": ("Indoneziya", "Индонезия"), "IE": ("Irlandiya", "Ирландия"),
    "IL": ("Isroil", "Израиль"), "IN": ("Hindiston", "Индия"), "IR": ("Eron", "Иран"), "IT": ("Italiya", "Италия"),
    "JP": ("Yaponiya", "Япония"), "KG": ("Qirg'iziston", "Кыргызстан"), "KH": ("Kambodja", "Камбоджа"),
    "KR": ("Janubiy Koreya", "Южная Корея"), "KW": ("Quvayt", "Кувейт"), "KZ": ("Qozog'iston", "Казахстан"),
    "LA": ("Laos", "Лаос"), "LT": ("Litva", "Литва"), "LV": ("Latviya", "Латвия"), "MM": ("Myanma", "Мьянма"),
    "MT": ("Malta", "Мальта"), "MY": ("Malayziya", "Малайзия"), "NL": ("Niderlandiya", "Нидерланды"),
    "NO": ("Norvegiya", "Норвегия"), "NZ": ("Yangi Zelandiya", "Новая Зеландия"), "OM": ("Ummon", "Оман"),
    "PK": ("Pokiston", "Пакистан"), "PL": ("Polsha", "Польша"), "PT": ("Portugaliya", "Португалия"),
    "QA": ("Qatar", "Катар"), "RO": ("Ruminiya", "Румыния"), "RS": ("Serbiya", "Сербия"),
    "RU": ("Rossiya", "Россия"), "SA": ("Saudiya Arabistoni", "Саудовская Аравия"), "SE": ("Shvetsiya", "Швеция"),
    "SG": ("Singapur", "Сингапур"), "SI": ("Sloveniya", "Словения"), "SK": ("Slovakiya", "Словакия"),
    "TH": ("Tailand", "Таиланд"), "TJ": ("Tojikiston", "Таджикистан"), "TM": ("Turkmaniston", "Туркменистан"),
    "TR": ("Turkiya", "Турция"), "UA": ("Ukraina", "Украина"), "US": ("AQSH", "США"), "VN": ("Vyetnam", "Вьетнам"),
}


def country_name(code: str, lang: str = "uz") -> str:
    names = NAMES.get(code.upper())
    if not names:
        return code.upper()
    return names[1] if lang == "ru" else names[0]
