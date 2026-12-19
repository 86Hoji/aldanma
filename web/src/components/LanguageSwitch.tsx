import { useTranslation } from 'react-i18next';
import { LANGS } from '@/i18n';
import { cn } from './cn';

export function LanguageSwitch({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  return (
    <div role="group" aria-label={t('lang.switch')} className={cn('flex gap-1', className)}>
      {LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={i18n.resolvedLanguage === lang}
          onClick={() => void i18n.changeLanguage(lang)}
          className={cn(
            'rounded-pill px-2 py-0.5 text-sm',
            i18n.resolvedLanguage === lang ? 'bg-ink text-surface' : 'text-ink-muted',
          )}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
