import { useReducedMotion } from 'framer-motion';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useEvidence } from '@/api/hooks';
import { DataAsOf } from '@/components/DataAsOf';
import { Container } from '@/components/ui/Container';
import { AnnotatedAd } from './AnnotatedAd';
import { FlightMap } from './FlightMap';
import { LiveCheck } from './LiveCheck';

/** The hero is the product: a headline, one line, a real check, and a real ad read line by line. */
export function Hero() {
  const { t } = useTranslation();
  // Same date as the numbers below: the landing's figures come from evidence.json.
  const asOf = useEvidence().data?.data_as_of;
  const still = Boolean(useReducedMotion());
  const checkRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const sources = t('landing.hero.sources', { returnObjects: true }) as unknown as string[];

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-clip">
      <FlightMap still={still} anchorRef={checkRef} copyRef={copyRef} />

      <Container className="grid grid-cols-1 items-start gap-x-14 gap-y-[4.5rem] pt-[calc(var(--header-h)+2.75rem)] lg:grid-cols-12 lg:pt-[calc(var(--header-h)+5.5rem)]">
        <div
          ref={copyRef}
          className="lg:sticky lg:top-[calc(var(--header-h)+3rem)] lg:col-span-6 lg:pt-4"
        >
          <h1 id="hero-title" className="text-display text-ink">
            {t('landing.hero.title')}
          </h1>
          <p className="mt-6 max-w-[34rem] text-lede text-ink-muted">{t('landing.hero.lede')}</p>

          {/* The open sources every check is compared against, and how fresh they are. */}
          <div className="mt-8 max-w-[34rem] border-t border-line pt-5">
            <ul
              aria-label={t('landing.hero.sourcesLabel')}
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-relaxed text-ink-muted"
            >
              {/* The dot ends an item, so a wrapped line never starts with one. */}
              {sources.map((source, i) => (
                <li key={source} className="flex items-center gap-2">
                  {source}
                  {i < sources.length - 1 && <span aria-hidden>·</span>}
                </li>
              ))}
            </ul>
            <DataAsOf className="mt-2.5" value={asOf} />
          </div>
        </div>

        <div ref={checkRef} id="check" className="lg:col-span-6">
          <LiveCheck />
        </div>
      </Container>

      <Container className="relative pb-16 lg:pb-20">
        <AnnotatedAd />
      </Container>
    </section>
  );
}
