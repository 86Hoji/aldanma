"""Every text the bot shows, in Uzbek (Latin) and Russian. One file, one place to fix wording.

Wording rules: never call anyone a fraudster; green means "no serious signs of fraud found", never "safe".
"""

TEXTS: dict[str, dict[str, str]] = {
    # ---- start / language ----
    "choose_lang": {"uz": "Tilni tanlang / Выберите язык", "ru": "Tilni tanlang / Выберите язык"},
    "start": {
        "uz": ("<b>Aldanma</b> — chet elda ish, Work and Travel va EPS e'lonlarini ochiq ma'lumotlar va qonun "
               "asosida tekshiradi.\n\n"
               "E'lon matnini, skrinshotini, PDF yoki Telegram post havolasini yuboring — yoki postni shu yerga "
               "forward qiling.\n\nKetayotgan bo'lsangiz: safaringizni qo'shing, oilangizni ulang, kerak bo'lsa "
               "«🆘 Yordam kerak» tugmasini bosing."),
        "ru": ("<b>Aldanma</b> проверяет объявления о работе за рубежом, Work and Travel и EPS по открытым данным "
               "и закону.\n\n"
               "Пришлите текст объявления, скриншот, PDF или ссылку на пост в Telegram — или просто перешлите пост "
               "сюда.\n\nЕсли уезжаете: добавьте поездку, подключите семью, а в беде нажмите «🆘 Нужна помощь»."),
    },
    "lang_set": {"uz": "Til: o'zbekcha ✅", "ru": "Язык: русский ✅"},

    # ---- menu ----
    "menu_check": {"uz": "🔍 E'lonni tekshirish", "ru": "🔍 Проверить объявление"},
    "menu_trip": {"uz": "✈️ Safarim", "ru": "✈️ Моя поездка"},
    "menu_family": {"uz": "👨‍👩‍👧 Oila himoyasi", "ru": "👨‍👩‍👧 Семейная защита"},
    "menu_help": {"uz": "🆘 Yordam kerak", "ru": "🆘 Нужна помощь"},
    "menu_lang": {"uz": "🌐 Til", "ru": "🌐 Язык"},
    "send_ad": {
        "uz": "E'lon matnini, skrinshotini, PDF faylni yoki Telegram post havolasini yuboring.",
        "ru": "Пришлите текст объявления, скриншот, PDF или ссылку на пост в Telegram.",
    },
    "cancel": {"uz": "Bekor qilish", "ru": "Отмена"},
    "cancelled": {"uz": "Bekor qilindi.", "ru": "Отменено."},

    # ---- check ----
    "checking": {"uz": "⏳ Tekshirilmoqda… (30 soniyagacha)", "ru": "⏳ Проверяю… (до 30 секунд)"},
    "busy": {"uz": "Oldingi tekshiruv hali tugamadi, biroz kuting.", "ru": "Предыдущая проверка ещё идёт, подождите."},
    "too_big": {"uz": "Fayl 10 MB dan katta.", "ru": "Файл больше 10 МБ."},
    "bad_file": {"uz": "Faqat rasm (jpg, png, webp) yoki PDF.", "ru": "Только изображение (jpg, png, webp) или PDF."},
    "backend_down": {"uz": "Server javob bermayapti. Birozdan keyin qayta urinib ko'ring.",
                     "ru": "Сервер не отвечает. Попробуйте чуть позже."},
    "sec_facts": {"uz": "📋 Faktlar", "ru": "📋 Факты"},
    "sec_law": {"uz": "⚖️ Qonun va halol narx", "ru": "⚖️ Закон и честная цена"},
    "sec_flags": {"uz": "🚩 Xavf belgilari", "ru": "🚩 Признаки риска"},
    "sec_alt": {"uz": "✅ Qonuniy yo'l", "ru": "✅ Законный путь"},
    "sec_links": {"uz": "🔗 Bog'lanishlar", "ru": "🔗 Связи"},
    "asked": {"uz": "Sizdan so'ralgan: {money}", "ru": "У вас просят: {money}"},
    "refundable": {"uz": "qaytariladi", "ru": "возвращается"},
    "rating": {"uz": "reyting: {r}", "ru": "рейтинг: {r}"},
    "data_as_of": {"uz": "Ma'lumotlar holati: {d}", "ru": "Данные на: {d}"},
    "btn_share": {"uz": "👨‍👩‍👧 Oilaga yuborish", "ru": "👨‍👩‍👧 Отправить семье"},
    "btn_miniapp": {"uz": "📱 Batafsil (Mini App)", "ru": "📱 Подробнее (Mini App)"},
    "btn_payee": {"uz": "💳 Karta yoki raqamni tekshirish", "ru": "💳 Проверить карту или номер"},
    "btn_trip": {"uz": "✈️ Ketyapman — safarimni himoyalash", "ru": "✈️ Еду — защитить поездку"},
    "check_missing": {"uz": "Tekshiruv topilmadi.", "ru": "Проверка не найдена."},

    # ---- payee ----
    "payee_ask": {"uz": "Karta raqami yoki telefon raqamini yuboring.",
                  "ru": "Пришлите номер карты или телефона."},
    "payee_bad": {"uz": "Bu karta yoki telefon raqamiga o'xshamaydi.",
                  "ru": "Это не похоже на номер карты или телефона."},

    # ---- family ----
    "family_none": {
        "uz": ("Oila himoyasi hali ulanmagan.\n\nHavolani yaqiningizga yuboring: u «Start» ni bossa, tekshiruvlar va "
               "yordam so'rovlaringiz unga keladi, uniki esa sizga."),
        "ru": ("Семейная защита пока не подключена.\n\nОтправьте ссылку близкому человеку: когда он нажмёт «Start», "
               "ваши проверки и просьбы о помощи будут приходить ему (а его — вам)."),
    },
    "family_list": {"uz": "Oila himoyasi ulangan:\n{names}", "ru": "Семейная защита подключена:\n{names}"},
    "btn_invite": {"uz": "➕ Taklif havolasi", "ru": "➕ Ссылка-приглашение"},
    "btn_unlink": {"uz": "✖️ {name} ni uzish", "ru": "✖️ Отключить {name}"},
    "invite": {
        "uz": "Bu havolani yaqiningizga yuboring (24 soat amal qiladi, bir marta):\n{link}",
        "ru": "Отправьте эту ссылку близкому (действует 24 часа, один раз):\n{link}",
    },
    "btn_forward_invite": {"uz": "📤 Yuborish", "ru": "📤 Отправить"},
    "invite_share_text": {"uz": "Aldanma: oila himoyasiga qo'shiling", "ru": "Aldanma: подключитесь к семейной защите"},
    "linked": {
        "uz": "✅ Siz {name} bilan oila himoyasiga ulandingiz. Uning tekshiruvlari va yordam so'rovlari sizga keladi.",
        "ru": "✅ Вы подключены к семейной защите с {name}. Его/её проверки и просьбы о помощи будут приходить вам.",
    },
    "unlinked": {"uz": "Uzildi.", "ru": "Отключено."},
    "shared": {"uz": "Yuborildi: {n} kishi.", "ru": "Отправлено: {n} чел."},
    "shared_none": {
        "uz": "Oilangiz hali ulanmagan. «👨‍👩‍👧 Oila himoyasi» orqali taklif yuboring.",
        "ru": "Семья ещё не подключена. Пригласите через «👨‍👩‍👧 Семейная защита».",
    },

    # ---- trip ----
    "trip_country": {"uz": "Qaysi davlatga ketyapsiz? Tanlang yoki nomini yozing.",
                     "ru": "В какую страну едете? Выберите или напишите название."},
    "trip_country_bad": {"uz": "Davlatni tanimadim. Masalan: Polsha, Koreya, PL.",
                         "ru": "Не узнал страну. Например: Польша, Корея, PL."},
    "trip_visa": {"uz": "Viza (yoki ish ruxsatnomasi) qachon tugaydi? Sana: KK.OO.YYYY",
                  "ru": "Когда истекает виза (или разрешение на работу)? Дата: ДД.ММ.ГГГГ"},
    "trip_contract": {"uz": "Mehnat shartnomasi qachon tugaydi? Sana: KK.OO.YYYY",
                      "ru": "Когда заканчивается трудовой договор? Дата: ДД.ММ.ГГГГ"},
    "trip_date_bad": {"uz": "Sanani KK.OO.YYYY ko'rinishida yozing, masalan 01.03.2027.",
                      "ru": "Напишите дату как ДД.ММ.ГГГГ, например 01.03.2027."},
    "trip_saved": {
        "uz": "✅ Safar saqlandi: {country}. Viza va shartnoma tugashidan 30, 7 va 1 kun oldin eslataman.",
        "ru": "✅ Поездка сохранена: {country}. Напомню за 30, 7 и 1 день до конца визы и договора.",
    },
    "trips_none": {"uz": "Safar hali qo'shilmagan.", "ru": "Поездок пока нет."},
    "trip_line": {"uz": "{country}: viza {visa}, shartnoma {contract}", "ru": "{country}: виза {visa}, договор {contract}"},
    "btn_add_trip": {"uz": "➕ Safar qo'shish", "ru": "➕ Добавить поездку"},
    "country_card": {
        "uz": "<b>{name}</b>\n\n🏛 {embassy}\n📍 {address}\n📞 {phone}\n🌐 {url}\n☎️ Migratsiya agentligi: {hotline}",
        "ru": "<b>{name}</b>\n\n🏛 {embassy}\n📍 {address}\n📞 {phone}\n🌐 {url}\n☎️ Агентство миграции: {hotline}",
    },
    "country_fallback": {
        "uz": "<b>{name}</b>\n\n🏛 {text}\n📞 {phone}\n🌐 {url}\n☎️ Migratsiya agentligi: {hotline}",
        "ru": "<b>{name}</b>\n\n🏛 {text}\n📞 {phone}\n🌐 {url}\n☎️ Агентство миграции: {hotline}",
    },
    "rules": {"uz": "Qoidalar:", "ru": "Правила:"},
    "no_mission": {
        "uz": "Bu davlatda O'zbekiston elchixonasi yo'q. Muammo bo'lsa: Migratsiya agentligi 1282.",
        "ru": "В этой стране нет посольства Узбекистана. Если проблема: Агентство миграции 1282.",
    },

    # ---- help ----
    "help_ask": {
        "uz": ("Oilangizga xabar yuboraman va elchixona kontaktlarini beraman.\n\nJoylashuvingizni ham yuborasizmi? "
               "U faqat oilangizga boradi va saqlanmaydi."),
        "ru": ("Я сообщу вашей семье и дам контакты посольства.\n\nОтправить и вашу геолокацию? "
               "Она уйдёт только семье и не сохраняется."),
    },
    "btn_location": {"uz": "📍 Joylashuv bilan yuborish", "ru": "📍 Отправить с геолокацией"},
    "btn_no_location": {"uz": "Joylashuvsiz yuborish", "ru": "Отправить без геолокации"},
    "help_country": {"uz": "Hozir qaysi davlatdasiz?", "ru": "В какой вы сейчас стране?"},
    "help_sent": {"uz": "🆘 Oilangizdan {n} kishiga xabar yuborildi.", "ru": "🆘 Сообщение отправлено семье: {n} чел."},
    "help_no_family": {
        "uz": "Oilangiz ulanmagan — xabar hech kimga ketmadi. Quyidagi raqamlarga o'zingiz qo'ng'iroq qiling.",
        "ru": "Семья не подключена — сообщение никому не ушло. Позвоните по номерам ниже сами.",
    },
    "steps": {"uz": "Nima qilish kerak:", "ru": "Что делать:"},
}

LEVEL_ICON = {"red": "🔴", "high": "🟠", "medium": "🟡", "green": "🟢", "unknown": "⚪"}
FACT_ICON = {"ok": "✅", "bad": "❌", "missing": "➖", "unknown": "⚪"}
FLAG_ICON = {"red": "🔴", "high": "🟠", "medium": "🟡", "warning": "⚠️"}

# Countries the trip and help flows offer as buttons, plus names users type (uz Latin / Cyrillic, ru).
POPULAR = ["PL", "KR", "TR", "RU", "DE", "GB", "US", "AE", "KZ", "JP"]
COUNTRY_NAMES: dict[str, tuple[str, str, tuple[str, ...]]] = {
    "PL": ("Polsha", "Польша", ("polsha", "польша", "polsha", "polsh", "poland", "полша")),
    "KR": ("Janubiy Koreya", "Южная Корея", ("koreya", "korea", "корея", "кorea", "janubiy koreya")),
    "TR": ("Turkiya", "Турция", ("turkiya", "turkey", "турция", "туркия")),
    "RU": ("Rossiya", "Россия", ("rossiya", "russia", "россия", "росия")),
    "DE": ("Germaniya", "Германия", ("germaniya", "germany", "германия")),
    "GB": ("Buyuk Britaniya", "Великобритания", ("angliya", "britaniya", "uk", "англия", "великобритания")),
    "US": ("AQSH", "США", ("aqsh", "amerika", "usa", "сша", "америка")),
    "AE": ("BAA", "ОАЭ", ("baa", "dubay", "uae", "оаэ", "дубай", "эмираты")),
    "KZ": ("Qozog'iston", "Казахстан", ("qozogiston", "qozog'iston", "kazakhstan", "казахстан")),
    "JP": ("Yaponiya", "Япония", ("yaponiya", "japan", "япония")),
    "CZ": ("Chexiya", "Чехия", ("chexiya", "czech", "чехия")),
    "LT": ("Litva", "Литва", ("litva", "lithuania", "литва")),
    "LV": ("Latviya", "Латвия", ("latviya", "latvia", "латвия")),
    "HU": ("Vengriya", "Венгрия", ("vengriya", "hungary", "венгрия")),
    "SK": ("Slovakiya", "Словакия", ("slovakiya", "slovakia", "словакия")),
    "HR": ("Xorvatiya", "Хорватия", ("xorvatiya", "croatia", "хорватия")),
    "IL": ("Isroil", "Израиль", ("isroil", "israel", "израиль")),
    "SA": ("Saudiya Arabistoni", "Саудовская Аравия", ("saudiya", "saudi", "саудовская")),
    "TH": ("Tailand", "Таиланд", ("tailand", "tayland", "thailand", "таиланд", "тайланд")),
    "CN": ("Xitoy", "Китай", ("xitoy", "china", "китай")),
    "FR": ("Fransiya", "Франция", ("fransiya", "france", "франция")),
    "IT": ("Italiya", "Италия", ("italiya", "italy", "италия")),
    "ES": ("Ispaniya", "Испания", ("ispaniya", "spain", "испания")),
    "KG": ("Qirg'iziston", "Кыргызстан", ("qirgiziston", "kyrgyzstan", "киргизия", "кыргызстан")),
}


def t(key: str, lang: str, **kw: object) -> str:
    text = TEXTS[key]["ru" if lang == "ru" else "uz"]
    return text.format(**kw) if kw else text


def country_label(code: str, lang: str) -> str:
    names = COUNTRY_NAMES.get(code)
    return (names[1] if lang == "ru" else names[0]) if names else code


def parse_country(text: str) -> str | None:
    q = text.strip().lower().replace("‘", "'").replace("’", "'")
    if len(q) == 2 and q.isalpha():
        return q.upper()
    for code, (uz, ru, aliases) in COUNTRY_NAMES.items():
        if q in (uz.lower(), ru.lower()) or any(q.startswith(a) or a in q for a in aliases):
            return code
    return None


def all_texts(key: str) -> set[str]:
    """Both language variants: menu buttons must work whatever language the user picked."""
    return set(TEXTS[key].values())
