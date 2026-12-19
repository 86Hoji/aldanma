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
    <motion.li variants={reveal} whileHover={{ y: -4 }} transition={spring.gentle}>
      <article className="pass glass-card flex h-full flex-col overflow-hidden sm:flex-row">
        <div className="flex-1 p-6 sm:p-7">
          <div className="eyebrow flex items-center justify-between gap-4 text-[0.6875rem] text-ink-muted">
            <span>{t('landing.segments.pass')}</span>
            <span className="text-gold">{item.code}</span>
          </div>

          <h3 className="mt-4 text-[1.625rem] leading-tight text-ink">{item.title}</h3>

          {/* TAS → destination, like the big codes on a real pass. */}
          <div className="mt-6 flex items-center gap-3">
            <div>
              <p className="figures text-2xl leading-none text-ink">TAS</p>
              <p className="mt-1.5 text-xs text-ink-muted">{t('landing.segments.from')}</p>
            </div>
            <div
              aria-hidden
              className="relative h-px flex-1 border-t border-dashed border-turquoise/45"
            >
              <Plane
                size={15}
                className="absolute -top-2 left-1/2 -translate-x-1/2 rotate-45 bg-transparent text-turquoise"
              />
            </div>
            <div className="text-right">
              <p className="figures text-2xl leading-none text-ink">{item.destCode}</p>
              <p className="mt-1.5 text-xs text-ink-muted">{item.dest}</p>
            </div>
          </div>

          <dl className="mt-7 space-y-5">
            <div>
              <dt className="eyebrow text-[0.6875rem] text-ink-muted">
                {t('landing.segments.route')}
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink">{item.route}</dd>
            </div>
            <div>
              <dt className="eyebrow text-[0.6875rem] text-ink-muted">
                {t('landing.segments.flags')}
              </dt>
              <dd className="mt-2.5">
                <ul className="flex flex-wrap gap-1.5">
                  {item.flags.map((flag) => (
                    <li
                      key={flag}
                      className="inline-flex items-center gap-1.5 rounded-pill bg-white/[0.045] px-2.5 py-1 text-xs text-ink-muted ring-1 ring-white/10 ring-inset"
                    >
                      <span aria-hidden className="size-1 rounded-full bg-gold" />
                      {flag}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          </dl>
        </div>

        <div className="pass-stub flex shrink-0 items-center justify-between gap-4 border-t border-dashed border-white/20 px-6 py-5 sm:flex-col sm:items-start sm:border-t-0 sm:border-l sm:py-7">
          <div>
            <p className="eyebrow text-[0.6875rem] text-ink-muted">{t('landing.segments.price')}</p>
            {item.priceTerms ? (
              <p className="mt-2 max-w-[12rem] text-base leading-snug font-semibold text-gold">
                {item.priceTerms}
              </p>
            ) : (
              <p className="figures mt-2 text-3xl leading-none font-medium text-gold">
                {item.price}
              </p>
            )}
            <p className="mt-2 max-w-[11rem] text-xs leading-snug text-ink-muted">
              {item.priceNote}
            </p>
          </div>
          <div className="flex flex-col items-end gap-3 sm:mt-auto sm:items-start">
            <Barcode seed={item.code} />
            <Link
              to="/check"
              className="group inline-flex items-center gap-1 rounded text-sm font-semibold text-turquoise-bright"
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
          index={t('landing.segments.index')}
          eyebrow={t('landing.segments.eyebrow')}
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
