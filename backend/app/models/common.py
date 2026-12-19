"""Shared enums and small shapes. Mirrors contracts/API_CONTRACT.md → Enums."""

from typing import Literal

from pydantic import BaseModel, ConfigDict

Lang = Literal["uz", "ru"]
Segment = Literal["labor_agency", "korea_eps", "wat_usa", "wat_europe", "unknown"]
RiskLevel = Literal["red", "high", "medium", "green", "unknown"]
FlagWeight = Literal["red", "high", "medium", "warning"]
FactStatus = Literal["ok", "bad", "missing", "unknown"]
AgencyStatus = Literal["active", "suspended", "revoked", "not_found"]
GraphNodeType = Literal["agency", "phone", "card", "address", "director", "ad"]
GraphEdgeType = Literal["same_director", "same_phone", "same_address", "same_card", "mentioned_in"]
ClientSource = Literal["bot", "web", "miniapp"]
AlternativeType = Literal["agency", "program", "sponsor"]
PayeeType = Literal["card", "phone"]
PaymentMethod = Literal["personal_card", "company_account", "cash", "crypto", "unknown"]
VisaType = Literal["work", "tourist", "student", "j1", "e9", "unknown"]
ServiceStatus = Literal["ok", "degraded", "down"]
TripStatus = Literal["planned", "abroad", "returned"]
ErrorCode = Literal[
    "bad_request",
    "unsupported_input",
    "ocr_failed",
    "llm_failed",
    "not_found",
    "unauthorized",
    "rate_limited",
    "internal",
]

# Open strings (contract: not strict enums). Known values are documented only.
Rating = str  # a'lo | yaxshi | qoniqarli | qoniqarsiz
FactKey = str  # registry | license | rating | company_age | sponsor_list | payee | contract_registration
FlagCode = str  # payment_outside_deposit | contract_not_registered | not_in_registry | ... | trap_country


class Model(BaseModel):
    """Base for all contract shapes: unknown fields are rejected so drift is caught by tests."""

    model_config = ConfigDict(extra="forbid")


class Money(Model):
    amount: int | float
    currency: str


class Source(Model):
    title: str
    url: str


class ErrorBody(Model):
    code: ErrorCode
    message: str


class ErrorResponse(Model):
    error: ErrorBody
