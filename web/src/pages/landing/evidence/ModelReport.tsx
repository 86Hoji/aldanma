import { motion, useReducedMotion } from 'framer-motion';
import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Evidence, EvidenceCoverage, EvidenceLimitation } from '@/api/types';
import { riskLevelMeta } from '@/components/risk';
import { ease, viewportOnce } from '@/styles/motion';
import { pct } from './levels';

function Bar({ share, tone, delay = 0 }: { share: number; tone: 'ink' | 'faint'; delay?: number }) {
  const reduce = Boolean(useReducedMotion());
  return (
    <span aria-hidden className="block h-1.5 overflow-hidden rounded-pill bg-line">
      <motion.span
        className={
          tone === 'ink'
            ? 'block h-full origin-left bg-ink'
            : 'block h-full origin-left bg-ink-faint'
        }
        style={{ width: `${Math.round(share * 100)}%` }}
        initial={reduce ? false : { scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={viewportOnce}
        transition={{ duration: 0.8, delay, ease: ease.outExpo }}
      />
    </span>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-card bg-surface p-5 ring-1 ring-line ring-inset">
      <h4 className="text-sm font-semibold text-ink">{title}</h4>
      <div className="mt-3 flex-1">{children}</div>
    </div>
  );
}

function Coverage({ llm, regex }: { llm: EvidenceCoverage[]; regex: EvidenceCoverage[] | null }) {
  const { t } = useTranslation();
  return (
    <>
      <ul className="space-y-3">
        {llm.map((c, i) => {
          const r = regex?.find((x) => x.field === c.field);
          return (
            <li key={c.field}>
              <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
                <span className="text-ink">{t(`landing.evidence.model.fields.${c.field}`)}</span>
                <span className="figures text-ink-muted">
                  <span className="font-semibold text-ink">{c.ads}</span>
                  {r && <span> / {r.ads}</span>}
                </span>
              </div>
              <div className="mt-1 space-y-1">
                <Bar share={c.share} tone="ink" delay={i * 0.06} />
                {r && <Bar share={r.share} tone="faint" delay={0.1 + i * 0.06} />}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-1.5 w-4 rounded-pill bg-ink" />
          {regex
            ? t('landing.evidence.model.coverage.llm')
            : t('landing.evidence.model.coverage.regexOnly')}
        </span>
        {regex && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-1.5 w-4 rounded-pill bg-ink-faint" />
            {t('landing.evidence.model.coverage.regex')}
          </span>
        )}
      </p>
      <p className="mt-2 text-xs text-ink-muted">
        {t('landing.evidence.model.coverage.priceNote')}
      </p>
    </>
  );
}

function limitationText(t: TFunction, l: EvidenceLimitation) {
  return t(`landing.evidence.model.limits.items.${l.key}`, {
    count: l.ads ?? l.channels ?? 0,
    of: l.of ?? 0,
  });
}

/**
 * How the model did, said plainly: which fields it read, how that compares with the labels and with
 * the regex fallback, which false positives the real ads exposed, and what it still cannot do.
 */
export function ModelReport({ ev }: { ev: Evidence }) {
  const { t } = useTranslation();
  const m = ev.model;
  const total = ev.totals.ads_checked;

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h3 className="text-xl font-semibold text-ink sm:text-2xl">
          {t('landing.evidence.model.title')}
        </h3>
        <p className="figures text-xs text-ink-muted">
          {ev.extraction.model
            ? t('landing.evidence.model.run', {
                model: ev.extraction.model,
                llm: ev.extraction.llm_ads,
                total,
              })
            : t('landing.evidence.model.runRegex', { total })}
        </p>
      </div>
      <p className="mt-2 max-w-3xl text-[0.9375rem] text-ink-muted">
        {t('landing.evidence.model.lede')}
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Panel title={t('landing.evidence.model.coverage.title', { total })}>
          <Coverage llm={m.coverage} regex={m.regex_coverage} />
        </Panel>

        <Panel title={t('landing.evidence.model.recall.title')}>
          <dl className="space-y-4">
            {(['agency', 'phone'] as const).map((key) => {
              const r = key === 'agency' ? m.agency_recall : m.phone_recall;
              return (
                <div key={key}>
                  <dt className="text-[0.8125rem] text-ink">
                    {t(`landing.evidence.model.recall.${key}`)}
                  </dt>
                  <dd className="figures mt-1 flex items-baseline gap-2">
                    <span className="text-2xl font-semibold text-ink">
                      {pct(r.matched, r.labelled)}%
                    </span>
                    <span className="text-xs text-ink-muted">
                      {r.matched} / {r.labelled}
                    </span>
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="mt-3 text-xs text-ink-muted">{t('landing.evidence.model.recall.note')}</p>
        </Panel>

        <Panel title={t('landing.evidence.model.agreement.title')}>
          {m.agreement ? (
            <>
              <p className="figures flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-ink">
                  {pct(m.agreement.same_level, m.agreement.ads)}%
                </span>
                <span className="text-xs text-ink-muted">
                  {m.agreement.same_level} / {m.agreement.ads}
                </span>
              </p>
              <p className="mt-2 text-[0.8125rem] text-ink-muted">
                {t('landing.evidence.model.agreement.text')}
              </p>
              <p className="mt-3 text-xs font-medium text-ink">
                {t('landing.evidence.model.agreement.pairs')}
              </p>
              <ul className="figures mt-1 space-y-1 text-xs text-ink-muted">
                {m.agreement.pairs
                  .filter((p) => p.llm !== p.regex)
                  .slice(0, 3)
                  .map((p) => (
                    <li key={`${p.llm}-${p.regex}`} className="flex justify-between gap-2">
                      <span className="truncate">
                        LLM {t(riskLevelMeta(p.llm).labelKey).toLowerCase()} · regex{' '}
                        {t(riskLevelMeta(p.regex).labelKey).toLowerCase()}
                      </span>
                      <span className="font-semibold text-ink">{p.ads}</span>
                    </li>
                  ))}
              </ul>
            </>
          ) : (
            <p className="text-[0.8125rem] text-ink-muted">
              {t('landing.evidence.model.agreement.none')}
            </p>
          )}
        </Panel>

        <Panel title={t('landing.evidence.model.limits.title')}>
          <ul className="space-y-2 text-[0.8125rem] leading-snug text-ink-muted">
            {m.limitations.map((l) => (
              <li key={l.key} className="flex gap-2">
                <span
                  aria-hidden
                  className="mt-[0.45em] size-1 shrink-0 rounded-full bg-ink-muted"
                />
                {limitationText(t, l)}
              </li>
            ))}
          </ul>
          {m.fp_fixes && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="text-xs font-medium text-ink">
                {t('landing.evidence.model.fp.title', { count: m.fp_fixes.fixes.length })}
              </p>
              <ul className="mt-1 space-y-1 text-xs text-ink-muted">
                {m.fp_fixes.fixes.map((f) => (
                  <li key={f}>— {t(`landing.evidence.model.fp.items.${f}`)}</li>
                ))}
              </ul>
              <p className="figures mt-1 text-[0.6875rem] text-ink-muted">
                commit {m.fp_fixes.commit}
              </p>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
