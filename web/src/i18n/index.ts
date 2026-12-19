import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { setLang } from '@/api/session';
import type { Lang } from '@/api/types';
import en from './en.json';
import ru from './ru.json';
import uz from './uz.json';

/** Interface languages. The API speaks uz and ru only: in English the verdict text comes in Russian. */
export type UiLang = Lang | 'en';
export const LANGS: readonly UiLang[] = ['uz', 'ru', 'en'];
export const apiLang = (ui: string | undefined): Lang => (ui === 'uz' ? 'uz' : ui ? 'ru' : 'uz');
const STORAGE_KEY = 'aldanma.lang';

function initialLang(): UiLang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'uz' || stored === 'ru' || stored === 'en') return stored;
  } catch {
    // storage unavailable (private mode, some WebViews)
  }
  return 'uz';
}

function apply(lang: UiLang) {
  setLang(apiLang(lang));
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

const lang = initialLang();
apply(lang);

void i18n.use(initReactI18next).init({
  resources: { uz: { translation: uz }, ru: { translation: ru }, en: { translation: en } },
  lng: lang,
  fallbackLng: 'uz',
  supportedLngs: LANGS,
  interpolation: { escapeValue: false },
  returnObjects: false,
});

i18n.on('languageChanged', (next) => apply(next === 'ru' || next === 'en' ? next : 'uz'));

export default i18n;
