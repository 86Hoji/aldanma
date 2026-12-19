from datetime import date

from app.models.common import Model, ServiceStatus


class Stats(Model):
    ads_checked: int
    ads_asking_money: int
    agencies_in_registry: int
    revoked_licenses: int
    data_as_of: date


class DatasetInfo(Model):
    name: str
    title: str
    rows: int
    updated_at: date
    formats: list[str]
    url: str


class Meta(Model):
    version: str
    data_as_of: date
    llm: ServiceStatus
    ocr: ServiceStatus
