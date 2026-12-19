import { motion } from 'framer-motion';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGS } from '@/i18n';
import { spring } from '@/styles/motion';
import { cn } from './cn';

/** uz / ru segmented switch. The pill slides to the active language. */
export function LanguageSwitch({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const pillId = useId();
  return (
    <div
      role="group"
      aria-label={t('lang.switch')}
      className={cn('glass-chip relative inline-flex items-center p-0.5', className)}
    >
      {LANGS.map((lang) => {
        const active = i18n.resolvedLanguage === lang;
        return (
          <button
            key={lang}
            type="button"
            lang={lang}
            aria-pressed={active}
            aria-label={t(`lang.${lang}`)}
            onClick={() => void i18n.changeLanguage(lang)}
            className={cn(
              'relative h-7 min-w-9 rounded-pill px-2.5 font-mono text-xs font-semibold tracking-wider uppercase transition-colors duration-200',
              active ? 'text-night-950' : 'text-ink-muted hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={pillId}
                aria-hidden
                className="absolute inset-0 rounded-pill bg-turquoise"
                transition={spring.snappy}
              />
            )}
            <span className="relative">{lang}</span>
          </button>
        );
      })}
    </div>
  );
}
