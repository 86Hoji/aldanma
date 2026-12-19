import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { datasetDownloadUrl } from '@/api/client';
import { useDatasets } from '@/api/hooks';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { formatIsoDate, formatNumber } from '@/lib/format';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';

/** The datasets as what they are: rows of a table, with their real names, counts and files. */
export default function OpenData() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage === 'ru' ? 'ru' : 'uz';
  const datasets = useDatasets();

  return (
    <section aria-labelledby="data-title" className="relative py-(--space-section)">
      <Container>
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            id="data-title"
            title={t('landing.data.title')}
            lede={t('landing.data.text')}
          />
          <div className="shrink-0">
            <Button to="/data" variant="ghost" iconEnd={ArrowRight}>
              {t('landing.data.cta')}
            </Button>
          </div>
        </div>

        <p className="figures mt-10 inline-flex max-w-full items-center gap-2 rounded-xl bg-night-950/60 px-4 py-3 text-sm text-ink-muted ring-1 ring-white/10 ring-inset">
          <span className="font-semibold text-turquoise-bright">GET</span>
          <span className="truncate">/api/v1/datasets/agencies?format=csv</span>
        </p>

        <div className="mt-8">
          {datasets.isError ? (
            <ErrorState error={datasets.error} onRetry={() => void datasets.refetch()} />
          ) : (
            <div className="-mx-(--space-gutter) overflow-x-auto overflow-y-hidden px-(--space-gutter)">
              <table className="w-full border-collapse text-left sm:min-w-[40rem]">
                <caption className="sr-only">{t('landing.data.caption')}</caption>
                <thead>
                  <tr className="border-b border-white/15 text-sm text-ink-muted">
                    <th scope="col" className="py-3 pr-4 font-medium">
                      {t('landing.data.columns.title')}
                    </th>
                    <th scope="col" className="hidden py-3 pr-4 font-medium sm:table-cell">
                      {t('landing.data.columns.name')}
                    </th>
                    <th scope="col" className="py-3 pr-4 text-right font-medium">
                      {t('landing.data.columns.rows')}
                    </th>
                    <th scope="col" className="hidden py-3 pr-4 font-medium sm:table-cell">
                      {t('landing.data.columns.updated')}
                    </th>
                    <th scope="col" className="py-3 text-right font-medium">
                      {t('landing.data.columns.files')}
                    </th>
                  </tr>
                </thead>
                <motion.tbody
                  variants={staggerChildren(0.06)}
                  initial="hidden"
                  whileInView="visible"
                  viewport={viewportOnce}
                >
                  {datasets.isPending
                    ? Array.from({ length: 4 }, (_, i) => (
                        <tr key={i} aria-hidden className="border-b border-white/8">
                          <td colSpan={5} className="py-4">
                            <span className="block h-5 w-2/3 animate-pulse rounded bg-white/6" />
                          </td>
                        </tr>
                      ))
                    : datasets.data.map((d) => (
                        <motion.tr
                          key={d.name}
                          variants={reveal}
                          className="border-b border-white/8 transition-colors hover:bg-white/[0.03]"
                        >
                          <th
                            scope="row"
                            className="py-4 pr-4 text-[0.9375rem] font-semibold text-ink sm:text-base"
                          >
                            {d.title}
                          </th>
                          <td className="figures hidden py-4 pr-4 text-sm text-turquoise-bright sm:table-cell">
                            {d.name}
                          </td>
                          <td className="figures py-4 pr-4 text-right text-base text-gold">
                            {formatNumber(d.rows, lang)}
                          </td>
                          <td className="figures hidden py-4 pr-4 text-sm text-ink-muted sm:table-cell">
                            {formatIsoDate(d.updated_at)}
                          </td>
                          <td className="py-4 text-right whitespace-nowrap">
                            {d.formats.map((f) => (
                              <a
                                key={f}
                                href={datasetDownloadUrl(d.name, f)}
                                className="figures ml-3 text-sm text-ink underline decoration-white/25 underline-offset-4 first:ml-0 hover:decoration-turquoise-bright"
                                aria-label={`${d.title} — ${f.toUpperCase()}`}
                              >
                                {f}
                              </a>
                            ))}
                          </td>
                        </motion.tr>
                      ))}
                </motion.tbody>
              </table>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
