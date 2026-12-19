import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { setLang } from '@/api/session';
import type { Lang } from '@/api/types';
import ru from './ru.json';
import uz from './uz.json';

export const LANGS: readonly Lang[] = ['uz', 'ru'];
const STORAGE_KEY = 'aldanma.lang';

function initialLang(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'uz' || stored === 'ru') return stored;
  } catch {
    // storage unavailable (private mode, some WebViews)
  }
  return 'uz';
}

function apply(lang: Lang) {
  setLang(lang);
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
  resources: { uz: { translation: uz }, ru: { translation: ru } },
  lng: lang,
  fallbackLng: 'uz',
  supportedLngs: LANGS,
  interpolation: { escapeValue: false },
  returnObjects: false,
});

i18n.on('languageChanged', (next) => apply(next === 'ru' ? 'ru' : 'uz'));

export default i18n;
