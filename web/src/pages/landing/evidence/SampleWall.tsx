import { motion } from 'framer-motion';
import { ArrowUpRight, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { EvidenceSample } from '@/api/types';
import { cn } from '@/components/cn';
import { flagWeightMeta } from '@/components/risk';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { formatIsoDate } from '@/lib/format';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';
import { flagLabelKey } from './levels';

function SampleCard({ sample }: { sample: EvidenceSample }) {
  const { t } = useTranslation();
  return (
    <motion.article
      variants={reveal}
      className="card flex w-[min(20rem,82vw)] shrink-0 snap-start flex-col p-4 sm:w-auto sm:p-5"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="figures truncate text-[0.8125rem] font-semibold text-ink">
            {sample.channel}
          </p>
          <p className="figures text-xs text-ink-muted">{formatIsoDate(sample.date)}</p>
        </div>
        <RiskBadge level={sample.verdict} size="sm" />
      </header>

      <p className="mt-3 line-clamp-6 text-[0.875rem] leading-relaxed text-ink">{sample.excerpt}</p>

      {sample.flags.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {sample.flags.map((f) => {
            const meta = flagWeightMeta(f.weight);
            return (
              <li
                key={`${f.code}-${f.weight}`}
                className={cn(
                  'rounded-pill px-2 py-0.5 text-[0.6875rem] leading-snug',
                  meta.tint,
                  meta.text,
                )}
              >
                {t(flagLabelKey(f.code, f.weight), { defaultValue: f.code })}
              </li>
            );
          })}
        </ul>
      )}

      <div aria-hidden className="min-h-4 flex-1" />
      <footer className="flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink-muted">
        <span className="min-w-0 truncate">
          {sample.agency
            ? t(`landing.evidence.samples.agency.${sample.agency.status}`, {
                name: sample.agency.name,
              })
            : t('landing.evidence.samples.noAgency')}
        </span>
        {sample.source_url ? (
          <a
            href={sample.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 font-medium text-primary hover:text-primary-hover"
          >
            {t('landing.evidence.samples.open')}
            <ArrowUpRight aria-hidden size={13} />
          </a>
        ) : (
          <span
            className="inline-flex shrink-0 items-center gap-1"
            title={t('landing.evidence.samples.noLinkWhy')}
          >
            <EyeOff aria-hidden size={13} />
            {t('landing.evidence.samples.noLink')}
          </span>
        )}
      </footer>
    </motion.article>
  );
}

/**
 * The ads behind the numbers: masked excerpts with their verdicts. A snap carousel on phones,
 * a two-column wall that scrolls inside its frame on wide screens.
 */
export function SampleWall({ samples }: { samples: EvidenceSample[] }) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-0 w-full flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base font-semibold text-ink">{t('landing.evidence.samples.title')}</h3>
        <p className="text-xs text-ink-muted">{t('landing.evidence.samples.hint')}</p>
      </div>
      <div className="relative mt-3 min-h-0 flex-1">
        <motion.div
          tabIndex={0}
          aria-label={t('landing.evidence.samples.title')}
          className={cn(
            '-mx-(--space-gutter) flex snap-x snap-mandatory gap-3 overflow-x-auto px-(--space-gutter) pb-3',
            'sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-x-visible sm:px-0',
            'lg:absolute lg:inset-0 lg:content-start lg:overflow-y-auto lg:pr-2 lg:pb-10',
          )}
          variants={staggerChildren(0.06)}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
        >
          {samples.map((s) => (
            <SampleCard key={s.id} sample={s} />
          ))}
        </motion.div>
        {/* Fade at the foot of the scrolling wall, so it reads as "there is more". */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-12 bg-linear-to-b from-transparent to-surface lg:block"
        />
      </div>
    </div>
  );
}
