import { useReducedMotion } from 'framer-motion';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Container } from '@/components/ui/Container';
import { FlightMap } from './FlightMap';
import { LiveCheck } from './LiveCheck';

/** The hero is the product: a headline, one line, and a real check. */
export function Hero() {
  const { t } = useTranslation();
  const still = Boolean(useReducedMotion());
  const checkRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-clip">
      <FlightMap still={still} anchorRef={checkRef} copyRef={copyRef} />

      <Container className="grid grid-cols-1 items-start gap-x-14 gap-y-[4.5rem] pt-[calc(var(--header-h)+2.75rem)] pb-20 lg:grid-cols-12 lg:pt-[calc(var(--header-h)+5.5rem)] lg:pb-28">
        <div
          ref={copyRef}
          className="lg:sticky lg:top-[calc(var(--header-h)+3rem)] lg:col-span-6 lg:pt-4"
        >
          <h1 id="hero-title" className="text-display text-ink">
            {t('landing.hero.title')}
          </h1>
          <p className="mt-6 max-w-[34rem] text-lede text-ink-muted">{t('landing.hero.lede')}</p>
        </div>

        <div ref={checkRef} id="check" className="lg:col-span-6">
          <LiveCheck />
        </div>
      </Container>
    </section>
  );
}
