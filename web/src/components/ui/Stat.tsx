import { animate, useInView, useReducedMotion } from 'framer-motion';
import { type ReactNode, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/lib/format';
import { ease } from '@/styles/motion';
import { cn } from '../cn';

export type StatTone = 'ink' | 'primary' | 'onBand';

const TONE: Record<StatTone, string> = {
  ink: 'text-ink',
  primary: 'text-primary',
  /** On the dark band: white figures. */
  onBand: 'text-on-band',
};

export interface StatProps {
  /** null/undefined while loading: shows a dash. */
  value: number | null | undefined;
  label: ReactNode;
  tone?: StatTone;
  size?: 'md' | 'lg';
  className?: string;
}

/**
 * A number from the database that counts up from zero the first time it scrolls into view,
 * so the reader sees it is a live count. Screen readers get the final value only.
 */
export function Stat({ value, label, tone = 'ink', size = 'lg', className }: StatProps) {
  const { i18n } = useTranslation();
  const lang = i18n.resolvedLanguage === 'ru' ? 'ru' : 'uz';
  const rootRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(rootRef, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const hasValue = typeof value === 'number';

  useEffect(() => {
    const node = numberRef.current;
    if (!node || !hasValue) return;
    if (reduce) {
      node.textContent = formatNumber(value, lang);
      return;
    }
    if (!inView) return;
    const controls = animate(0, value, {
      duration: Math.min(1.8, 0.9 + value / 400),
      ease: ease.outExpo,
      onUpdate: (v) => {
        node.textContent = formatNumber(Math.round(v), lang);
      },
    });
    return () => controls.stop();
  }, [value, hasValue, inView, reduce, lang]);

  return (
    <div ref={rootRef} className={cn('flex flex-col', className)}>
      <span
        className={cn(
          'display-figures leading-none',
          size === 'lg'
            ? 'text-[clamp(2.75rem,1.9rem+3vw,4.25rem)]'
            : 'text-[clamp(2rem,1.6rem+1.5vw,2.75rem)]',
          TONE[tone],
        )}
      >
        <span ref={numberRef} aria-hidden>
          {hasValue ? '0' : '—'}
        </span>
        {hasValue && <span className="sr-only">{formatNumber(value, lang)}</span>}
      </span>
      <span
        className={cn(
          'mt-3 max-w-[15rem] text-[0.9375rem] leading-snug',
          tone === 'onBand' ? 'text-on-band-muted' : 'text-ink-muted',
        )}
      >
        {label}
      </span>
    </div>
  );
}
