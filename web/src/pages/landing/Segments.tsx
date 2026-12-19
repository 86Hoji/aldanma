import { motion } from 'framer-motion';
import { ArrowRight, Plane } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { reveal, spring, staggerChildren, viewportOnce } from '@/styles/motion';
import './boardingPass.css';

interface SegmentCopy {
  code: string;
  title: string;
  dest: string;
  destCode: string;
  route: string;
  /** A figure, shown large. */
  price?: string;
  /** Instead of a figure, when the honest cost isn't one number (set by the program contract). */
  priceTerms?: string;
  priceNote: string;
  flags: string[];
}

/** Deterministic bar widths (1–3 px) from the segment code, so each pass has its own barcode. */
function barWidths(seed: string): number[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const widths: number[] = [];
  for (let i = 0; i < 30; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) + i;
    widths.push(1 + (Math.abs(h) % 3));
  }
  return widths;
}

function Barcode({ seed }: { seed: string }) {
  const bars = useMemo(() => barWidths(seed), [seed]);
  return (
    <span aria-hidden className="flex h-9 items-stretch gap-[2px] opacity-55">
      {bars.map((w, i) => (
        <span key={i} className="bg-ink" style={{ width: w }} />
      ))}
    </span>
  );
}

function BoardingPass({ item }: { item: SegmentCopy }) {
  const { t } = useTranslation();
  return (
    <motion.li
      variants={reveal}
      // Lifts a little on hover; the shadow deepens with it (reduced motion: shadow only).
      whileHover={{ y: -4 }}
      transition={spring.gentle}
      // The pass is masked (notches), which would clip a box-shadow: the shadow follows the mask.
      className="drop-shadow-[0_8px_18px_rgb(28_37_48/0.08)] transition-[filter] duration-300 ease-standard hover:drop-shadow-[0_18px_30px_rgb(28_37_48/0.14)]"
    >
      <article className="pass card flex h-full flex-col overflow-hidden sm:flex-row">
        <div className="flex-1 p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-[1.375rem] leading-tight tracking-[-0.015em] text-ink sm:text-2xl">
              {item.title}
            </h3>
            <span className="figures shrink-0 pt-1 text-sm font-semibold text-primary">
              {item.code}
            </span>
          </div>

          {/* TAS → destination, like the big codes on a real pass. */}
          <div className="mt-6 flex items-center gap-3">
            <div>
              <p className="figures text-2xl leading-none text-ink">TAS</p>
              <p className="mt-1.5 text-sm text-ink-muted">{t('landing.segments.from')}</p>
            </div>
            <div
              aria-hidden
              className="relative h-px flex-1 border-t border-dashed border-primary/40"
            >
              <Plane
                size={15}
                className="absolute -top-2 left-1/2 -translate-x-1/2 rotate-45 bg-transparent text-primary"
              />
            </div>
            <div className="text-right">
              <p className="figures text-2xl leading-none text-ink">{item.destCode}</p>
              <p className="mt-1.5 text-sm text-ink-muted">{item.dest}</p>
            </div>
          </div>

          <dl className="mt-7 space-y-5">
            <div>
              <dt className="text-[0.9375rem] font-semibold text-ink">
                {t('landing.segments.route')}
              </dt>
              <dd className="mt-1 text-[0.9375rem] leading-relaxed text-ink-muted">{item.route}</dd>
            </div>
            <div>
              <dt className="text-[0.9375rem] font-semibold text-ink">
                {t('landing.segments.flags')}
              </dt>
              <dd className="mt-2.5">
                <ul className="flex flex-wrap gap-1.5">
                  {item.flags.map((flag) => (
                    <li
                      key={flag}
                      className="inline-flex items-center gap-1.5 rounded-pill bg-page px-3 py-1.5 text-sm text-ink-muted ring-1 ring-line ring-inset"
                    >
                      <span aria-hidden className="size-1 rounded-full bg-ink-muted" />
                      {flag}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          </dl>
        </div>

        <div className="pass-stub flex shrink-0 items-center justify-between gap-4 border-t border-dashed border-ink-faint bg-well px-6 py-5 sm:flex-col sm:items-start sm:border-t-0 sm:border-l sm:py-7">
          <div>
            <p className="text-[0.9375rem] font-semibold text-ink">{t('landing.segments.price')}</p>
            {item.priceTerms ? (
              <p className="mt-2 max-w-[12rem] text-base leading-snug font-semibold text-primary">
                {item.priceTerms}
              </p>
            ) : (
              <p className="display-figures mt-2 text-3xl leading-none text-primary">
                {item.price}
              </p>
            )}
            <p className="mt-2 max-w-[11rem] text-sm leading-snug text-ink-muted">
              {item.priceNote}
            </p>
          </div>
          <div className="flex flex-col items-end gap-3 sm:mt-auto sm:items-start">
            <Barcode seed={item.code} />
            <Link
              to="/check"
              className="group inline-flex items-center gap-1 rounded text-sm font-semibold text-primary hover:text-primary-hover"
            >
              {t('landing.segments.check')}
              <ArrowRight
                aria-hidden
                size={15}
                className="transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </Link>
          </div>
        </div>
      </article>
    </motion.li>
  );
}

export default function Segments() {
  const { t } = useTranslation();
  const items = t('landing.segments.items', { returnObjects: true }) as unknown as SegmentCopy[];

  return (
    <section aria-labelledby="segments-title" className="relative py-(--space-section)">
      <Container>
        <SectionHeading
          id="segments-title"
          title={t('landing.segments.title')}
          lede={t('landing.segments.lede')}
        />
        <motion.ul
          className="mt-14 grid gap-5 xl:grid-cols-2"
          variants={staggerChildren(0.1)}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
        >
          {items.map((item) => (
            <BoardingPass key={item.code} item={item} />
          ))}
        </motion.ul>
      </Container>
    </section>
  );
}
