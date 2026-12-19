"""In-memory state for the fixture-backed stage. Replaced by the SQLAlchemy DB in step 2/4."""

from dataclasses import dataclass, field
from datetime import datetime

from app.models import CheckResult, FamilyMember, Trip


@dataclass
class Invite:
    owner_id: int
    expires_at: datetime


@dataclass
class Store:
    checks: dict[str, CheckResult] = field(default_factory=dict)
    trips: dict[int, list[Trip]] = field(default_factory=dict)
    family: dict[int, list[FamilyMember]] = field(default_factory=dict)
    invites: dict[str, Invite] = field(default_factory=dict)


store = Store()
