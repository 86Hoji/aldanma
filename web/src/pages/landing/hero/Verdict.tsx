import { motion, useReducedMotion, type Variants } from 'framer-motion';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { CheckResult, Money } from '@/api/types';
import { DataAsOf } from '@/components/DataAsOf';
import { cn } from '@/components/cn';
import { flagWeightMeta, riskLevelMeta } from '@/components/risk';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { formatNumber, formatPhone } from '@/lib/format';
import { ease } from '@/styles/motion';
import {
  BlockTitle,
  CountryWarningBlock,
  FactsBlock,
  GraphBlock,
  GreenNote,
  PayeeBlock,
  ResultActions,
  SourceLink,
} from './VerdictParts';

/** How many flags the hero lists before sending the reader to the full result. */
const FLAGS_SHOWN = 4;

/**
 * Blocks arrive in reading order, in a short stagger: badge and title → law and price → flags →
 * legal alternative → footer. Reduced motion: everything is there at once (initial={false}).
 */
const assemble: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.11, delayChildren: 0.04 } },
};
const block: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.42, ease: ease.outExpo } },
};

function formatMoney(m: Money, lang: 'uz' | 'ru'): string {
  const n = formatNumber(m.amount, lang);
  return m.currency === 'USD' ? `$${n}` : `${n} ${m.currency}`;
}

/**
 * risk.title starts with the level's label (contract), which the badge already shows:
 * "Jiddiy xavf: firibgarlik belgilari bor" → "Firibgarlik belgilari bor".
 * The label is matched in either language, since the text may come back in the other one
 * (the mocks only have uz). A title that starts with neither is shown whole.
 */
function titleWithoutLabel(title: string, labels: string[]): string {
  const label = labels.find((l) => title.toLocaleLowerCase().startsWith(l.toLocaleLowerCase()));
  if (!label) return title;
  const rest = title.slice(label.length).replace(/^[\s:—–-]+/, '');
  return rest ? rest.charAt(0).toLocaleUpperCase() + rest.slice(1) : title;
}

export interface VerdictProps {
  result: CheckResult;
  /**
   * /result/:id: the title is the page's h1, every flag is listed with its source, and facts, the
   * country warning, payee, graph link and actions follow. The hero shows a short version.
   */
  full?: boolean;
}

export function Verdict({ result, full = false }: VerdictProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage === 'ru' ? 'ru' : 'uz';
  const still = Boolean(useReducedMotion());
  const meta = riskLevelMeta(result.risk.level);
  // The board lights up once it has settled, like a departures board switching on.
  const [lit, setLit] = useState(still);
  useEffect(() => {
    if (still) return;
    const id = window.setTimeout(() => setLit(true), 380);
    return () => window.clearTimeout(id);
  }, [still]);

  const { law, honest_price: price, flags, alternatives, extracted } = result;
  const shownFlags = full ? flags : flags.slice(0, FLAGS_SHOWN);
  const restFlags = flags.length - shownFlags.length;
  const Title = full ? 'h1' : 'h2';
  const green = result.risk.level === 'green';
  const detailsUrl = `/result/${encodeURIComponent(result.id)}`;
  const place = [extracted.agency_name, result.country?.name].filter(Boolean).join(' · ');

  return (
    <motion.article
      aria-labelledby="verdict-title"
      className="card overflow-hidden rounded-[1.5rem] shadow-lift"
      variants={assemble}
      initial={still ? false : 'hidden'}
      animate="visible"
    >
      {/* 1. The board */}
      <motion.div variants={block} className="relative p-5 sm:p-7">
        <span aria-hidden className={cn('absolute inset-x-0 top-0 h-1', meta.bg)} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <RiskBadge level={result.risk.level} size="lg" lit={lit} />
          {place && <span className="text-[0.9375rem] text-ink-muted">{place}</span>}
        </div>
        <Title
          id="verdict-title"
          className="mt-5 text-[clamp(1.375rem,1.1rem+1vw,1.875rem)] leading-tight font-semibold tracking-[-0.015em] text-ink"
        >
          {titleWithoutLabel(
            result.risk.title,
            (['uz', 'ru'] as const).map((lng) => t(meta.labelKey, { lng })),
          )}
        </Title>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">{result.risk.summary}</p>
        {full && <DataAsOf value={result.data_as_of} className="mt-4" />}
        {full && green && (
          <div className="mt-5">
            <GreenNote text={result.disclaimer} />
          </div>
        )}
      </motion.div>

      {/* 2. Law and honest price */}
      {(law || price) && (
        <motion.div
          variants={block}
          className="grid gap-x-8 gap-y-7 border-t border-line p-5 sm:grid-cols-2 sm:p-7"
        >
          {law && (
            <section>
              <BlockTitle>{t('landing.check.law')}</BlockTitle>
              <p className="figures mt-2 text-xs leading-snug text-primary">{law.article}</p>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink">{law.text}</p>
              <SourceLink source={law.source} />
            </section>
          )}
          {price && (
            <section className={cn(!law && 'sm:col-span-2')}>
              <BlockTitle>{t('landing.check.price')}</BlockTitle>
              {price.asked && (
                <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="sr-only">{t('landing.check.asked')}:</span>
                  <s className="display-figures text-[1.75rem] leading-none text-ink-muted decoration-2">
                    {formatMoney(price.asked, lang)}
                  </s>
                  {extracted.cards[0] && (
                    <span className="figures text-xs text-ink-muted">→ {extracted.cards[0]}</span>
                  )}
                </p>
              )}
              <p className="mt-3 text-[0.9375rem] leading-relaxed font-semibold text-ink">
                {price.text}
              </p>
              {price.items.length > 0 && (
                <table className="mt-4 w-full text-sm">
                  <tbody className="divide-y divide-line border-y border-line">
                    {price.items.map((item) => (
                      <tr key={item.label}>
                        <td className="py-2 pr-3 text-ink">
                          {item.label}
                          {item.refundable && (
                            <span className="ml-1.5 text-ink-muted">
                              · {t('landing.check.refundable')}
                            </span>
                          )}
                        </td>
                        <td className="figures py-2 text-right whitespace-nowrap text-ink">
                          {formatMoney(item.amount, lang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <SourceLink source={price.source} />
            </section>
          )}
        </motion.div>
      )}

      {/* 3. Red flags */}
      {flags.length > 0 && (
        <motion.section variants={block} className="border-t border-line p-5 sm:p-7">
          <BlockTitle aside={t('landing.check.flagsCount', { count: flags.length })}>
            {t('landing.check.flags')}
          </BlockTitle>
          <ul className="mt-4 space-y-3">
            {shownFlags.map((flag) => {
              const w = flagWeightMeta(flag.weight);
              return (
                <li key={flag.code} className="flex gap-3">
                  <span
                    aria-hidden
                    className={cn('mt-[0.55rem] size-2 shrink-0 rounded-full', w.bg)}
                  />
                  <span className="min-w-0 text-[0.9375rem] leading-relaxed text-ink">
                    <span className="sr-only">{t(w.labelKey)}: </span>
                    {flag.text}
                    {full && flag.source && (
                      <>
                        <br />
                        <SourceLink source={flag.source} className="mt-0.5" />
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {restFlags > 0 && (
            <Link
              to={detailsUrl}
              className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline"
            >
              {t('landing.check.moreFlags', { count: restFlags })}
            </Link>
          )}
        </motion.section>
      )}

      {full && (
        <motion.div variants={block}>
          <FactsBlock facts={result.facts} />
          {result.country_warning && <CountryWarningBlock warning={result.country_warning} />}
          {result.payee && <PayeeBlock payee={result.payee} card={extracted.cards[0]} />}
        </motion.div>
      )}

      {/* 4. The legal alternative, as rows of a registry */}
      {alternatives.length > 0 && (
        <motion.section variants={block} className="border-t border-line p-5 sm:p-7">
          <BlockTitle>{t('landing.check.alternatives')}</BlockTitle>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {alternatives.map((alt) => (
              <li
                key={`${alt.type}-${alt.name}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"
              >
                <span className="min-w-0 flex-1 basis-48 text-[0.9375rem] font-semibold text-ink">
                  {alt.name}
                </span>
                {alt.rating && (
                  <span className="text-sm text-ink-muted">
                    {t('landing.check.rating')}: {alt.rating}
                  </span>
                )}
                {alt.phone && (
                  <a
                    href={`tel:${alt.phone.replace(/[^\d+]/g, '')}`}
                    className="figures text-sm text-ink hover:text-primary"
                  >
                    {formatPhone(alt.phone)}
                  </a>
                )}
                {alt.url && (
                  <a
                    href={alt.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${alt.name} — ${t('landing.check.site')}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    {t('landing.check.site')}
                    <ArrowUpRight aria-hidden size={14} />
                  </a>
                )}
              </li>
            ))}
          </ul>
        </motion.section>
      )}

      {full && result.graph && (
        <motion.div variants={block}>
          <GraphBlock graph={result.graph} />
        </motion.div>
      )}

      {full ? (
        <motion.div variants={block} className="border-t border-line bg-well p-5 sm:px-7">
          <ResultActions result={result} />
        </motion.div>
      ) : (
        <motion.div variants={block} className="border-t border-line bg-well px-5 py-4 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DataAsOf value={result.data_as_of} />
            <Link
              to={detailsUrl}
              className="group inline-flex h-11 items-center gap-2 rounded-pill bg-ink px-5 text-[0.9375rem] font-semibold text-white transition-colors hover:bg-ink-hover"
            >
              {t('landing.check.more')}
              <ArrowRight
                aria-hidden
                size={17}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">{result.disclaimer}</p>
        </motion.div>
      )}
    </motion.article>
  );
}
