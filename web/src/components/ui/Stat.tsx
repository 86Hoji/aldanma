import { animate, useInView, useReducedMotion } from 'framer-motion';
import { type ReactNode, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/lib/format';
import { ease } from '@/styles/motion';
import { cn } from '../cn';

export type StatTone = 'ink' | 'gold' | 'turquoise';

const TONE: Record<StatTone, string> = {
  ink: 'text-ink',
  gold: 'text-gold',
  turquoise: 'text-turquoise-bright',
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
          'figures leading-none font-medium tracking-tight',
          size === 'lg'
            ? 'text-[clamp(3rem,2rem+3.6vw,4.75rem)]'
            : 'text-[clamp(2.25rem,1.7rem+1.8vw,3rem)]',
          TONE[tone],
        )}
      >
        <span ref={numberRef} aria-hidden>
          {hasValue ? '0' : '—'}
        </span>
        {hasValue && <span className="sr-only">{formatNumber(value, lang)}</span>}
      </span>
      <span className="mt-3 max-w-[16rem] text-sm leading-snug text-ink-muted">{label}</span>
    </div>
  );
}
