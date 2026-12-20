import { motion, useInView, useReducedMotion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useEvidence } from '@/api/hooks';
import type { EvidenceHero, EvidenceNote, EvidenceNoteKey } from '@/api/types';
import { cn } from '@/components/cn';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { formatIsoDate } from '@/lib/format';
import { ease } from '@/styles/motion';

/** Where each note's fact comes from: a chip under the note. */
const NOTE_SOURCE: Record<EvidenceNoteKey, 'registry' | 'law' | 'db' | 'text'> = {
  agency: 'registry',
  no_prepayment_claim: 'text',
  payment_upfront: 'law',
  phone: 'db',
};

/** Seconds between two fragments being read. */
const BEAT = 1.15;

interface Line {
  d: string;
  key: EvidenceNoteKey;
}

/** The ad text cut into plain runs and the noted fragments, in order. */
function segments(text: string, notes: EvidenceNote[]) {
  const out: Array<{ text: string; note: number | null }> = [];
  let at = 0;
  notes.forEach((n, i) => {
    if (n.start > at) out.push({ text: text.slice(at, n.start), note: null });
    out.push({ text: text.slice(n.start, n.end), note: i });
    at = n.end;
  });
  if (at < text.length) out.push({ text: text.slice(at), note: null });
  return out;
}

function NoteBadge({ n, on, className }: { n: number; on: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'figures inline-flex size-[1.15rem] shrink-0 items-center justify-center rounded-full text-[0.6875rem] leading-none font-semibold transition-colors duration-300',
        on ? 'bg-ink text-white' : 'bg-line text-ink-muted',
        className,
      )}
    >
      {n}
    </span>
  );
}

function Annotated({ hero, registryCount }: { hero: EvidenceHero; registryCount: number }) {
  const { t } = useTranslation();
  const reduce = Boolean(useReducedMotion());
  const rootRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const markRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const noteRefs = useRef<Array<HTMLLIElement | null>>([]);
  const inView = useInView(rootRef, { once: true, amount: 0.35 });
  const notes = hero.notes;
  const [step, setStep] = useState(-1);
  const [run, setRun] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [scanTops, setScanTops] = useState<number[]>([]);
  const [textHeight, setTextHeight] = useState(0);

  const shown = reduce ? notes.length - 1 : step;

  // Read one fragment per beat once the block is in view (and again on "replay").
  useEffect(() => {
    if (reduce || !inView) return;
    const timers = notes.map((_, i) =>
      window.setTimeout(() => setStep(i), (0.6 + i * BEAT) * 1000),
    );
    timers.push(window.setTimeout(() => setStep(notes.length), (0.6 + notes.length * BEAT) * 1000));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [inView, reduce, notes, run]);

  // Connector lines from each fragment's badge to its note (wide screens only), and the scan stops.
  const measure = useCallback(() => {
    const root = rootRef.current;
    const text = textRef.current;
    if (!root || !text) return;
    const box = root.getBoundingClientRect();
    const textBox = text.getBoundingClientRect();
    setTextHeight(textBox.height);
    setScanTops(
      markRefs.current.map((el) => (el ? el.getBoundingClientRect().top - textBox.top : 0)),
    );
    const wide = window.matchMedia('(min-width: 64rem)').matches;
    if (!wide) {
      setLines([]);
      return;
    }
    const next: Line[] = [];
    notes.forEach((note, i) => {
      const mark = markRefs.current[i];
      const card = noteRefs.current[i];
      if (!mark || !card) return;
      // Leave the card's edge at the height of the fragment's badge (its last line).
      const rects = mark.getClientRects();
      const last = rects[rects.length - 1] ?? mark.getBoundingClientRect();
      const m = card.getBoundingClientRect();
      const x1 = textBox.right - box.left;
      const y1 = last.top + last.height / 2 - box.top;
      const x2 = m.left - box.left - 10;
      const y2 = m.top - box.top + 13;
      const mid = (x1 + x2) / 2;
      next.push({ key: note.key, d: `M${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}` });
    });
    setLines(next);
  }, [notes]);

  useLayoutEffect(() => {
    measure();
    const root = rootRef.current;
    if (!root) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(root);
    void document.fonts?.ready.then(() => measure());
    return () => ro.disconnect();
  }, [measure]);

  const parts = segments(hero.text, notes);
  const scanY = shown < 0 ? 0 : shown >= notes.length ? textHeight : (scanTops[shown] ?? 0) - 6;

  const noteText = (note: EvidenceNote) => {
    if (note.key === 'agency')
      return t('landing.hero.annotated.notes.agency.text', { count: registryCount });
    if (note.key === 'phone')
      return t('landing.hero.annotated.notes.phone.text', { count: note.other_ads ?? 0 });
    return t(`landing.hero.annotated.notes.${note.key}.text`);
  };

  return (
    <div ref={rootRef} className="relative grid gap-x-16 gap-y-8 lg:grid-cols-12">
      {/* Connectors: thin lines from the fragment to its margin note. */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 hidden size-full lg:block">
        {lines.map((line, i) => (
          <motion.path
            key={`${line.key}-${run}`}
            d={line.d}
            fill="none"
            stroke="var(--color-ink)"
            strokeOpacity={0.35}
            strokeWidth={1}
            initial={reduce ? false : { pathLength: 0, opacity: 0 }}
            animate={i <= shown ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
            transition={{ duration: 0.55, ease: ease.outExpo }}
          />
        ))}
      </svg>

      <figure className="card relative overflow-hidden lg:col-span-7 lg:self-center">
        <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-5 py-3.5 sm:px-6">
          <span className="figures text-sm font-semibold text-ink">{hero.channel}</span>
          <span className="figures text-sm text-ink-muted">{formatIsoDate(hero.date)}</span>
          <span className="figures ml-auto rounded-xs border border-ink/20 px-2 py-0.5 text-[0.6875rem] tracking-[0.12em] text-ink-muted uppercase">
            {t('landing.hero.annotated.stamp')}
          </span>
        </figcaption>

        <div ref={textRef} className="relative px-5 py-5 sm:px-6 sm:py-6">
          <p className="text-[1rem] leading-[1.75] text-ink sm:text-[1.0625rem]">
            {parts.map((part, i) =>
              part.note === null ? (
                <Fragment key={i}>{part.text}</Fragment>
              ) : (
                <span key={i} className="whitespace-normal">
                  <span
                    ref={(el) => {
                      markRefs.current[part.note as number] = el;
                    }}
                    className={cn(
                      'rounded-[3px] box-decoration-clone px-0.5 transition-colors duration-500',
                      part.note <= shown ? 'bg-marker text-ink' : 'bg-transparent',
                    )}
                  >
                    {part.text}
                  </span>
                  <NoteBadge
                    n={part.note + 1}
                    on={part.note <= shown}
                    className="relative -top-[0.55em] ml-0.5 align-baseline"
                  />
                </span>
              ),
            )}
          </p>

          {/* The scan line steps from fragment to fragment as each one is read. */}
          {!reduce && (
            <motion.div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0"
              initial={{ y: 0, opacity: 0 }}
              animate={{
                y: scanY,
                opacity: inView && shown < notes.length ? 1 : 0,
              }}
              transition={{ duration: 0.8, ease: ease.inOutSoft }}
            >
              <div className="h-10 -translate-y-full bg-linear-to-b from-transparent to-primary/8" />
              <div className="h-px bg-primary/60" />
            </motion.div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-well px-5 py-3.5 sm:px-6">
          <span className="text-sm text-ink-muted">{t('landing.hero.annotated.verdict')}</span>
          <RiskBadge level={hero.verdict} size="sm" lit={shown >= notes.length - 1} />
          {!reduce && (
            <button
              type="button"
              onClick={() => {
                setStep(-1);
                setRun((r) => r + 1);
              }}
              className="ml-auto inline-flex items-center gap-1.5 rounded-pill px-2 py-1 text-sm text-ink-muted hover:text-ink"
            >
              <RotateCcw aria-hidden size={14} />
              {t('landing.hero.annotated.replay')}
            </button>
          )}
        </div>
      </figure>

      <ol className="flex flex-col gap-6 lg:col-span-5 lg:justify-center">
        {notes.map((note, i) => (
          <motion.li
            key={note.key}
            ref={(el) => {
              noteRefs.current[i] = el;
            }}
            className="flex gap-3"
            initial={false}
            animate={{ opacity: i <= shown ? 1 : 0.28, x: i <= shown || reduce ? 0 : 8 }}
            transition={{ duration: 0.45, ease: ease.outExpo }}
          >
            <NoteBadge n={i + 1} on={i <= shown} className="mt-0.5" />
            <div className="min-w-0">
              <p className="text-[0.9375rem] font-semibold text-ink">
                {t(`landing.hero.annotated.notes.${note.key}.title`)}
              </p>
              <p className="mt-1 text-[0.9375rem] leading-snug text-ink-muted">{noteText(note)}</p>
              <p className="figures mt-2 text-[0.6875rem] tracking-[0.1em] text-primary uppercase">
                {t(`landing.hero.annotated.sources.${NOTE_SOURCE[note.key]}`)}
              </p>
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The signature visual: a real ad from the collected set (masked), read fragment by fragment.
 * A scan line steps down the text; each suspicious fragment lights up and its margin note, with
 * the fact and where it comes from, is drawn in by a thin line. Reduced motion shows it all at once.
 */
export function AnnotatedAd() {
  const { t } = useTranslation();
  const evidence = useEvidence();
  const hero = evidence.data?.hero;

  return (
    <section aria-labelledby="annotated-title" className="mt-16 lg:mt-24">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 id="annotated-title" className="text-xl font-semibold text-ink sm:text-2xl">
          {t('landing.hero.annotated.title')}
        </h2>
        {hero && (
          <p className="text-sm text-ink-muted">
            {t('landing.hero.annotated.masked', {
              channel: hero.channel,
              date: formatIsoDate(hero.date),
            })}
          </p>
        )}
      </div>
      {hero && evidence.data ? (
        <Annotated hero={hero} registryCount={evidence.data.sources.registry_agencies} />
      ) : (
        <div aria-hidden className="card h-80 animate-pulse bg-well" />
      )}
    </section>
  );
}
