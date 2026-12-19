from datetime import date

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.models import Agency, Rating, Revocation


def data_as_of(db: Session) -> date:
    """Date of the freshest official dataset (registry, revocations, ratings)."""
    dates = [db.query(func.max(m.updated_at)).scalar() for m in (Agency, Revocation, Rating)]
    dates = [d for d in dates if d]
    return max(dates) if dates else date.today()
