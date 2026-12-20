import { ArrowUpRight, GitBranch, Search } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { datasetDownloadUrl } from '@/api/client';
import { API_URL } from '@/api/config';
import { useAgencySearch, useDatasets, useEvidence, useStats } from '@/api/hooks';
import { DataAsOf } from '@/components/DataAsOf';
import { ErrorState } from '@/components/ErrorState';
import { agencyStatusMeta } from '@/components/risk';
import { PageShell } from '@/components/ui/PageShell';
import { formatIsoDate, formatNumber, formatPhone } from '@/lib/format';

/** Where the API server lives: API_URL minus "/api/v1" (openapi.json sits at the server root). */
const API_ORIGIN = API_URL.replace(/\/api\/v1$/, '') || window.location.origin;

const ENDPOINTS = [
  { method: 'POST', path: '/check', key: 'check' },
  { method: 'GET', path: '/agencies?q=', key: 'agencies' },
  { method: 'GET', path: '/graph/{agency_id}', key: 'graph' },
  { method: 'GET', path: '/countries/{iso2}', key: 'countries' },
  { method: 'GET', path: '/datasets/{name}?format=csv', key: 'datasets' },
  { method: 'GET', path: '/stats', key: 'stats' },
] as const;

/** A sample ad in the reader's language. The API answers in uz or ru only, so English keeps lang=uz. */
const CURL_SAMPLE: Record<'uz' | 'ru' | 'en', { lang: 'uz' | 'ru'; text: string }> = {
  uz: { lang: 'uz', text: 'Polshaga ish, oldindan $1500 kartaga' },
  ru: { lang: 'ru', text: 'Работа в Польше, предоплата $1500 на карту' },
  en: { lang: 'uz', text: 'Job in Poland, $1500 upfront to a card' },
};

const SOURCES = [
  { key: 'registry', url: 'https://gov.uz/oz/migration' },
  { key: 'law', url: 'https://lex.uz/docs/3992894' },
  { key: 'j1', url: 'https://j1visa.state.gov/participants/how-to-apply/sponsor-search/' },
  { key: 'mfa', url: 'https://gov.uz/oz/mfa' },
] as const;

function RegistrySearch() {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const search = useAgencySearch(q, 8);
  const rows = q.trim() ? (search.data ?? []) : [];

  return (
    <section aria-labelledby="registry-title" className="card rounded-[1.5rem] p-6 sm:p-8">
      <h2 id="registry-title" className="text-xl font-semibold text-ink">
        {t('dataPage.registry.title')}
      </h2>
      <p className="mt-2 text-ink-muted">{t('dataPage.registry.text')}</p>
      <label className="mt-6 flex items-center gap-3 rounded-xl border border-line-strong bg-well px-4 py-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
        <Search className="size-5 shrink-0 text-ink-muted" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('dataPage.registry.placeholder')}
          className="w-full bg-transparent text-ink outline-none placeholder:text-ink-muted"
          aria-label={t('dataPage.registry.title')}
        />
      </label>

      {search.isError ? (
        <ErrorState error={search.error} onRetry={() => void search.refetch()} className="py-8" />
      ) : q.trim() && rows.length === 0 && !search.isFetching ? (
        <p className="mt-6 text-ink-muted">{t('dataPage.registry.none')}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {rows.map((a) => {
            const meta = agencyStatusMeta(a.status);
            return (
              <li key={a.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{a.name}</p>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
                    <span className="figures">
                      {t('dataPage.registry.license')} {a.license_no}
                    </span>
                    {a.phone && <span className="figures">{formatPhone(a.phone)}</span>}
                    {a.rating && (
                      <span>
                        {t('dataPage.registry.rating')}: {a.rating}
                      </span>
                    )}
                  </p>
                </div>
                <span
                  className={`inline-flex w-fit items-center gap-2 rounded-pill px-3 py-1 text-sm font-medium ${meta.tint} ${meta.text}`}
                >
                  <span aria-hidden className={`size-2 rounded-full ${meta.bg}`} />
                  {t(meta.labelKey)}
                </span>
                <Link
                  to={`/graph/${a.id}`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-hover"
                >
                  <GitBranch className="size-4" aria-hidden />
                  {t('dataPage.registry.links')}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-sm text-ink-muted">{t('dataPage.registry.privacy')}</p>
    </section>
  );
}

export default function DataPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage === 'ru' ? 'ru' : 'uz';
  const stats = useStats();
  const datasets = useDatasets();
  const sources = useEvidence().data?.sources;
  const uiLang = i18n.resolvedLanguage;
  const sample = CURL_SAMPLE[uiLang === 'ru' || uiLang === 'en' ? uiLang : 'uz'];

  const figures = [
    { value: stats.data?.agencies_in_registry, label: t('dataPage.stats.agencies') },
    {
      value: stats.data?.revoked_licenses,
      label: t('dataPage.stats.revoked'),
      note: sources
        ? t('dataPage.stats.revokedNote', {
            suspended: sources.revocations_suspended,
            records: sources.revocation_records,
          })
        : undefined,
    },
    { value: datasets.data?.length, label: t('dataPage.stats.datasets') },
    { value: stats.data?.ads_checked, label: t('dataPage.stats.checked') },
  ];

  return (
    <PageShell>
      <header className="max-w-[46rem]">
        <h1 className="font-display text-title font-semibold text-ink">{t('pages.data')}</h1>
        <p className="mt-4 text-lede text-ink-muted">{t('dataPage.lede')}</p>
        <DataAsOf className="mt-5" />
      </header>

      <dl className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {figures.map((f) => (
          <div key={f.label} className="card rounded-[1.25rem] p-5">
            <dt className="text-sm text-ink-muted">{f.label}</dt>
            <dd className="figures mt-2 text-3xl font-semibold text-ink">
              {f.value === undefined ? '—' : formatNumber(f.value, lang)}
            </dd>
            {'note' in f && f.note && <dd className="mt-1 text-xs text-ink-muted">{f.note}</dd>}
          </div>
        ))}
      </dl>

      <div className="mt-10">
        <RegistrySearch />
      </div>

      <section aria-labelledby="datasets-title" className="mt-14">
        <h2 id="datasets-title" className="text-xl font-semibold text-ink">
          {t('dataPage.datasets.title')}
        </h2>
        <p className="mt-2 max-w-[46rem] text-ink-muted">{t('dataPage.datasets.text')}</p>
        {datasets.isError ? (
          <ErrorState error={datasets.error} onRetry={() => void datasets.refetch()} />
        ) : (
          <div className="card mt-6 overflow-x-auto rounded-[1.25rem]">
            <table className="w-full min-w-[36rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-sm text-ink-muted">
                  <th scope="col" className="px-5 py-3 font-medium">
                    {t('landing.data.columns.title')}
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    {t('landing.data.columns.name')}
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">
                    {t('landing.data.columns.rows')}
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    {t('landing.data.columns.updated')}
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">
                    {t('landing.data.columns.files')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {(datasets.data ?? []).map((d) => (
                  <tr key={d.name} className="border-b border-line last:border-0">
                    <th scope="row" className="px-5 py-4 font-semibold text-ink">
                      {t(`datasets.titles.${d.name}`, { defaultValue: d.title })}
                      {d.name === 'revocations' && sources && (
                        <span className="mt-0.5 block text-sm font-normal text-ink-muted">
                          {t('dataPage.datasets.revocationsNote', {
                            terminated: sources.revocations_terminated,
                            suspended: sources.revocations_suspended,
                          })}
                        </span>
                      )}
                    </th>
                    <td className="figures px-5 py-4 text-sm text-ink-muted">{d.name}</td>
                    <td className="figures px-5 py-4 text-right font-semibold text-ink">
                      {formatNumber(d.rows, lang)}
                    </td>
                    <td className="figures px-5 py-4 text-sm text-ink-muted">
                      {formatIsoDate(d.updated_at)}
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      {d.formats.map((f) => (
                        <a
                          key={f}
                          href={datasetDownloadUrl(d.name, f)}
                          className="figures ml-3 text-sm text-primary underline decoration-primary/30 underline-offset-4 first:ml-0 hover:decoration-primary"
                        >
                          {f}
                        </a>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="api" aria-labelledby="api-title" className="mt-14 scroll-mt-32">
        <h2 id="api-title" className="text-xl font-semibold text-ink">
          {t('dataPage.api.title')}
        </h2>
        <p className="mt-2 max-w-[46rem] text-ink-muted">{t('dataPage.api.text')}</p>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <ul className="card divide-y divide-line rounded-[1.25rem]">
            {ENDPOINTS.map((e) => (
              <li key={e.path} className="flex flex-col gap-1 px-5 py-4">
                <p className="figures text-sm">
                  <span className="mr-2 font-semibold text-primary">{e.method}</span>
                  <span className="text-ink">/api/v1{e.path}</span>
                </p>
                <p className="text-sm text-ink-muted">{t(`dataPage.api.endpoints.${e.key}`)}</p>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-4">
            <pre className="figures overflow-x-auto rounded-[1.25rem] bg-band p-5 text-[13px] leading-relaxed text-on-band">
              {`# ${t('dataPage.api.curlNote')}
curl -X POST ${API_ORIGIN}/api/v1/check \\
  -F "source=web" -F "lang=${sample.lang}" \\
  -F "text=${sample.text}"`}
            </pre>
            <div className="flex flex-wrap gap-4 text-sm">
              <a
                href={`${API_ORIGIN}/docs`}
                className="inline-flex items-center gap-1 font-medium text-primary hover:text-primary-hover"
              >
                {t('dataPage.api.docs')} <ArrowUpRight className="size-4" aria-hidden />
              </a>
              <a
                href={`${API_ORIGIN}/openapi.json`}
                className="figures inline-flex items-center gap-1 font-medium text-primary hover:text-primary-hover"
              >
                openapi.json <ArrowUpRight className="size-4" aria-hidden />
              </a>
            </div>
            <p className="text-sm text-ink-muted">{t('dataPage.api.free')}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="sources-title" className="mt-14">
        <h2 id="sources-title" className="text-xl font-semibold text-ink">
          {t('dataPage.sources.title')}
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {SOURCES.map((s) => (
            <li key={s.key}>
              <a
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="card flex items-center justify-between gap-3 rounded-[1rem] px-5 py-4 text-ink hover:border-primary"
              >
                {t(`dataPage.sources.${s.key}`)}
                <ArrowUpRight className="size-4 shrink-0 text-primary" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}
