from aiogram import Router

from aldanma_bot.api import current_first_name
from aldanma_bot.handlers import check, family, help, start, trip


async def _remember_name(handler, event, data):
    user = data.get("event_from_user")
    token = current_first_name.set(user.first_name if user else None)
    try:
        return await handler(event, data)
    finally:
        current_first_name.reset(token)


def build_router() -> Router:
    root = Router()
    root.message.outer_middleware(_remember_name)
    root.callback_query.outer_middleware(_remember_name)
    # order matters: commands and flows with state first, the catch-all "this is an ad" handler last
    for module in (start, family, trip, help, check):
        root.include_router(module.router)
    return root
