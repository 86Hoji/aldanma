import { useTranslation } from 'react-i18next';
import { useEvidence } from '@/api/hooks';
import { DataAsOf } from '@/components/DataAsOf';
import { ErrorState } from '@/components/ErrorState';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { formatIsoDate } from '@/lib/format';
import { ModelReport } from './evidence/ModelReport';
import { ChannelTable, FlagList, VerdictBar } from './evidence/Overview';
import { SampleWall } from './evidence/SampleWall';
import { SharedCluster } from './evidence/SharedCluster';

/**
 * "We checked real ads": the heart of the page. Every number here comes from
 * contracts/fixtures/evidence.json (GET /evidence), built by scripts/build_evidence.py from the
 * collected ads and the engine itself — nothing is typed in.
 */
export default function Evidence() {
  const { t } = useTranslation();
  const evidence = useEvidence();
  const ev = evidence.data;

  return (
    <section
      aria-labelledby="evidence-title"
      className="border-y border-line bg-surface py-(--space-section)"
    >
      <Container>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            id="evidence-title"
            title={t('landing.evidence.title', { count: ev?.totals.ads_checked ?? 0 })}
            lede={
              ev
                ? t('landing.evidence.lede', {
                    channels: ev.totals.channels,
                    from: formatIsoDate(ev.totals.date_from),
                    to: formatIsoDate(ev.totals.date_to),
                  })
                : undefined
            }
          />
          {ev && (
            <div className="flex shrink-0 flex-col gap-2 lg:items-end">
              <p className="figures inline-flex items-center gap-2 rounded-pill bg-primary-soft px-3 py-1.5 text-xs text-primary-hover">
                <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                {ev.extraction.path === 'llm'
                  ? t('landing.evidence.path.llm', { model: ev.extraction.model })
                  : t('landing.evidence.path.regex')}
              </p>
              <DataAsOf value={ev.data_as_of} />
            </div>
          )}
        </div>

        {evidence.isError ? (
          <ErrorState
            error={evidence.error}
            onRetry={() => void evidence.refetch()}
            className="mt-10"
          />
        ) : !ev ? (
          <div aria-hidden className="mt-10 h-[40rem] animate-pulse rounded-panel bg-well" />
        ) : (
          <>
            <div className="mt-12 grid grid-cols-1 gap-x-12 gap-y-12 lg:grid-cols-12">
              <div className="flex min-w-0 flex-col gap-10 lg:col-span-5">
                <VerdictBar ev={ev} />
                <FlagList ev={ev} />
                <ChannelTable ev={ev} />
              </div>
              <div className="flex min-w-0 lg:col-span-7">
                <SampleWall samples={ev.samples} />
              </div>
            </div>

            <div className="mt-14">
              <SharedCluster ev={ev} />
            </div>

            <div className="mt-14">
              <ModelReport ev={ev} />
            </div>

            <p className="figures mt-10 border-t border-line pt-5 text-xs leading-relaxed text-ink-muted">
              {t('landing.evidence.source', { date: formatIsoDate(ev.generated_at) })}
            </p>
          </>
        )}
      </Container>
    </section>
  );
}
