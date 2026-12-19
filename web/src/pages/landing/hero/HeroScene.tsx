import { AnimatePresence, motion, useInView, type MotionValue, type Variants } from 'framer-motion';
import {
  BadgeCheck,
  Eye,
  FileSearch,
  Flag,
  Pause,
  Play,
  Plane,
  Route,
  Scale,
  ScanLine,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { FlagWeight } from '@/api/types';
import { cn } from '@/components/cn';
import { RISK_ICON, factStatusMeta, flagWeightMeta } from '@/components/risk';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { ease, spring } from '@/styles/motion';

/**
 * The hero demo, looping calmly:
 *   ad → scan (a line reads the ad, findings get marked) → split (the ad becomes four verdict
 *   cards) → verdict (the departures board lights up "Jiddiy xavf") → ad …
 * Content mirrors contracts/fixtures/check_thailand_red.json.
 * Pauses off-screen, in background tabs and on request; reduced motion shows the verdict only.
 */

type Phase = 'ad' | 'scan' | 'split' | 'verdict';
const NEXT: Record<Phase, Phase> = { ad: 'scan', scan: 'split', split: 'verdict', verdict: 'ad' };
/** How long each phase holds, ms. One loop ≈ 10 s. */
const HOLD: Record<Phase, number> = { ad: 1800, scan: 2600, split: 1300, verdict: 4400 };
const SCAN_SECONDS = 2.3;

/** Flag weights in the Thailand fixture, most severe first. */
/** Mirrors the flags of contracts/fixtures/check_thailand_red.json, in the same order. */
const FLAG_WEIGHTS: FlagWeight[] = ['red', 'red', 'red', 'high', 'high', 'medium', 'warning'];

const subscribeVisibility = (cb: () => void) => {
  document.addEventListener('visibilitychange', cb);
  return () => document.removeEventListener('visibilitychange', cb);
};
const usePageVisible = () =>
  useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === 'visible',
    () => true,
  );

// ---------- Ad card ----------

/** A finding in the ad text, underlined in gold as the scan line passes over it. */
function Mark({ on, delay, children }: { on: boolean; delay: number; children?: ReactNode }) {
  return (
    <mark
      className="rounded-[3px] bg-transparent box-decoration-clone text-inherit"
      style={{
        backgroundImage:
          'linear-gradient(transparent 56%, color-mix(in oklab, var(--color-gold) 40%, transparent) 56%)',
        backgroundRepeat: 'no-repeat',
        backgroundSize: on ? '100% 100%' : '0% 100%',
        transition: `background-size 0.55s var(--ease-out-expo) ${on ? delay : 0}s`,
      }}
    >
      {children}
    </mark>
  );
}

function AdCard({ scanning }: { scanning: boolean }) {
  const { t } = useTranslation();
  const lines = t('landing.scene.ad', { returnObjects: true }) as unknown as string[];

  return (
    <div className="glass-card relative overflow-hidden p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-full bg-turquoise-deep font-semibold text-ink"
        >
          XI
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{t('landing.scene.channel')}</p>
          <p className="truncate text-xs text-ink-muted">{t('landing.scene.channelMeta')}</p>
        </div>
        <AnimatePresence>
          {scanning && (
            <motion.span
              className="eyebrow inline-flex items-center gap-1.5 rounded-pill bg-turquoise/12 px-2.5 py-1.5 text-[0.625rem] text-turquoise-bright ring-1 ring-turquoise/30 ring-inset"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={spring.snappy}
            >
              <ScanLine aria-hidden size={12} />
              {t('landing.scene.scanning')}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-4 space-y-1.5 rounded-xl rounded-tl-sm bg-white/[0.035] p-3.5 text-[0.8125rem] leading-relaxed text-ink/90 sm:text-sm">
        {lines.map((_, i) => (
          <p key={i}>
            <Trans
              i18nKey={`landing.scene.ad.${i}`}
              components={{
                b: <strong className="font-bold text-ink" />,
                m: <Mark on={scanning} delay={((i + 0.7) / lines.length) * SCAN_SECONDS} />,
              }}
            />
          </p>
        ))}
        <p className="flex items-center justify-end gap-3 pt-1 font-mono text-[0.6875rem] text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <Eye aria-hidden size={12} />
            {t('landing.scene.views')}
          </span>
          <span>{t('landing.scene.time')}</span>
        </p>
      </div>

      {/* The scan: a line travels down the card leaving a faint turquoise wake. */}
      {scanning && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          initial={{ y: '-100%', opacity: 1 }}
          animate={{ y: '0%', opacity: [1, 1, 0] }}
          transition={{
            y: { duration: SCAN_SECONDS, ease: ease.inOutSoft },
            opacity: { duration: SCAN_SECONDS + 0.3, times: [0, 0.88, 1] },
          }}
        >
          <div className="absolute inset-x-0 bottom-0 h-28 bg-linear-to-b from-transparent to-turquoise/14" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-turquoise-bright shadow-[0_0_14px_2px] shadow-turquoise/70" />
        </motion.div>
      )}
    </div>
  );
}

// ---------- Verdict ----------

const layerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
  exit: { opacity: 0, transition: { duration: 0.45, ease: ease.inOutSoft } },
};

const stripVariants: Variants = {
  hidden: { opacity: 0, y: -10 },
  visible: { opacity: 1, y: 0, transition: spring.gentle },
};

/** Cards start stacked at the centre, where the ad was, and spring out to their corners. */
const cardVariants: Variants = {
  hidden: (i: number) => ({
    opacity: 0,
    scale: 0.55,
    x: i % 2 === 0 ? '54%' : '-54%',
    y: i < 2 ? '58%' : '-58%',
  }),
  visible: { opacity: 1, scale: 1, x: 0, y: 0, transition: spring.gentle },
};

const boardVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { ...spring.gentle, delay: 0.25 } },
};

function CardTitle({ icon: Icon, children }: { icon: typeof Flag; children: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 font-mono text-[0.625rem] leading-tight font-medium tracking-[0.1em] text-ink-muted uppercase sm:text-[0.6875rem]">
      <Icon aria-hidden size={13} className="shrink-0 text-turquoise" />
      {children}
    </p>
  );
}

function VerdictCards() {
  const { t } = useTranslation();
  const bad = factStatusMeta('bad');
  const BadIcon = RISK_ICON[bad.icon];
  const factItems = t('landing.scene.facts.items', { returnObjects: true }) as unknown as string[];

  const cards: ReactNode[] = [
    <>
      <CardTitle icon={FileSearch}>{t('landing.scene.facts.title')}</CardTitle>
      <ul className="mt-3 space-y-2">
        {factItems.map((item) => (
          <li
            key={item}
            className="flex items-start gap-1.5 text-[0.8125rem] leading-snug text-ink"
          >
            <BadIcon aria-hidden size={14} className={cn('mt-0.5 shrink-0', bad.text)} />
            {item}
          </li>
        ))}
      </ul>
    </>,
    <>
      <CardTitle icon={Scale}>{t('landing.scene.law.title')}</CardTitle>
      <p className="figures mt-3 text-[0.6875rem] text-ink-muted">
        {t('landing.scene.law.article')}
      </p>
      {/* The fee itself is legal; the path is not: card payment crossed out, the deposit route kept. */}
      <div className="mt-auto pt-2">
        <s className="block text-xs leading-snug text-ink-muted decoration-ink-muted/80">
          {t('landing.scene.law.asked')}
        </s>
        <p className="mt-1 text-base leading-tight font-semibold text-gold sm:text-lg">
          {t('landing.scene.law.honest')}
        </p>
      </div>
    </>,
    <>
      <CardTitle icon={Flag}>{t('landing.scene.flags.title')}</CardTitle>
      <div className="mt-3 flex items-center gap-2">
        <span className="figures text-sm text-ink">{t('landing.scene.flags.count')}</span>
        <span className="flex gap-1" aria-hidden>
          {FLAG_WEIGHTS.map((w, i) => (
            <span key={i} className={cn('size-1.5 rounded-full', flagWeightMeta(w).bg)} />
          ))}
        </span>
      </div>
      <p className="mt-auto pt-2 text-[0.8125rem] leading-snug text-ink">
        {t('landing.scene.flags.top')}
      </p>
    </>,
    <>
      <CardTitle icon={Route}>{t('landing.scene.legal.title')}</CardTitle>
      <p className="mt-3 text-[0.8125rem] leading-snug text-ink">{t('landing.scene.legal.name')}</p>
      <p className="figures mt-auto pt-2 text-xs text-gold">{t('landing.scene.legal.phone')}</p>
    </>,
  ];

  return (
    <div className="grid min-h-0 flex-1 grid-cols-2 gap-2.5 sm:gap-3">
      {cards.map((content, i) => (
        <motion.div
          key={i}
          custom={i}
          variants={cardVariants}
          className="glass-card flex flex-col rounded-2xl p-3 sm:p-4"
        >
          {content}
        </motion.div>
      ))}
    </div>
  );
}

function VerdictLayer({ lit, still }: { lit: boolean; still: boolean }) {
  const { t } = useTranslation();
  return (
    <motion.div
      className="absolute inset-0 flex flex-col gap-2.5 sm:gap-3"
      variants={layerVariants}
      initial={still ? false : 'hidden'}
      animate="visible"
      exit="exit"
    >
      <motion.div
        variants={stripVariants}
        className="glass-chip flex h-11 shrink-0 items-center gap-2.5 rounded-2xl pr-2 pl-2.5"
      >
        <span
          aria-hidden
          className="grid size-7 shrink-0 place-items-center rounded-full bg-turquoise-deep text-[0.625rem] font-semibold text-ink"
        >
          XI
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-ink sm:text-[0.8125rem]">
          {t('landing.scene.strip')}
        </span>
        <span className="eyebrow inline-flex shrink-0 items-center gap-1 text-[0.625rem] text-turquoise-bright">
          <BadgeCheck aria-hidden size={13} />
          <span className="hidden sm:inline">{t('landing.scene.checked')}</span>
        </span>
      </motion.div>

      <VerdictCards />

      {/* Departures board: route, operator, status. */}
      <motion.div
        variants={boardVariants}
        className="glass-panel flex shrink-0 items-center gap-3 rounded-2xl py-2.5 pr-2.5 pl-4"
      >
        <span className="figures inline-flex items-center gap-1.5 text-sm text-ink">
          TAS
          <Plane aria-hidden size={13} className="text-turquoise" />
          BKK
        </span>
        <span className="hidden truncate font-mono text-[0.6875rem] tracking-wider text-ink-muted uppercase sm:block">
          Global Work Group
        </span>
        <RiskBadge level="red" size="sm" lit={lit} className="ml-auto" />
      </motion.div>
    </motion.div>
  );
}

// ---------- Scene ----------

export interface HeroSceneProps {
  still: boolean;
  x?: MotionValue<number>;
  y?: MotionValue<number>;
}

export function HeroScene({ still, x, y }: HeroSceneProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const pageVisible = usePageVisible();
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<Phase>('ad');

  const shown: Phase = still ? 'verdict' : phase;
  const running = !still && !paused && inView && pageVisible;

  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(() => setPhase((p) => NEXT[p]), HOLD[phase]);
    return () => window.clearTimeout(id);
  }, [phase, running]);

  const showAd = shown === 'ad' || shown === 'scan';

  return (
    <figure aria-label={t('landing.scene.label')} className="mx-auto w-full max-w-[30rem]">
      <motion.div ref={ref} style={{ x, y }} className="relative h-[27.5rem] sm:h-[28.5rem]">
        <AnimatePresence initial={false}>
          {showAd ? (
            <motion.div
              key="ad"
              className="absolute inset-x-0 top-1/2 -translate-y-1/2"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{
                opacity: 0,
                scale: 0.9,
                transition: { duration: 0.35, ease: ease.inOutSoft },
              }}
              transition={spring.gentle}
            >
              <AdCard scanning={shown === 'scan'} />
            </motion.div>
          ) : (
            <VerdictLayer key="verdict" lit={shown === 'verdict'} still={still} />
          )}
        </AnimatePresence>
      </motion.div>

      <figcaption className="mt-4 flex items-center justify-between gap-3">
        <span className="eyebrow flex items-center gap-2 text-ink-muted">
          <span aria-hidden className="size-1.5 rounded-full bg-gold" />
          {t('landing.scene.caption')}
        </span>
        {!still && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            aria-label={paused ? t('landing.scene.play') : t('landing.scene.pause')}
            className="glass-chip inline-flex size-9 items-center justify-center text-ink-muted transition-colors hover:text-ink"
          >
            {paused ? <Play aria-hidden size={14} /> : <Pause aria-hidden size={14} />}
          </button>
        )}
      </figcaption>
    </figure>
  );
}
