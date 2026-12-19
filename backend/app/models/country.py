from app.models.common import Model


class Embassy(Model):
    name: str
    address: str
    phone: str
    url: str


class Mrc(Model):
    name: str
    url: str


class CountryCard(Model):
    code: str
    name: str
    embassy: Embassy
    consular_district: list[str]
    hotline: str
    mrc: Mrc
    rules: list[str]
    warnings: list[str]
