"""GET /meta: version, data_as_of and LLM/OCR health."""

from fastapi import APIRouter

from app.api.deps import LangQuery
from app.engine.llm import get_llm, health
from app.db.session import DbDep
from app.models import Meta
from app.services.data_as_of import data_as_of

router = APIRouter(tags=["meta"])
VERSION = "0.1.0"


@router.get("/meta", response_model=Meta)
def get_meta(db: DbDep, lang: LangQuery = "uz") -> Meta:
    # OCR is done by the same vision LLM, so both report the provider layer's live health.
    get_llm()  # make sure the provider is configured (sets health.configured)
    llm = health.status
    return Meta(version=VERSION, data_as_of=data_as_of(db), llm=llm, ocr=llm)
