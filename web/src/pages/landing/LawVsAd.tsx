import { motion } from 'framer-motion';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useEvidence } from '@/api/hooks';
import { Container } from '@/components/ui/Container';
import { formatIsoDate } from '@/lib/format';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';
import { LawSheet, type LawSheetCopy } from './artifacts/LawSheet';
import { RealAd } from './artifacts/RealAd';

/**
 * The core insight, on paper: what the law says about the money (left) against what a real ad
 * from the collected set asks for (right), with the sentence between them.
 */
export default function LawVsAd() {
  const { t } = useTranslation();
  const doc = t('landing.law.doc', { returnObjects: true }) as unknown as LawSheetCopy;
  const ad = useEvidence().data?.law_case;

  return (
    <section
      aria-labelledby="law-title"
      className="relative overflow-hidden border-y border-line bg-paper py-[calc(var(--space-section)*0.7)] text-paper-ink"
    >
      <Container className="relative grid items-center gap-x-8 gap-y-12 lg:grid-cols-12">
        <motion.figure
          className="lg:col-span-6 xl:col-span-5"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewportOnce}
        >
          <LawSheet copy={doc} className="lg:-rotate-[0.8deg]" />
          <figcaption className="mt-5 text-[0.9375rem] text-paper-muted">
            <a
              href={t('landing.law.source.url')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-paper-ink underline decoration-paper-ink/30 underline-offset-4 hover:decoration-paper-ink"
            >
              {t('landing.law.source.label')}
              <ArrowUpRight aria-hidden size={15} />
            </a>
          </figcaption>
        </motion.figure>

        {/* The sentence between the two documents: law on its left, the ad on its right. */}
        <motion.h2
          id="law-title"
          className="text-[clamp(1.625rem,0.9rem+1.6vw,2.5rem)] leading-[1.14] font-semibold tracking-[-0.02em] lg:col-span-6 xl:col-span-2 xl:text-[clamp(1.5rem,0.6rem+1.2vw,2rem)]"
          variants={staggerChildren(0.25)}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
        >
          <motion.span variants={reveal} className="block">
            <ArrowUp aria-hidden className="mb-2 block size-7 lg:hidden" strokeWidth={1.75} />
            <ArrowLeft aria-hidden className="mb-3 hidden size-9 lg:block" strokeWidth={1.5} />
            {t('landing.law.lawLine')}
          </motion.span>
          <motion.span variants={reveal} className="mt-8 block text-paper-muted xl:mt-14">
            {t('landing.law.adLine')}
            <ArrowDown aria-hidden className="mt-2 block size-7 xl:hidden" strokeWidth={1.75} />
            <ArrowRight
              aria-hidden
              className="mt-3 ml-auto hidden size-9 xl:block"
              strokeWidth={1.5}
            />
          </motion.span>
        </motion.h2>

        <motion.figure
          className="lg:col-span-12 xl:col-span-5"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewportOnce}
          transition={{ delay: 0.15 }}
        >
          {ad ? (
            <RealAd
              channel={ad.channel}
              date={ad.date}
              text={ad.text}
              highlight={ad.highlight}
              verdict={ad.verdict}
              flags={ad.flags}
              className="lg:rotate-[0.6deg]"
            />
          ) : (
            <div aria-hidden className="card h-96 animate-pulse" />
          )}
          {ad && (
            <figcaption className="mt-5 text-[0.9375rem] text-paper-muted">
              {t('landing.law.adCaption', { channel: ad.channel, date: formatIsoDate(ad.date) })}
            </figcaption>
          )}
        </motion.figure>
      </Container>
    </section>
  );
}
