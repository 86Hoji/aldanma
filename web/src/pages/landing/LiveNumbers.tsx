import { useInView } from 'framer-motion';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useEvidence, useStats } from '@/api/hooks';
import { DataAsOf } from '@/components/DataAsOf';
import { ErrorState } from '@/components/ErrorState';
import { cn } from '@/components/cn';
import { Container } from '@/components/ui/Container';
import { Stat } from '@/components/ui/Stat';

/** Beyond this many ads, one cell per ad gets too small; a plain bar is used instead. */
const MAX_CELLS = 160;

/**
 * One thin cell per checked ad; the ones from a middleman not in the registry (or with no name)
 * light up white, one after another, so the share reads as a count of real ads.
 */
function AdLedger({ total, unlicensed }: { total: number; unlicensed: number }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const on = useInView(ref, { once: true, amount: 0.9 });
  const share = total > 0 ? Math.round((unlicensed / total) * 100) : 0;

  return (
    <div
      ref={ref}
      className="mt-10 grid grid-cols-1 items-center gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto]"
    >
      {total <= MAX_CELLS ? (
        <div
          aria-hidden
          className="grid gap-px sm:gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-3 rounded-[2px] transition-colors duration-500',
                on && i < unlicensed ? 'bg-on-band' : 'bg-band-line',
              )}
              style={{ transitionDelay: on ? `${0.2 + i * 0.02}s` : '0s' }}
            />
          ))}
        </div>
      ) : (
        <div aria-hidden className="h-3 overflow-hidden rounded-pill bg-band-line">
          <div
            className="h-full origin-left rounded-pill bg-on-band transition-transform duration-1000 ease-out-expo"
            style={{ transform: `scaleX(${on ? share / 100 : 0})` }}
          />
        </div>
      )}
      <p className="text-[0.9375rem] text-on-band-muted">
        {t('landing.numbers.share', { share, count: unlicensed, total })}
      </p>
    </div>
  );
}

/**
 * A compact dark band of live counts. Ad counts come from GET /evidence (the collected ads run
 * through the engine, scripts/build_evidence.py) where it has them; the registry size from GET /stats.
 */
export default function LiveNumbers() {
  const { t } = useTranslation();
  const stats = useStats();
  const ev = useEvidence().data;
  const s = stats.data;
  const adsChecked = ev?.totals.ads_checked ?? s?.ads_checked;
  const adsUnlicensed = ev?.totals.ads_unlicensed ?? s?.ads_unlicensed;
  const adsSerious = ev?.verdicts.red ?? s?.ads_serious_risk;

  return (
    <section aria-labelledby="numbers-title" className="band relative">
      <Container className="py-12 sm:py-14">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 id="numbers-title" className="text-lg font-semibold text-on-band sm:text-xl">
            {t('landing.numbers.title')}
          </h2>
          <DataAsOf value={ev?.data_as_of ?? s?.data_as_of} onBand />
        </div>

        {stats.isError ? (
          <ErrorState
            error={stats.error}
            onRetry={() => void stats.refetch()}
            className="card mt-8"
          />
        ) : (
          <>
            <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
              <Stat value={adsChecked} label={t('landing.numbers.adsChecked')} tone="onBand" />
              <Stat
                value={adsUnlicensed}
                label={t('landing.numbers.adsUnlicensed')}
                tone="onBand"
              />
              <Stat value={adsSerious} label={t('landing.numbers.adsSeriousRisk')} tone="onBand" />
              <Stat
                value={s?.agencies_in_registry}
                label={t('landing.numbers.agencies')}
                tone="onBand"
              />
            </div>
            {adsChecked !== undefined && adsUnlicensed !== undefined && (
              <AdLedger total={adsChecked} unlicensed={adsUnlicensed} />
            )}
          </>
        )}

        <p className="mt-6 text-sm text-on-band-muted">{t('landing.numbers.source')}</p>
      </Container>
    </section>
  );
}
