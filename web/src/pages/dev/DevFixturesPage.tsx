/**
 * Dev-only: exercises every hook end to end and dumps the raw responses.
 * Registered in App.tsx only when import.meta.env.DEV is true.
 */
import type { UseQueryResult } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { USE_MOCKS, API_URL } from '@/api/config';
import {
  useAgencySearch,
  useCheck,
  useCheckById,
  useCountry,
  useDatasets,
  useGraph,
  useMeta,
  useStats,
} from '@/api/hooks';
import type { RiskLevel } from '@/api/types';
import { DataAsOf } from '@/components/DataAsOf';
import { DemoBadge } from '@/components/DemoBadge';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { LoadingState } from '@/components/LoadingState';
import { RISK_LEVEL } from '@/components/risk';

const SAMPLE_TEXTS = {
  thailand:
    'Tailandda ish! Oylik $2000, bilet bepul. Oldindan $1500 kartaga: 8600 **** **** 4417. Tel +998901234567',
  wat: 'Work and Travel USA 2027! J-1 viza 100% kafolat. Homiy: Global Exchange Partners Inc. Narxi $1500',
  green:
    "Euro Job Service MChJ Polshaga omborxona ishchilarini qabul qiladi. Litsenziya L-0412. To'lov yo'q.",
} as const;

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card p-4">
      <h2 className="mb-2 font-mono text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Json({ value }: { value: unknown }) {
  return (
    <pre className="max-h-80 overflow-auto rounded-card bg-page p-3 text-xs">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function QueryDump({ title, query }: { title: string; query: UseQueryResult<unknown> }) {
  return (
    <Block title={title}>
      {query.isPending && query.fetchStatus === 'idle' ? (
        <EmptyState title="disabled (no input)" />
      ) : query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Json value={query.data} />
      )}
    </Block>
  );
}

export default function DevFixturesPage() {
  const [checkId, setCheckId] = useState('chk_8f2a1c');
  const [graphId, setGraphId] = useState('demo');
  const [q, setQ] = useState('euro');
  const [country, setCountry] = useState('PL');

  const check = useCheck();
  const checkById = useCheckById(checkId);
  const graph = useGraph(graphId);
  const agencies = useAgencySearch(q);
  const countryQuery = useCountry(country);
  const stats = useStats();
  const datasets = useDatasets();
  const meta = useMeta();

  const input = 'rounded-card border border-line-strong bg-surface px-2 py-1 text-sm';

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 p-4">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">/dev/fixtures</h1>
        <span className="font-mono text-xs">
          mocks: {String(USE_MOCKS)} · api: {API_URL}
        </span>
        <LanguageSwitch className="ml-auto" />
      </header>

      <Block title="shared components">
        <div className="flex flex-wrap items-center gap-3">
          {(Object.keys(RISK_LEVEL) as RiskLevel[]).map((level) => (
            <span
              key={level}
              className={`rounded-pill px-3 py-0.5 text-xs font-semibold ${RISK_LEVEL[level].tint} ${RISK_LEVEL[level].text}`}
            >
              {level} · {RISK_LEVEL[level].icon}
            </span>
          ))}
          <DemoBadge isDemo />
          <DataAsOf />
        </div>
        <LoadingState variant="checking" />
      </Block>

      <Block title="useCheck() — POST /check">
        <div className="mb-2 flex flex-wrap gap-2">
          {Object.entries(SAMPLE_TEXTS).map(([name, text]) => (
            <button
              key={name}
              type="button"
              className="rounded-pill border border-line-strong bg-surface px-3 py-1 text-sm"
              onClick={() => check.mutate({ text, source: 'web' })}
            >
              {name}
            </button>
          ))}
          <button
            type="button"
            className="rounded-pill border border-line-strong bg-surface px-3 py-1 text-sm"
            onClick={() => check.mutate({ text: '  ', source: 'web' })}
          >
            empty → error
          </button>
        </div>
        {check.isPending ? (
          <LoadingState variant="checking" />
        ) : check.isError ? (
          <ErrorState error={check.error} />
        ) : check.data ? (
          <>
            <p className={`mb-2 text-sm font-semibold ${RISK_LEVEL[check.data.risk.level].text}`}>
              {check.data.id} · {check.data.risk.level} · {check.data.risk.title}
            </p>
            <Json value={check.data} />
          </>
        ) : (
          <EmptyState title="press a sample" />
        )}
      </Block>

      <label className="flex items-center gap-2 text-sm">
        checks/{'{id}'}
        <input className={input} value={checkId} onChange={(e) => setCheckId(e.target.value)} />
      </label>
      <QueryDump title="useCheckById()" query={checkById} />

      <label className="flex items-center gap-2 text-sm">
        graph/{'{agency_id}'}
        <input className={input} value={graphId} onChange={(e) => setGraphId(e.target.value)} />
      </label>
      <Block title="useGraph()">
        <DemoBadge isDemo={graph.data?.is_demo} className="mb-2" />
        <QueryDump title="" query={graph} />
      </Block>

      <label className="flex items-center gap-2 text-sm">
        agencies?q=
        <input className={input} value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <QueryDump title="useAgencySearch()" query={agencies} />

      <label className="flex items-center gap-2 text-sm">
        countries/
        <input className={input} value={country} onChange={(e) => setCountry(e.target.value)} />
      </label>
      <QueryDump title="useCountry()" query={countryQuery} />

      <QueryDump title="useStats()" query={stats} />
      <QueryDump title="useDatasets()" query={datasets} />
      <QueryDump title="useMeta()" query={meta} />
    </div>
  );
}
