import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BadgeCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useEvidence } from '@/api/hooks';
import type { Evidence } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ease, reveal, staggerChildren, viewportOnce } from '@/styles/motion';

interface Stage {
  title: string;
  text: string;
  source: string;
}

/** One line of example output per stage, built from the real hero case and the real datasets. */
function examples(ev: Evidence | undefined): string[][] {
  if (!ev) return [[], [], [], [], []];
  const hero = ev.hero;
  const x = hero?.extracted;
  const phone = hero?.notes.find((n) => n.key === 'phone');
  const law = ev.law_case;
  const lawText = law ? law.text.slice(law.highlight.start, law.highlight.end) : '';
  const lawFlag = law?.flags.find((f) => f.code === 'payment_outside_deposit');
  return [
    x
      ? [
          `agency_name: ${x.agency_name ? `"${x.agency_name}"` : 'null'}`,
          `phones: [${x.phones.map((p) => `"${p}"`).join(', ')}]`,
          `country: ${x.country_code ? `"${x.country_code}"` : 'null'}`,
          `asks_money: ${String(x.asks_money)}`,
        ]
      : [],
    x?.agency_name && hero?.agency?.status === 'not_found'
      ? [
          `match("${x.agency_name}")`,
          `→ matches: 0 / ${ev.sources.registry_agencies}`,
          `revocations: ${ev.sources.revocation_records}`,
        ]
      : [],
    lawText && lawFlag ? [`"${lawText}"`, `→ ${lawFlag.code} (${lawFlag.weight})`] : [],
    phone
      ? [`${hero?.extracted.phones[0] ?? ''}`, `→ seen_in_other_ads: ${phone.other_ads ?? 0}`]
      : [],
    [`TH → MM`, `country_warnings: ${ev.sources.country_warnings}`],
  ];
}

/**
 * How one check runs, in five steps, each against an open source, with what the step produced for
 * the real ad in the hero. Horizontal on wide screens, a vertical track on phones.
 */
export function PipelineStages({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());
  const ev = useEvidence().data;
  const stages = t('landing.pipeline.stages', {
    returnObjects: true,
    registry: ev?.sources.registry_agencies ?? '—',
    ads: ev?.totals.ads_checked ?? '—',
    warnings: ev?.sources.country_warnings ?? '—',
  }) as unknown as Stage[];
  const out = examples(ev);

  return (
    <div className="relative">
      {/* The track: horizontal above the columns on wide screens, vertical on the left on phones. */}
      <div
        aria-hidden
        className="absolute top-5 right-[10%] left-[10%] hidden h-px bg-line lg:block"
      >
        <motion.div
          className="h-full origin-left bg-primary/60"
          initial={reduce ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={viewportOnce}
          transition={{ duration: 1.6, ease: ease.inOutSoft, delay: 0.2 }}
        />
      </div>
      <div aria-hidden className="absolute top-5 bottom-5 left-5 w-px bg-line lg:hidden">
        <motion.div
          className="h-full origin-top bg-primary/60"
          initial={reduce ? false : { scaleY: 0 }}
          whileInView={{ scaleY: 1 }}
          viewport={viewportOnce}
          transition={{ duration: 1.6, ease: ease.inOutSoft, delay: 0.2 }}
        />
      </div>

      <motion.ol
        className="relative grid gap-8 lg:grid-cols-5 lg:gap-5"
        variants={staggerChildren(0.16, 0.1)}
        initial="hidden"
        whileInView="visible"
        viewport={viewportOnce}
      >
        {stages.map((stage, i) => (
          <motion.li
            key={stage.title}
            variants={reveal}
            className="relative flex gap-4 lg:flex-col"
          >
            <span className="figures relative z-[1] flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white ring-4 ring-page lg:mx-auto">
              {i + 1}
            </span>
            <div className="min-w-0 lg:text-left">
              <p className="text-base font-semibold text-ink lg:text-[1.0625rem]">{stage.title}</p>
              <p className="mt-1.5 text-[0.9375rem] leading-snug text-ink-muted">{stage.text}</p>
              <p className="figures mt-3 inline-block rounded-xs bg-primary-soft px-2 py-1 text-[0.6875rem] tracking-[0.06em] text-primary-hover uppercase">
                {stage.source}
              </p>
              {!compact && (out[i]?.length ?? 0) > 0 && (
                <pre className="figures mt-3 overflow-x-auto rounded-md bg-surface p-3 text-[0.75rem] leading-[1.6] break-words whitespace-pre-wrap text-ink ring-1 ring-line ring-inset">
                  {out[i]?.join('\n')}
                </pre>
              )}
            </div>
          </motion.li>
        ))}
      </motion.ol>

      <motion.div
        className="mt-10 flex flex-col gap-4 rounded-card bg-ink p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6"
        initial={reduce ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={viewportOnce}
        transition={{ delay: 0.4 }}
      >
        <p className="flex items-start gap-3 text-base sm:items-center sm:text-lg">
          <BadgeCheck aria-hidden className="mt-0.5 shrink-0 text-turquoise sm:mt-0" size={22} />
          <span>
            <span className="font-semibold">{t('landing.pipeline.verdictTitle')}</span>{' '}
            <span className="text-on-band-muted">{t('landing.pipeline.verdictText')}</span>
          </span>
        </p>
        {!compact && (
          <Button to="/method" variant="inverse" size="md" iconEnd={ArrowRight}>
            {t('landing.pipeline.method')}
          </Button>
        )}
      </motion.div>
    </div>
  );
}

export default function Pipeline() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="pipeline-title" className="relative py-(--space-section)">
      <Container>
        <SectionHeading
          id="pipeline-title"
          split
          title={t('landing.pipeline.title')}
          lede={t('landing.pipeline.lede')}
        />
        <div className="mt-12">
          <PipelineStages />
        </div>
      </Container>
    </section>
  );
}
