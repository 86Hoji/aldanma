import type { Lang } from './types';

/**
 * Request-scoped values the client sends with every call. Kept here (not in React state)
 * so plain API functions can read them; the i18n setup and the Mini App shell update them.
 */
let lang: Lang = 'uz';
let telegramInitData: string | null = null;

export const getLang = (): Lang => lang;
export const setLang = (value: Lang): void => {
  lang = value;
};

export const getTelegramInitData = (): string | null => telegramInitData;
export const setTelegramInitData = (value: string | null): void => {
  telegramInitData = value && value.length > 0 ? value : null;
};
