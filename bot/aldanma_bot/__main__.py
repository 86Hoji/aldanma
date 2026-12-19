"""Run the bot (long polling): uv run python -m aldanma_bot"""

import asyncio
import logging

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.types import BotCommand, MenuButtonDefault, MenuButtonWebApp, WebAppInfo

from aldanma_bot.config import get_settings
from aldanma_bot.handlers import build_router
from aldanma_bot.services import api

COMMANDS = {
    "uz": [("start", "Boshlash"), ("lang", "Tilni o'zgartirish"), ("help_me", "🆘 Yordam kerak"),
           ("cancel", "Bekor qilish")],
    "ru": [("start", "Начать"), ("lang", "Сменить язык"), ("help_me", "🆘 Нужна помощь"), ("cancel", "Отмена")],
}
DESCRIPTION = {
    "uz": "Chet elda ish, Work and Travel va EPS e'lonlarini ochiq ma'lumotlar va qonun bo'yicha tekshiraman. "
          "E'lon matni, skrinshoti yoki havolasini yuboring.",
    "ru": "Проверяю объявления о работе за рубежом, Work and Travel и EPS по открытым данным и закону. "
          "Пришлите текст, скриншот или ссылку.",
}


def make_bot() -> Bot:
    return Bot(get_settings().bot_token, default=DefaultBotProperties(
        parse_mode=ParseMode.HTML, link_preview_is_disabled=True))


async def setup_profile(bot: Bot) -> None:
    for lang, items in COMMANDS.items():
        cmds = [BotCommand(command=c, description=d) for c, d in items]
        await bot.set_my_commands(cmds, language_code=None if lang == "uz" else lang)
        await bot.set_my_description(DESCRIPTION[lang], language_code=None if lang == "uz" else lang)
    # the Mini App opens from the menu button next to the input field (needs an https URL)
    url = get_settings().miniapp_url
    if url.startswith("https://"):
        await bot.set_chat_menu_button(menu_button=MenuButtonWebApp(text="Aldanma", web_app=WebAppInfo(url=url)))
    else:
        await bot.set_chat_menu_button(menu_button=MenuButtonDefault())


async def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    if not get_settings().bot_token:
        raise SystemExit("BOT_TOKEN is not set (bot/.env)")
    bot = make_bot()
    dp = Dispatcher()
    dp.include_router(build_router())
    await setup_profile(bot)
    await bot.delete_webhook(drop_pending_updates=False)
    try:
        await dp.start_polling(bot)
    finally:
        await api().close()
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
