import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { Evidence, EvidenceChannelKind } from '@/api/types';
import { cn } from '@/components/cn';
import { flagWeightMeta, riskLevelMeta } from '@/components/risk';
import { ease, viewportOnce } from '@/styles/motion';
import { LEVELS, flagLabelKey, pct } from './levels';

/** A small block title inside the evidence section. */
export function BlockTitle({ children, className }: { children: string; className?: string }) {
  return <h3 className={cn('text-base font-semibold text-ink', className)}>{children}</h3>;
}

/** Verdicts of every checked ad as one stacked bar: each segment grows in, in severity order. */
export function VerdictBar({ ev }: { ev: Evidence }) {
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());
  const total = ev.totals.ads_checked;
  return (
    <div>
      <BlockTitle>{t('landing.evidence.verdicts.title')}</BlockTitle>
      <div
        role="img"
        aria-label={LEVELS.map((l) => `${t(riskLevelMeta(l).labelKey)}: ${ev.verdicts[l]}`).join(
          ', ',
        )}
        className="mt-3 flex h-4 overflow-hidden rounded-pill bg-line"
      >
        {LEVELS.map((level, i) => {
          const share = total ? ev.verdicts[level] / total : 0;
          const left = total
            ? LEVELS.slice(0, i).reduce((sum, l) => sum + ev.verdicts[l], 0) / total
            : 0;
          return (
            <motion.span
              key={level}
              className={cn('h-full origin-left', riskLevelMeta(level).bg)}
              style={{ width: `${share * 100}%` }}
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={viewportOnce}
              transition={{
                duration: 0.7,
                delay: 0.15 + left * 1.2 + i * 0.05,
                ease: ease.outExpo,
              }}
            />
          );
        })}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        {LEVELS.map((level) => {
          const meta = riskLevelMeta(level);
          return (
            <li key={level} className="flex items-baseline gap-2 text-sm">
              <span
                aria-hidden
                className={cn('size-2.5 shrink-0 translate-y-[1px] rounded-full', meta.bg)}
              />
              <span className="text-ink-muted">{t(meta.labelKey)}</span>
              <span className="figures ml-auto font-semibold text-ink sm:ml-0">
                {ev.verdicts[level]}
                <span className="ml-1 font-normal text-ink-muted">
                  {pct(ev.verdicts[level], total)}%
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The flags the engine raised most often, with counts. */
export function FlagList({ ev, limit = 7 }: { ev: Evidence; limit?: number }) {
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());
  const rows = ev.flags.slice(0, limit);
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div>
      <BlockTitle>{t('landing.evidence.flags.title')}</BlockTitle>
      <ul className="mt-3 space-y-2.5">
        {rows.map((f) => {
          const meta = flagWeightMeta(f.weight);
          return (
            <li
              key={`${f.code}-${f.weight}`}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1"
            >
              <span className="flex min-w-0 items-center gap-2 text-sm text-ink">
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', meta.bg)} />
                <span className="truncate">
                  {t(flagLabelKey(f.code, f.weight), { defaultValue: f.code })}
                </span>
                <span className={cn('shrink-0 text-xs', meta.text)}>{t(meta.labelKey)}</span>
              </span>
              <span className="figures text-sm font-semibold text-ink">{f.count}</span>
              <span aria-hidden className="col-span-2 h-1 overflow-hidden rounded-pill bg-line">
                <motion.span
                  className={cn('block h-full origin-left rounded-pill', meta.bg)}
                  style={{ width: `${(f.count / max) * 100}%` }}
                  initial={reduce ? false : { scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={viewportOnce}
                  transition={{ duration: 0.8, ease: ease.outExpo }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const KIND_TONE: Record<EvidenceChannelKind, string> = {
  state: 'bg-primary-soft text-primary-hover',
  licensed: 'bg-well text-ink-muted ring-1 ring-line ring-inset',
  unlicensed: 'bg-risk-medium-tint text-risk-medium-ink',
  mixed: 'bg-well text-ink-muted ring-1 ring-line ring-inset',
};

/** Per channel: how many ads, what kind of publisher, and the share the engine rated red or high. */
export function ChannelTable({ ev }: { ev: Evidence }) {
  const { t } = useTranslation();
  return (
    <div>
      <BlockTitle>{t('landing.evidence.channels.title')}</BlockTitle>
      <div className="-mx-1 mt-2 overflow-x-auto px-1">
        <table className="w-full min-w-[22rem] border-collapse text-left text-sm">
          <caption className="sr-only">{t('landing.evidence.channels.title')}</caption>
          <thead>
            <tr className="border-b border-line text-xs text-ink-muted">
              <th scope="col" className="py-2 pr-2 font-medium">
                {t('landing.evidence.channels.channel')}
              </th>
              <th scope="col" className="py-2 pr-2 text-right font-medium">
                {t('landing.evidence.channels.ads')}
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                {t('landing.evidence.channels.share')}
              </th>
            </tr>
          </thead>
          <tbody>
            {ev.channels.map((c) => {
              const share = Math.round(c.red_high_share * 100);
              return (
                <tr key={c.channel} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2.5 pr-2 font-normal">
                    <span className="figures block truncate text-[0.8125rem] text-ink">
                      {c.channel}
                    </span>
                    <span
                      className={cn(
                        'mt-1 inline-block rounded-pill px-2 py-0.5 text-[0.6875rem] leading-tight',
                        KIND_TONE[c.kind],
                      )}
                    >
                      {t(`landing.evidence.channels.kind.${c.kind}`)}
                    </span>
                  </th>
                  <td className="figures py-2.5 pr-2 text-right align-top font-semibold text-ink">
                    {c.ads}
                  </td>
                  <td className="py-2.5 text-right align-top">
                    <span className="figures font-semibold text-ink">{share}%</span>
                    <span
                      aria-hidden
                      className="mt-1.5 ml-auto block h-1 w-20 overflow-hidden rounded-pill bg-line"
                    >
                      <span
                        className="block h-full rounded-pill bg-risk-red"
                        style={{ width: `${share}%` }}
                      />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
