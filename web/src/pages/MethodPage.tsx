import { ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useDatasets, useEvidence } from '@/api/hooks';
import { FLAG_CODES, type Evidence, type FlagWeight, type RiskLevel } from '@/api/types';
import { DataAsOf } from '@/components/DataAsOf';
import { ErrorState } from '@/components/ErrorState';
import { cn } from '@/components/cn';
import { flagWeightMeta, RISK_ICON } from '@/components/risk';
import { PageShell } from '@/components/ui/PageShell';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { formatIsoDate } from '@/lib/format';
import { flagLabelKey } from '@/pages/landing/evidence/levels';
import { PipelineStages } from '@/pages/landing/Pipeline';

/** ZRU-501 (Uzbek text) on lex.uz; art. 15 as amended by ZRU-1095 of 11.11.2025. */
const LAW_URL = 'https://lex.uz/docs/-3992869';

function Section({
  id,
  title,
  lede,
  children,
}: {
  id: string;
  title: string;
  lede?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-16 sm:mt-20">
      <h2 id={id} className="text-xl font-semibold text-ink sm:text-2xl">
        {title}
      </h2>
      {lede && <p className="mt-2 max-w-3xl text-ink-muted">{lede}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function WeightChip({ weight, code }: { weight: FlagWeight; code: string }) {
  const { t } = useTranslation();
  const meta = flagWeightMeta(weight);
  const Icon = RISK_ICON[meta.iconName];
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        meta.tint,
        meta.text,
      )}
      title={t(flagLabelKey(code, weight))}
    >
      <Icon className={cn('size-3.5', meta.icon)} aria-hidden />
      {t(meta.labelKey)}
    </span>
  );
}

/** Every flag code of the contract, with the engine's weights and sources and how often it fired. */
function FlagTable({ ev }: { ev: Evidence }) {
  const { t } = useTranslation();
  const counts = new Map<string, number>();
  for (const f of ev.flags) counts.set(`${f.code}:${f.weight}`, f.count);

  return (
    <div className="overflow-hidden rounded-panel bg-surface ring-1 ring-line ring-inset">
      <div className="hidden grid-cols-12 gap-6 border-b border-line bg-well px-5 py-3 text-xs font-medium text-ink-muted md:grid">
        <span className="col-span-3">{t('method.flags.cols.sign')}</span>
        <span className="col-span-2">{t('method.flags.cols.weight')}</span>
        <span className="col-span-4">{t('method.flags.cols.trigger')}</span>
        <span className="col-span-2">{t('method.flags.cols.source')}</span>
        <span className="col-span-1 text-right">
          {t('method.flags.cols.seen', { total: ev.totals.ads_checked })}
        </span>
      </div>
      <ul className="divide-y divide-line">
        {FLAG_CODES.map((code) => {
          const rule = ev.rules.find((r) => r.code === code);
          const seen = rule?.weights.map((w) => counts.get(`${code}:${w}`) ?? 0) ?? [];
          return (
            <li key={code} className="grid gap-x-6 gap-y-3 px-5 py-4 md:grid-cols-12">
              <div className="md:col-span-3">
                <p className="font-semibold text-ink">{t(`flagCode.${code}`)}</p>
                <p className="figures mt-1 text-xs text-ink-muted">{code}</p>
              </div>
              <div className="flex flex-wrap gap-1.5 md:col-span-2 md:flex-col">
                {rule ? (
                  rule.weights.map((w) => <WeightChip key={w} weight={w} code={code} />)
                ) : (
                  <span className="w-fit rounded-pill bg-well px-2.5 py-0.5 text-xs text-ink-muted ring-1 ring-line ring-inset">
                    {t('method.flags.inactive')}
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-ink-muted md:col-span-4">
                {t(`method.flags.trigger.${code}`)}
              </p>
              <div className="text-sm md:col-span-2">
                {rule?.source?.url ? (
                  <a
                    href={rule.source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-start gap-1 font-medium text-primary hover:text-primary-hover"
                  >
                    <span>{t(`method.flags.source.${code}`)}</span>
                    <ArrowUpRight className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  </a>
                ) : (
                  <span className="text-ink-muted">{t(`method.flags.source.${code}`)}</span>
                )}
              </div>
              <p className="figures text-sm text-ink md:col-span-1 md:text-right">
                <span className="text-ink-muted md:hidden">
                  {t('method.flags.cols.seen', { total: ev.totals.ads_checked })}:{' '}
                </span>
                {rule ? seen.join(' + ') : '—'}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const LEVEL_RULES: { level: RiskLevel; key: string }[] = [
  { level: 'red', key: 'red' },
  { level: 'high', key: 'high' },
  { level: 'medium', key: 'medium' },
  { level: 'green', key: 'green' },
  { level: 'unknown', key: 'unknown' },
];

function Levels() {
  const { t } = useTranslation();
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {LEVEL_RULES.map((r) => (
        <li key={r.key} className="card flex flex-col gap-3 p-4">
          <RiskBadge level={r.level} size="sm" />
          <p className="text-sm leading-relaxed text-ink-muted">{t(`method.levels.${r.key}`)}</p>
        </li>
      ))}
    </ol>
  );
}

/** Open datasets (rows and newest record from GET /datasets) plus the sources that are not datasets. */
function Sources({ ev }: { ev: Evidence }) {
  const { t } = useTranslation();
  const datasets = useDatasets();
  if (datasets.isError)
    return <ErrorState error={datasets.error} onRetry={() => void datasets.refetch()} />;

  const rows: {
    key: string;
    title: string;
    size: string;
    date?: string;
    how: string;
    url?: string;
  }[] = [
    ...(datasets.data ?? []).map((d) => ({
      key: d.name,
      title: t(`datasets.titles.${d.name}`, { defaultValue: d.title }),
      size: t('method.sources.rows', { count: d.rows }),
      date: d.updated_at,
      how: t(`method.sources.how.${d.name}`, { defaultValue: t('method.sources.how.default') }),
      url: '/data',
    })),
    {
      key: 'law',
      title: t('method.sources.law'),
      size: t('method.sources.lawSize'),
      date: '2025-11-11',
      how: t('method.sources.how.law'),
      url: LAW_URL,
    },
    {
      key: 'ads',
      title: t('method.sources.ads'),
      size: t('method.sources.rows', { count: ev.totals.ads_checked }),
      date: ev.totals.date_to,
      how: t('method.sources.how.ads', { channels: ev.totals.channels }),
    },
    {
      key: 'warnings',
      title: t('method.sources.warnings'),
      size: t('method.sources.rows', { count: ev.sources.country_warnings }),
      how: t('method.sources.how.warnings'),
    },
  ];

  return (
    <div className="overflow-x-auto rounded-panel bg-surface ring-1 ring-line ring-inset">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="bg-well text-xs text-ink-muted">
          <tr>
            <th className="px-5 py-3 font-medium">{t('method.sources.cols.source')}</th>
            <th className="px-5 py-3 font-medium">{t('method.sources.cols.size')}</th>
            <th className="px-5 py-3 font-medium">{t('method.sources.cols.updated')}</th>
            <th className="px-5 py-3 font-medium">{t('method.sources.cols.how')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.key} className="align-top">
              <td className="px-5 py-3.5 font-semibold text-ink">
                {r.url ? (
                  <a
                    href={r.url}
                    {...(r.url.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                    className="text-primary hover:text-primary-hover"
                  >
                    {r.title}
                  </a>
                ) : (
                  r.title
                )}
              </td>
              <td className="figures px-5 py-3.5 whitespace-nowrap text-ink">{r.size}</td>
              <td className="figures px-5 py-3.5 whitespace-nowrap text-ink">
                {r.date ? formatIsoDate(r.date) : '—'}
              </td>
              <td className="px-5 py-3.5 text-ink-muted">{r.how}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MethodPage() {
  const { t } = useTranslation();
  const evidence = useEvidence();
  const ev = evidence.data;

  return (
    <PageShell>
      <header className="max-w-[46rem]">
        <h1 className="font-display text-title font-semibold text-ink">{t('pages.method')}</h1>
        <p className="mt-4 text-lede text-ink-muted">{t('method.lede')}</p>
        <DataAsOf className="mt-5" value={ev?.data_as_of} />
      </header>

      <Section id="method-steps" title={t('method.steps.title')} lede={t('method.steps.lede')}>
        <PipelineStages compact />
      </Section>

      {evidence.isError ? (
        <ErrorState
          error={evidence.error}
          onRetry={() => void evidence.refetch()}
          className="py-12"
        />
      ) : !ev ? (
        <div aria-hidden className="mt-16 h-96 animate-pulse rounded-panel bg-well" />
      ) : (
        <>
          <Section id="method-flags" title={t('method.flags.title')} lede={t('method.flags.lede')}>
            <FlagTable ev={ev} />
          </Section>

          <Section
            id="method-levels"
            title={t('method.levels.title')}
            lede={t('method.levels.lede')}
          >
            <Levels />
            <div className="mt-6 rounded-panel bg-risk-green-tint p-5 ring-1 ring-risk-green/30 ring-inset sm:p-6">
              <p className="font-semibold text-risk-green-ink">{t('method.green.title')}</p>
              <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-risk-green-ink">
                {t('method.green.text')}
              </p>
            </div>
          </Section>

          <Section
            id="method-sources"
            title={t('method.sources.title')}
            lede={t('method.sources.lede')}
          >
            <Sources ev={ev} />
          </Section>

          <Section id="method-limits" title={t('method.limits.title')}>
            <ul className="grid max-w-4xl gap-3 text-ink-muted sm:grid-cols-2">
              {(['llm', 'fuzzy', 'text', 'abroad'] as const).map((k) => (
                <li key={k} className="card p-4 text-sm leading-relaxed">
                  {t(`method.limits.items.${k}`)}
                </li>
              ))}
              {ev.model.limitations.map((l) => (
                <li key={l.key} className="card p-4 text-sm leading-relaxed">
                  {t(`landing.evidence.model.limits.items.${l.key}`, {
                    count: l.ads ?? l.channels ?? 0,
                    of: l.of ?? 0,
                  })}
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
    </PageShell>
  );
}
