import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { ArrowRight, Plane, Send } from 'lucide-react';
import { type PointerEvent, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { BOT_URL } from '@/lib/links';
import { reveal, spring, staggerChildren } from '@/styles/motion';
import { FlightMap } from './FlightMap';
import { HeroScene } from './HeroScene';

export function Hero() {
  const { t } = useTranslation();
  const still = Boolean(useReducedMotion());
  const trust = t('landing.hero.trust', { returnObjects: true }) as unknown as string[];
  const sceneRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  // Side by side, the scene fades in next to the copy. Stacked, it sits below the fold, so it
  // is simply there: nothing under the headline waits on an animation to become visible.
  const [sideBySide] = useState(() => window.matchMedia('(min-width: 64rem)').matches);

  // Pointer parallax: the scene leans toward the cursor, the map drifts the other way.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, spring.drift);
  const sy = useSpring(py, spring.drift);
  const sceneX = useTransform(sx, (v) => v * 14);
  const sceneY = useTransform(sy, (v) => v * 10);
  const mapX = useTransform(sx, (v) => v * -12);
  const mapY = useTransform(sy, (v) => v * -7);

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (still || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onPointerLeave = () => {
    px.set(0);
    py.set(0);
  };

  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <FlightMap still={still} anchorRef={sceneRef} copyRef={copyRef} x={mapX} y={mapY} />

      <Container className="grid grid-cols-1 items-center gap-x-10 gap-y-20 pt-[calc(var(--header-h)+3.5rem)] pb-20 lg:min-h-[min(100svh,60rem)] lg:grid-cols-12 lg:pt-[calc(var(--header-h)+2.5rem)] lg:pb-14">
        <motion.div
          ref={copyRef}
          className="lg:col-span-7"
          variants={staggerChildren(0.09, 0.05)}
          initial={still ? false : 'hidden'}
          animate="visible"
        >
          <motion.p
            variants={reveal}
            className="glass-chip inline-flex max-w-full items-center gap-2.5 py-1.5 pr-3.5 pl-1.5 text-xs text-ink-muted"
          >
            <span className="figures rounded-pill bg-gold/15 px-2 py-1 text-[0.6875rem] font-semibold tracking-wider text-gold">
              TAS
            </span>
            <Plane aria-hidden size={13} className="shrink-0 text-turquoise" />
            <span className="truncate">{t('landing.hero.eyebrow')}</span>
          </motion.p>

          <motion.h1 variants={reveal} id="hero-title" className="mt-7 text-display text-ink">
            <Trans
              i18nKey="landing.hero.title"
              components={{ em: <em className="font-[420] text-turquoise-bright italic" /> }}
            />
          </motion.h1>

          <motion.p variants={reveal} className="mt-6 max-w-xl text-lede text-ink-muted">
            {t('landing.hero.lede')}
          </motion.p>

          <motion.div variants={reveal} className="mt-9 flex flex-wrap items-center gap-3">
            <Button to="/check" size="lg" iconEnd={ArrowRight}>
              {t('cta.check')}
            </Button>
            <Button href={BOT_URL} size="lg" variant="ghost" icon={Send}>
              {t('cta.bot')}
            </Button>
          </motion.div>

          <motion.ul
            variants={reveal}
            aria-label={t('landing.hero.trustLabel')}
            className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-xs text-ink-muted"
          >
            {trust.map((item, i) => (
              <li key={item} className="flex items-center gap-4">
                {i > 0 && <span aria-hidden className="size-1 rounded-full bg-gold/70" />}
                {item}
              </li>
            ))}
          </motion.ul>
        </motion.div>

        <motion.div
          ref={sceneRef}
          className="lg:col-span-5 xl:col-span-5 xl:col-start-8"
          initial={still || !sideBySide ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring.gentle, delay: 0.35 }}
        >
          <HeroScene still={still} x={sceneX} y={sceneY} />
        </motion.div>
      </Container>
    </section>
  );
}
