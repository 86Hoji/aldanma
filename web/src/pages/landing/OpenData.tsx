import { motion } from 'framer-motion';
import { ArrowRight, FileSpreadsheet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDatasets } from '@/api/hooks';
import { ErrorState } from '@/components/ErrorState';
import { cn } from '@/components/cn';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { formatIsoDate, formatNumber } from '@/lib/format';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';

const PREVIEW = 3;
/** Index cards in a file box: each one sits a step further right. */
const INDENT = ['', 'sm:ml-8', 'sm:ml-16'];

export default function OpenData() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage === 'ru' ? 'ru' : 'uz';
  const datasets = useDatasets();
  const items = datasets.data?.slice(0, PREVIEW) ?? [];
  const rest = (datasets.data?.length ?? 0) - items.length;

  return (
    <section aria-labelledby="data-title" className="relative py-(--space-section)">
      <Container className="grid items-center gap-14 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-5">
          <SectionHeading
            id="data-title"
            index={t('landing.data.index')}
            eyebrow={t('landing.data.eyebrow')}
            title={t('landing.data.title')}
            lede={t('landing.data.text')}
          />
          <p className="glass-chip figures mt-8 inline-flex max-w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs text-ink-muted">
            <span className="font-semibold text-turquoise-bright">GET</span>
            <span className="truncate">/api/v1/datasets/agencies?format=csv</span>
          </p>
          <div className="mt-8">
            <Button to="/data" variant="ghost" iconEnd={ArrowRight}>
              {t('landing.data.cta')}
            </Button>
          </div>
        </div>

        <div className="lg:col-span-7">
          {datasets.isError ? (
            <ErrorState
              error={datasets.error}
              onRetry={() => void datasets.refetch()}
              className="glass-panel"
            />
          ) : datasets.isPending ? (
            <ul aria-hidden className="space-y-3">
              {INDENT.map((indent) => (
                <li
                  key={indent}
                  className={cn('glass-card h-24 animate-pulse rounded-2xl', indent)}
                />
              ))}
            </ul>
          ) : (
            <motion.ul
              className="space-y-3"
              variants={staggerChildren(0.1)}
              initial="hidden"
              whileInView="visible"
              viewport={viewportOnce}
            >
              {items.map((d, i) => (
                <motion.li
                  key={d.name}
                  variants={reveal}
                  className={cn(
                    'glass-card flex items-center gap-4 rounded-2xl p-4 sm:gap-5 sm:p-5',
                    INDENT[i],
                  )}
                >
                  <span className="hidden size-11 shrink-0 place-items-center rounded-xl bg-turquoise/10 text-turquoise ring-1 ring-turquoise/25 ring-inset sm:grid">
                    <FileSpreadsheet aria-hidden size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="figures truncate text-xs text-turquoise-bright">{d.name}</p>
                    <p className="mt-1 truncate text-[0.9375rem] font-semibold text-ink">
                      {d.title}
                    </p>
                    <p className="figures mt-1 text-xs text-ink-muted">
                      {t('landing.data.updated')} {formatIsoDate(d.updated_at)}
                    </p>
                  </div>
                  <div className="hidden gap-1 md:flex">
                    {d.formats.map((f) => (
                      <Badge key={f} mono>
                        {f}
                      </Badge>
                    ))}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="figures text-2xl leading-none text-gold">
                      {formatNumber(d.rows, lang)}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">{t('landing.data.rows')}</p>
                  </div>
                </motion.li>
              ))}
              {rest > 0 && (
                <motion.li
                  variants={reveal}
                  className="pt-2 font-mono text-xs text-ink-muted sm:ml-16"
                >
                  + {t('landing.data.more', { count: rest })}
                </motion.li>
              )}
            </motion.ul>
          )}
        </div>
      </Container>
    </section>
  );
}
