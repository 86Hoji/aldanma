import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useStats } from '@/api/hooks';
import { DataAsOf } from '@/components/DataAsOf';
import { ErrorState } from '@/components/ErrorState';
import { cn } from '@/components/cn';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Stat } from '@/components/ui/Stat';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';

/** Beyond this many ads, one cell per ad gets too small; a plain bar is used instead. */
const MAX_CELLS = 160;

/**
 * One cell per checked ad; the ones that asked for money light up gold, one after another,
 * so the share is seen as a count of real ads, not an abstract percentage.
 */
function AdLedger({ total, asking }: { total: number; asking: number }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const on = useInView(ref, { once: true, amount: 0.8 });
  const share = total > 0 ? Math.round((asking / total) * 100) : 0;

  return (
    <div ref={ref} className="mt-10">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm text-ink-muted">{t('landing.numbers.share')}</span>
        <span className="figures text-lg text-gold">{share}%</span>
      </div>
      {total <= MAX_CELLS ? (
        <div
          aria-hidden
          className="mt-4 grid gap-1"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(0.5rem, 1fr))' }}
        >
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-5 rounded-[3px] transition-[background-color,box-shadow] duration-500',
                on && i < asking
                  ? 'bg-gold shadow-[0_0_10px_-2px] shadow-gold/60'
                  : 'bg-white/[0.07]',
              )}
              style={{ transitionDelay: on ? `${0.25 + i * 0.022}s` : '0s' }}
            />
          ))}
        </div>
      ) : (
        <div aria-hidden className="mt-4 h-2 overflow-hidden rounded-pill bg-white/[0.07]">
          <div
            className="h-full origin-left rounded-pill bg-gold transition-transform duration-1000 ease-out-expo"
            style={{ transform: `scaleX(${on ? share / 100 : 0})` }}
          />
        </div>
      )}
    </div>
  );
}

export default function LiveNumbers() {
  const { t } = useTranslation();
  const stats = useStats();
  const s = stats.data;

  return (
    <section aria-labelledby="numbers-title" className="relative py-(--space-section)">
      <Container>
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            id="numbers-title"
            index={t('landing.numbers.index')}
            eyebrow={t('landing.numbers.eyebrow')}
            title={t('landing.numbers.title')}
            lede={t('landing.numbers.lede')}
          />
          <DataAsOf value={s?.data_as_of} className="shrink-0 lg:mb-2" />
        </div>

        {stats.isError ? (
          <ErrorState
            error={stats.error}
            onRetry={() => void stats.refetch()}
            className="glass-panel mt-14"
          />
        ) : (
          <motion.div
            className="mt-14 grid gap-4 lg:grid-cols-12"
            variants={staggerChildren(0.12)}
            initial="hidden"
            whileInView="visible"
            viewport={viewportOnce}
          >
            <motion.div variants={reveal} className="glass-panel p-7 sm:p-10 lg:col-span-7">
              <p className="eyebrow text-ink-muted">{t('landing.numbers.ads')}</p>
              <div className="mt-8 grid grid-cols-2 gap-6">
                <Stat value={s?.ads_checked} label={t('landing.numbers.adsChecked')} />
                <Stat
                  value={s?.ads_asking_money}
                  label={t('landing.numbers.adsAskingMoney')}
                  tone="gold"
                />
              </div>
              {s && <AdLedger total={s.ads_checked} asking={s.ads_asking_money} />}
            </motion.div>

            <motion.div
              variants={reveal}
              className="glass-panel flex flex-col p-7 sm:p-10 lg:col-span-5"
            >
              <p className="eyebrow text-ink-muted">{t('landing.numbers.registry')}</p>
              <div className="mt-8 grid grid-cols-2 gap-6">
                <Stat
                  value={s?.agencies_in_registry}
                  label={t('landing.numbers.agencies')}
                  tone="turquoise"
                />
                <Stat value={s?.revoked_licenses} label={t('landing.numbers.revoked')} />
              </div>
              <p className="mt-10 border-t border-white/8 pt-6 text-sm leading-relaxed text-ink-muted lg:mt-auto">
                {t('landing.numbers.registryNote')}
              </p>
            </motion.div>
          </motion.div>
        )}

        <p className="mt-6 font-mono text-xs text-ink-muted">{t('landing.numbers.source')}</p>
      </Container>
    </section>
  );
}
