from app.models.common import Model, PayeeType, RiskLevel


class PayeeCheckRequest(Model):
    value: str
    type: PayeeType


class PayeeCheckResult(Model):
    masked: str
    seen_count: int
    risk_level: RiskLevel
    text: str
