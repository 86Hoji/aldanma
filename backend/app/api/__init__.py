from fastapi import APIRouter

from app.api import agencies, check, countries, datasets, family, graph, help, internal, meta, payee, stats, trips
from app.models import ErrorResponse

ERROR_RESPONSES = {400: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 500: {"model": ErrorResponse}}

api_router = APIRouter(prefix="/api/v1", responses=ERROR_RESPONSES)
for module in (check, agencies, graph, countries, payee, trips, family, help, stats, datasets, meta, internal):
    api_router.include_router(module.router)
