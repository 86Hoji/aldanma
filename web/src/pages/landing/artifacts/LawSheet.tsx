import { motion, type MotionValue, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Fragment, useId, useMemo, useRef } from 'react';
import { cn } from '@/components/cn';

export interface LawSheetCopy {
  /** Document head, as printed: "OʻZBEKISTON RESPUBLIKASINING QONUNI". */
  country: string;
  name: string;
  meta: string;
  article: string;
  /** Paragraphs in order; "<m>…</m>" marks a key phrase for the highlighter. "[…]" = omitted. */
  paragraphs: string[];
  /** Shown under the text when it is a translation. */
  note?: string;
  stamp: { ring: string; center: string; date: string };
}

type Piece = { text: string; mark: false } | { text: string; mark: true; words: string[] };

function parse(paragraph: string): Piece[] {
  return paragraph
    .split(/(<m>[\s\S]*?<\/m>)/)
    .filter(Boolean)
    .map((part) => {
      const m = /^<m>([\s\S]*)<\/m>$/.exec(part);
      if (!m) return { text: part, mark: false };
      const text = m[1] ?? '';
      // Each word keeps its trailing space so the highlight runs on between words.
      const words = text.split(/(?<=\s)/);
      return { text, mark: true, words };
    });
}

const MARKER =
  'linear-gradient(100deg, transparent 0, var(--color-marker) 0.25em, var(--color-marker) calc(100% - 0.2em), transparent 100%)';

/** One word of a highlight: the marker sweeps across it while progress moves from `from` to `to`. */
function MarkedWord({
  progress,
  from,
  to,
  children,
}: {
  progress: MotionValue<number>;
  from: number;
  to: number;
  children: string;
}) {
  const size = useTransform(progress, [from, to], ['0% 72%', '100% 72%']);
  return (
    <motion.span
      className="box-decoration-clone bg-no-repeat [background-position:0_68%]"
      style={{ backgroundImage: MARKER, backgroundSize: size }}
    >
      {children}
    </motion.span>
  );
}

/** A rubber stamp: double ring, text around the edge, a word in the middle, uneven ink. */
function Stamp({ ring, center, date }: LawSheetCopy['stamp']) {
  // SVG ids must be plain: useId's own characters don't survive url(#…).
  const id = `stamp-${useId().replace(/[^\w-]/g, '')}`;
  return (
    <svg viewBox="0 0 140 140" aria-hidden className="size-full text-stamp">
      <defs>
        <path id={`${id}-ring`} d="M70 70 m-52 0 a52 52 0 1 1 104 0 a52 52 0 1 1 -104 0" />
        <filter id={`${id}-ink`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.35" />
          <feComposite in="SourceGraphic" operator="in" />
          <feGaussianBlur stdDeviation="0.25" />
        </filter>
      </defs>
      <g filter={`url(#${id}-ink)`} fill="currentColor" stroke="currentColor">
        <circle cx="70" cy="70" r="66" fill="none" strokeWidth="3.2" />
        <circle cx="70" cy="70" r="60" fill="none" strokeWidth="1.2" />
        <circle cx="70" cy="70" r="38" fill="none" strokeWidth="1.2" />
        <text
          className="font-display"
          fontSize="9.6"
          fontWeight="600"
          letterSpacing="1.1"
          stroke="none"
        >
          <textPath href={`#${id}-ring`} startOffset="0">
            {ring}
          </textPath>
        </text>
        <text
          x="70"
          y="68"
          textAnchor="middle"
          className="font-display"
          fontSize="12.5"
          fontWeight="700"
          stroke="none"
        >
          {center}
        </text>
        <text
          x="70"
          y="84"
          textAnchor="middle"
          className="font-mono"
          fontSize="9"
          fontWeight="600"
          stroke="none"
        >
          {date}
        </text>
      </g>
    </svg>
  );
}

/**
 * The law as a printed page. Its key phrases are highlighted with a marker that draws itself,
 * word by word in reading order, as the page scrolls through the viewport.
 */
export function LawSheet({ copy, className }: { copy: LawSheetCopy; className?: string }) {
  const still = Boolean(useReducedMotion());
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 70%', 'end 60%'] });

  const paragraphs = useMemo(() => copy.paragraphs.map(parse), [copy.paragraphs]);
  const totalWords = paragraphs.flat().reduce((n, p) => n + (p.mark ? p.words.length : 0), 0);

  let word = 0;
  // The marker runs over the middle 70% of the scroll range, at an even pace per word.
  const span = (i: number): [number, number] => {
    const start = 0.12 + (i / totalWords) * 0.7;
    return [start, start + 0.7 / totalWords];
  };

  return (
    <div
      ref={ref}
      className={cn(
        'relative bg-paper-sheet px-6 pt-9 pb-28 font-document text-[0.9375rem] leading-[1.6] text-paper-ink sm:px-10 sm:pt-12 sm:pb-32 sm:text-base',
        'shadow-[0_1px_0_rgb(0_0_0/0.05),0_2px_6px_-2px_rgb(60_45_20/0.18),0_30px_60px_-30px_rgb(60_45_20/0.45)]',
        className,
      )}
    >
      <header className="text-center">
        <p className="text-[0.8125rem] font-bold tracking-[0.06em]">{copy.country}</p>
        <p className="mt-1 text-[0.9375rem] font-bold tracking-[0.04em] sm:text-base">
          {copy.name}
        </p>
        <p className="mt-2 text-sm text-paper-muted">{copy.meta}</p>
      </header>

      <p className="mt-7 font-bold">{copy.article}</p>

      <div className="mt-3 space-y-3">
        {paragraphs.map((pieces, pi) => (
          <p
            key={pi}
            className={cn(pieces.length === 1 && pieces[0]?.text === '[…]' && 'text-paper-muted')}
          >
            {pieces.map((piece, i) =>
              piece.mark ? (
                <Fragment key={i}>
                  {piece.words.map((w) => {
                    const [from, to] = span(word++);
                    return still ? (
                      <span
                        key={word}
                        className="box-decoration-clone bg-no-repeat [background-position:0_68%] [background-size:100%_72%]"
                        style={{ backgroundImage: MARKER }}
                      >
                        {w}
                      </span>
                    ) : (
                      <MarkedWord key={word} progress={scrollYProgress} from={from} to={to}>
                        {w}
                      </MarkedWord>
                    );
                  })}
                </Fragment>
              ) : (
                <Fragment key={i}>{piece.text}</Fragment>
              ),
            )}
          </p>
        ))}
      </div>

      {copy.note && <p className="mt-6 text-sm text-paper-muted italic">{copy.note}</p>}

      <div className="pointer-events-none absolute right-5 bottom-3 size-28 rotate-[-13deg] opacity-85 mix-blend-multiply sm:right-9 sm:bottom-4 sm:size-32">
        <Stamp {...copy.stamp} />
      </div>
    </div>
  );
}
