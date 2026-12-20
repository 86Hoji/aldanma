import { motion, type MotionValue, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Container } from '@/components/ui/Container';
import { StoryRoute } from './StoryRoute';

interface Beat {
  title: string;
  text: string;
}

/** Scroll progress at which each beat arrives; the closing line comes after the last. */
const ARRIVE = [0.04, 0.27, 0.5];
const END_AT = 0.72;
const FADE = 0.1;

function BeatLine({
  beat,
  index,
  progress,
}: {
  beat: Beat;
  index: number;
  progress: MotionValue<number>;
}) {
  const at = ARRIVE[index] ?? 0;
  const next = ARRIVE[index + 1] ?? END_AT;
  // In, then dimmed once the next beat takes over: the earlier steps stay as the path so far.
  // Dimmed, not faded out: at 0.65 the ink still reads at AA (4.7:1) on the page.
  const opacity = useTransform(progress, [at, at + FADE, next, next + FADE], [0, 1, 1, 0.65]);
  const y = useTransform(progress, [at, at + FADE], [28, 0]);
  const dot = useTransform(progress, [at, at + FADE / 2], [0, 1]);
  return (
    <motion.li style={{ opacity, y }} className="relative pl-9 sm:pl-14">
      <motion.span
        aria-hidden
        style={{ scale: dot }}
        className="absolute top-[0.55em] left-0 size-3 rounded-full bg-primary sm:size-3.5"
      />
      <p className="font-display text-[clamp(1.5rem,0.9rem+2.4vw,3.25rem)] leading-[1.12] font-semibold tracking-[-0.02em] text-ink">
        {beat.title}
      </p>
      <p className="mt-2 max-w-xl text-base leading-relaxed text-ink-muted sm:mt-3 sm:text-lg">
        {beat.text}
      </p>
    </motion.li>
  );
}

/**
 * One real path, told in three beats that arrive with the scroll: the ad, the flight, where it
 * ends. Restrained on purpose: type, a route line, a source. Reduced motion shows it all at once.
 */
export default function Story() {
  const { t } = useTranslation();
  const still = Boolean(useReducedMotion());
  const ref = useRef<HTMLElement>(null);
  // Progress starts while the section is still coming up, so the panel never scrolls in empty.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.55', 'end end'] });
  const line = useTransform(scrollYProgress, [ARRIVE[0] ?? 0, END_AT], [0, 1]);
  const endOpacity = useTransform(scrollYProgress, [END_AT, END_AT + FADE], [0, 1]);
  const endY = useTransform(scrollYProgress, [END_AT, END_AT + FADE], [24, 0]);

  const beats = t('landing.story.beats', { returnObjects: true }) as unknown as Beat[];

  const closing = (
    <>
      <p className="font-display text-[clamp(1.375rem,0.95rem+1.6vw,2.5rem)] leading-[1.16] font-semibold tracking-[-0.018em] text-primary">
        {t('landing.story.end')}
      </p>
      <a
        href={t('landing.story.sourceUrl')}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-1 text-[0.9375rem] text-ink-muted hover:text-ink"
      >
        {t('landing.story.source')}
        <ArrowUpRight aria-hidden size={15} />
      </a>
    </>
  );

  if (still) {
    return (
      <section ref={ref} aria-labelledby="story-title" className="relative py-(--space-section)">
        <Container>
          <h2 id="story-title" className="sr-only">
            {t('landing.story.label')}
          </h2>
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ol className="space-y-10 border-l-2 border-primary/30 pl-8">
                {beats.map((beat) => (
                  <li key={beat.title}>
                    <p className="font-display text-[clamp(1.5rem,0.9rem+2.4vw,3.25rem)] leading-[1.12] font-semibold tracking-[-0.02em] text-ink">
                      {beat.title}
                    </p>
                    <p className="mt-3 max-w-xl text-lg leading-relaxed text-ink-muted">
                      {beat.text}
                    </p>
                  </li>
                ))}
              </ol>
              <div className="mt-14">{closing}</div>
            </div>
            <div className="lg:col-span-5">
              <StoryRoute progress={null} arrive={ARRIVE} />
            </div>
          </div>
        </Container>
      </section>
    );
  }

  return (
    <section ref={ref} aria-labelledby="story-title" className="relative h-[300svh]">
      <div className="sticky top-0 flex h-svh items-center overflow-hidden">
        <Container className="pt-(--header-h)">
          <h2 id="story-title" className="sr-only">
            {t('landing.story.label')}
          </h2>
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="relative lg:col-span-7">
              {/* The route so far: a line drawn by the scroll, through each beat's dot. */}
              <div
                aria-hidden
                className="absolute top-[0.9em] bottom-24 left-[0.3125rem] w-px bg-line sm:left-[0.40625rem]"
              >
                <motion.div className="h-full origin-top bg-primary/70" style={{ scaleY: line }} />
              </div>
              <ol className="space-y-8 sm:space-y-12">
                {beats.map((beat, i) => (
                  <BeatLine key={beat.title} beat={beat} index={i} progress={scrollYProgress} />
                ))}
              </ol>
              <motion.div
                style={{ opacity: endOpacity, y: endY }}
                className="mt-10 pl-9 sm:mt-16 sm:pl-14"
              >
                {closing}
              </motion.div>
            </div>
            {/* The same path on a map, drawn beat by beat. Wide screens only: on a phone the
              sticky panel has no room for both. */}
            <div aria-hidden className="hidden lg:col-span-5 lg:block">
              <StoryRoute progress={scrollYProgress} arrive={ARRIVE} />
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}
