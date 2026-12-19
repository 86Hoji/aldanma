import { ArrowRight, ArrowUpRight, CreditCard, RotateCcw, Send, Share2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CheckResult, CountryWarning, Fact, Graph, Payee, Source } from '@/api/types';
import { DemoBadge } from '@/components/DemoBadge';
import { cn } from '@/components/cn';
import { factStatusMeta, flagWeightMeta, RISK_ICON, riskLevelMeta } from '@/components/risk';
import { Button } from '@/components/ui/Button';
import { formatIsoDate } from '@/lib/format';
import { BOT_URL } from '@/lib/links';

/** Blocks of the verdict card, shared by the hero (short) and /result/:id (full). */

export function SourceLink({ source, className }: { source: Source; className?: string }) {
  const { t } = useTranslation();
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex items-center gap-1 text-sm font-medium break-words text-primary hover:underline',
        className ?? 'mt-3',
      )}
    >
      <span className="sr-only">{t('landing.check.source')}: </span>
      {source.title}
      <ArrowUpRight aria-hidden size={14} className="shrink-0" />
    </a>
  );
}

export function BlockTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h3 className="text-[1.0625rem] font-semibold text-ink">{children}</h3>
      {aside && <span className="text-sm text-ink-muted">{aside}</span>}
    </div>
  );
}

const section = 'border-t border-line p-5 sm:p-7';

/** What was checked against open data: one row per fact, with its status and source. */
export function FactsBlock({ facts }: { facts: Fact[] }) {
  const { t } = useTranslation();
  if (facts.length === 0) return null;
  return (
    <section className={section}>
      <BlockTitle>{t('result.facts')}</BlockTitle>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {facts.map((fact) => {
          const m = factStatusMeta(fact.status);
          const Icon = RISK_ICON[m.iconName];
          return (
            <li key={fact.key} className="flex gap-3 py-3.5">
              <Icon aria-hidden size={18} className={cn('mt-0.5 shrink-0', m.icon)} />
              <div className="min-w-0 flex-1">
                <p className={cn('text-xs font-semibold tracking-wide uppercase', m.text)}>
                  {t(m.labelKey)}
                </p>
                <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink">{fact.text}</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <SourceLink source={fact.source} className="" />
                  <span className="text-xs text-ink-muted tabular-nums">
                    {formatIsoDate(fact.as_of)}
                  </span>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CountryWarningBlock({ warning }: { warning: CountryWarning }) {
  const { t } = useTranslation();
  const m = flagWeightMeta('warning');
  const Icon = RISK_ICON[m.iconName];
  return (
    <section className={section}>
      <div className={cn('flex gap-3 rounded-2xl p-4 ring-1 ring-inset', m.tint, m.ring)}>
        <Icon aria-hidden size={18} className={cn('mt-0.5 shrink-0', m.icon)} />
        <div className="min-w-0">
          <h3 className={cn('text-[0.9375rem] font-semibold', m.text)}>
            {t('result.countryWarning')}
          </h3>
          <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink">{warning.text}</p>
          <SourceLink source={warning.source} className="mt-2" />
        </div>
      </div>
    </section>
  );
}

/** Where the money is asked to go: the masked card and how often it was seen before. */
export function PayeeBlock({ payee, card }: { payee: Payee; card: string | undefined }) {
  const { t } = useTranslation();
  return (
    <section className={section}>
      <BlockTitle>{t('result.payee')}</BlockTitle>
      <div className="mt-4 flex items-start gap-3 rounded-2xl bg-well p-4 ring-1 ring-line ring-inset">
        <CreditCard aria-hidden size={20} className="mt-0.5 shrink-0 text-ink-muted" />
        <div className="min-w-0">
          {card && <p className="figures text-base break-all text-ink">{card}</p>}
          <p className={cn('text-[0.9375rem] leading-relaxed text-ink', card && 'mt-1')}>
            {payee.text}
          </p>
        </div>
      </div>
    </section>
  );
}

/** Links found between this ad and agencies; the graph itself lives at /graph/:agencyId. */
export function GraphBlock({ graph }: { graph: Graph }) {
  const { t } = useTranslation();
  const agency = graph.nodes.find((n) => n.type === 'agency');
  return (
    <section className={section}>
      <BlockTitle aside={<DemoBadge isDemo={graph.is_demo} />}>{t('result.graph')}</BlockTitle>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink">{graph.explanation}</p>
      {agency && (
        <Button
          to={`/graph/${encodeURIComponent(agency.id)}`}
          variant="ghost"
          iconEnd={ArrowRight}
          className="mt-4 max-sm:w-full"
        >
          {t('result.graphCta')}
        </Button>
      )}
    </section>
  );
}

/** Green never means "safe": the contract's disclaimer, on the green tint. */
export function GreenNote({ text }: { text: string }) {
  const m = riskLevelMeta('green');
  const Icon = RISK_ICON[m.iconName];
  return (
    <div className={cn('flex gap-3 rounded-2xl p-4 ring-1 ring-inset', m.tint, m.ring)}>
      <Icon aria-hidden size={18} className={cn('mt-0.5 shrink-0', m.icon)} />
      <p className={cn('text-[0.9375rem] leading-relaxed font-medium', m.text)}>{text}</p>
    </div>
  );
}

/**
 * The bot opens the check from `?start=chk_…`; its message carries the "send to family" button,
 * so sharing with family also goes through the bot (no backend call from the web).
 */
export function ResultActions({ result }: { result: CheckResult }) {
  const { t } = useTranslation();
  const botLink = `${BOT_URL}?start=${encodeURIComponent(result.id)}`;
  return (
    <div className="flex flex-wrap gap-2">
      <Button href={botLink} icon={Send} className="max-sm:w-full">
        {t('result.openBot')}
      </Button>
      <Button href={botLink} variant="ghost" icon={Share2} className="max-sm:w-full">
        {t('result.family')}
      </Button>
      <Button to="/check" variant="ghost" icon={RotateCcw} className="max-sm:w-full">
        {t('landing.check.another')}
      </Button>
    </div>
  );
}
