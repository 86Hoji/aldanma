"""GET /meta: version, data_as_of and LLM/OCR health."""

from fastapi import APIRouter

from app.api.deps import LangQuery
from app.config import get_settings
from app.db.session import DbDep
from app.models import Meta
from app.services.data_as_of import data_as_of

router = APIRouter(tags=["meta"])
VERSION = "0.1.0"


@router.get("/meta", response_model=Meta)
def get_meta(db: DbDep, lang: LangQuery = "uz") -> Meta:
    # OCR is done by the same vision LLM, so both follow the LLM configuration.
    # Step 3 replaces this with the provider layer's live health.
    llm = "ok" if get_settings().llm_api_key else "down"
    return Meta(version=VERSION, data_as_of=data_as_of(db), llm=llm, ocr=llm)
