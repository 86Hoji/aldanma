import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDatasets, useEvidence } from '@/api/hooks';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { Stat } from '@/components/ui/Stat';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';

/** Open data, compactly: four real counts, the endpoint, and the way to /data (the full table lives there). */
export default function OpenData() {
  const { t } = useTranslation();
  const datasets = useDatasets().data;
  const ev = useEvidence().data;
  const src = ev?.sources;
  const rows = (name: string) => datasets?.find((d) => d.name === name)?.rows;

  return (
    <section aria-labelledby="data-title" className="relative py-[calc(var(--space-section)*0.75)]">
      <Container>
        <motion.div
          className="grid grid-cols-1 items-center gap-x-12 gap-y-10 rounded-panel bg-surface p-6 ring-1 ring-line ring-inset sm:p-10 lg:grid-cols-12"
          variants={staggerChildren(0.08)}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
        >
          <motion.div variants={reveal} className="min-w-0 lg:col-span-5">
            <h2 id="data-title" className="text-title text-ink">
              {t('landing.data.title')}
            </h2>
            <p className="mt-4 text-lede text-ink-muted">{t('landing.data.text')}</p>
            <p className="figures mt-6 inline-flex max-w-full items-center gap-2 rounded-xl bg-well px-4 py-3 text-sm text-ink-muted ring-1 ring-line ring-inset">
              <span className="font-semibold text-primary">GET</span>
              <span className="truncate">/api/v1/datasets/agencies?format=csv</span>
            </p>
            <div className="mt-6">
              <Button to="/data" variant="primary" iconEnd={ArrowRight}>
                {t('landing.data.cta')}
              </Button>
            </div>
          </motion.div>

          <motion.div
            variants={reveal}
            className="grid min-w-0 grid-cols-2 gap-x-6 gap-y-8 lg:col-span-7"
          >
            <Stat
              value={rows('agencies') ?? src?.registry_agencies}
              label={t('landing.data.stats.agencies')}
              size="md"
            />
            <Stat
              value={src?.revocation_records ?? rows('revocations')}
              label={
                src
                  ? t('landing.data.stats.revocations', {
                      terminated: src.revocations_terminated,
                      suspended: src.revocations_suspended,
                    })
                  : t('landing.data.stats.revocationsShort')
              }
              size="md"
            />
            <Stat value={datasets?.length} label={t('landing.data.stats.datasets')} size="md" />
            <Stat value={ev?.totals.ads_checked} label={t('landing.data.stats.ads')} size="md" />
          </motion.div>
        </motion.div>
      </Container>
    </section>
  );
}
