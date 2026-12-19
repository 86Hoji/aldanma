"""GET /meta: version, data_as_of and LLM/OCR health."""

from fastapi import APIRouter

from app.api.deps import LangQuery
from app.fixtures import load
from app.models import Meta

router = APIRouter(tags=["meta"])


@router.get("/meta", response_model=Meta)
def get_meta(lang: LangQuery = "uz") -> Meta:
    return Meta.model_validate(load("meta"))
