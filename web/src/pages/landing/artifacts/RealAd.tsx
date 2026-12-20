import { useTranslation } from 'react-i18next';
import type { EvidenceFlag, RiskLevel } from '@/api/types';
import { cn } from '@/components/cn';
import { flagWeightMeta } from '@/components/risk';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { formatIsoDate } from '@/lib/format';
import { flagLabelKey } from '../evidence/levels';

export interface RealAdProps {
  channel: string;
  date: string;
  text: string;
  /** UTF-16 offsets of the passage to mark. */
  highlight?: { start: number; end: number };
  verdict: RiskLevel;
  flags: EvidenceFlag[];
  className?: string;
}

/**
 * A real ad from the collected set, as an archived record rather than a Telegram mock-up: no
 * subscriber counts or views we do not have, the name and phone already masked by the build script.
 */
export function RealAd({ channel, date, text, highlight, verdict, flags, className }: RealAdProps) {
  const { t } = useTranslation();
  const before = highlight ? text.slice(0, highlight.start) : text;
  const marked = highlight ? text.slice(highlight.start, highlight.end) : '';
  const after = highlight ? text.slice(highlight.end) : '';
  return (
    <article className={cn('card overflow-hidden', className)}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-5 py-3">
        <span className="figures text-sm font-semibold text-ink">{channel}</span>
        <span className="figures text-sm text-ink-muted">{formatIsoDate(date)}</span>
        <span className="figures ml-auto rounded-xs border border-ink/20 px-2 py-0.5 text-[0.6875rem] tracking-[0.12em] text-ink-muted uppercase">
          {t('landing.hero.annotated.stamp')}
        </span>
      </header>
      <p className="px-5 py-4 text-[0.9375rem] leading-[1.7] text-ink">
        {before}
        {marked && (
          <mark className="rounded-[3px] bg-marker box-decoration-clone px-0.5 text-ink">
            {marked}
          </mark>
        )}
        {after}
      </p>
      <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-well px-5 py-3">
        <RiskBadge level={verdict} size="sm" />
        {flags.map((f) => {
          const meta = flagWeightMeta(f.weight);
          return (
            <span
              key={`${f.code}-${f.weight}`}
              className={cn(
                'rounded-pill px-2 py-0.5 text-[0.6875rem] leading-snug',
                meta.tint,
                meta.text,
              )}
            >
              {t(flagLabelKey(f.code, f.weight), { defaultValue: f.code })}
            </span>
          );
        })}
      </footer>
    </article>
  );
}
