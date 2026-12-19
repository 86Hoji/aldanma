from aiogram import Router

from aldanma_bot.handlers import check, family, help, start, trip


def build_router() -> Router:
    root = Router()
    # order matters: commands and flows with state first, the catch-all "this is an ad" handler last
    for module in (start, family, trip, help, check):
        root.include_router(module.router)
    return root
