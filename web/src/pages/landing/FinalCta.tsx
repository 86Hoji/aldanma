import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Send } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { BOT_URL } from '@/lib/links';
import { ease, reveal, staggerChildren, viewportOnce } from '@/styles/motion';

/**
 * The round trip: out from Tashkent along the upper arc, back home along the lower one.
 * Draws once in view — the promise of the headline, "and come back home".
 */
function RoundTrip({ still }: { still: boolean }) {
  const out = 'M70 250 C 170 60, 420 40, 520 150';
  const back = 'M520 150 C 470 260, 250 330, 82 262';
  const draw = (delay: number) =>
    still
      ? { initial: false as const }
      : {
          initial: { pathLength: 0 },
          whileInView: { pathLength: 1 },
          viewport: { once: true, amount: 0.5 },
          transition: { duration: 1.5, delay, ease: ease.inOutSoft },
        };
  return (
    <svg viewBox="0 0 600 340" fill="none" aria-hidden className="h-full w-full">
      <motion.path
        d={out}
        stroke="var(--color-turquoise)"
        strokeWidth="1.6"
        strokeLinecap="round"
        {...draw(0.2)}
      />
      <motion.path
        d={back}
        stroke="var(--color-gold)"
        strokeOpacity="0.8"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="2 7"
        {...draw(1.5)}
      />
      <circle
        cx="520"
        cy="150"
        r="7"
        stroke="var(--color-turquoise)"
        strokeWidth="1.6"
        fill="var(--color-night-800)"
      />
      <circle cx="70" cy="252" r="13" stroke="var(--color-gold)" strokeOpacity="0.35" />
      <circle cx="70" cy="252" r="5.5" fill="var(--color-gold)" />
      <text
        x="58"
        y="296"
        className="font-mono text-[13px] tracking-[0.14em]"
        fill="var(--color-gold)"
      >
        TAS
      </text>
    </svg>
  );
}

export default function FinalCta() {
  const { t } = useTranslation();
  const still = Boolean(useReducedMotion());

  return (
    <section
      aria-labelledby="final-title"
      className="relative pt-(--space-section) pb-[calc(var(--space-section)*0.75)]"
    >
      <Container>
        <div className="glass-panel relative overflow-hidden px-6 py-14 sm:px-12 sm:py-20 lg:px-16">
          <div
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-4 hidden w-[42%] -translate-y-1/2 lg:block"
          >
            <RoundTrip still={still} />
          </div>

          <motion.div
            className="relative max-w-2xl"
            variants={staggerChildren(0.08)}
            initial="hidden"
            whileInView="visible"
            viewport={viewportOnce}
          >
            <motion.p variants={reveal} className="eyebrow text-turquoise-bright">
              {t('landing.final.eyebrow')}
            </motion.p>
            <motion.h2 variants={reveal} id="final-title" className="mt-5 text-title text-ink">
              <Trans
                i18nKey="landing.hero.title"
                components={{ em: <em className="text-turquoise-bright italic" /> }}
              />
            </motion.h2>
            <motion.p variants={reveal} className="mt-5 max-w-xl text-lede text-ink-muted">
              {t('landing.final.lede')}
            </motion.p>
            <motion.div variants={reveal} className="mt-9 flex flex-wrap gap-3">
              <Button to="/check" size="lg" iconEnd={ArrowRight}>
                {t('cta.check')}
              </Button>
              <Button href={BOT_URL} size="lg" variant="ghost" icon={Send}>
                {t('cta.bot')}
              </Button>
            </motion.div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
