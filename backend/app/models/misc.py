from datetime import date

from app.models.common import Model, ServiceStatus


class Stats(Model):
    ads_checked: int
    ads_asking_money: int
    ads_serious_risk: int  # checks with risk.level = red
    ads_unlicensed: int  # agency not in the registry, or no agency named (flag not_in_registry)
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
