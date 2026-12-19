from app.models.common import Model


class Embassy(Model):
    name: str
    address: str
    phone: str
    url: str


class Mrc(Model):
    name: str
    url: str


class ConsularFallback(Model):
    """Where to turn when the country has no Uzbek mission: the mission whose consular district covers it
    (`via_country`), otherwise the hotline (`via_country` null)."""

    text: str
    via_country: str | None
    phone: str
    url: str


class CountryCard(Model):
    code: str
    name: str
    embassy: Embassy | None  # null when there is no Uzbek mission; then `fallback` is set
    fallback: ConsularFallback | None
    consular_district: list[str]
    hotline: str
    mrc: Mrc
    rules: list[str]
    warnings: list[str]
