import { motion } from 'framer-motion';
import { ClipboardPaste, Compass, ScanSearch, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Container } from '@/components/ui/Container';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';

interface Step {
  title: string;
  text: string;
  chips: string[];
}

const ICONS: LucideIcon[] = [ClipboardPaste, ScanSearch, Compass];

/** What the visitor actually does, in three steps, and who it is for. Sits right under the hero. */
export default function Steps() {
  const { t } = useTranslation();
  const steps = t('landing.steps.items', { returnObjects: true }) as unknown as Step[];

  return (
    <section aria-labelledby="steps-title" className="border-y border-line bg-surface">
      <Container className="py-12 sm:py-14">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-baseline lg:justify-between">
          <h2 id="steps-title" className="text-xl font-semibold text-ink sm:text-2xl">
            {t('landing.steps.title')}
          </h2>
          <p className="text-[0.9375rem] text-ink-muted">{t('landing.steps.for')}</p>
        </div>

        <motion.ol
          className="mt-8 grid gap-px overflow-hidden rounded-card bg-line ring-1 ring-line md:grid-cols-3"
          variants={staggerChildren(0.1)}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
        >
          {steps.map((step, i) => {
            const Icon = ICONS[i] ?? ScanSearch;
            return (
              <motion.li
                key={step.title}
                variants={reveal}
                className="flex gap-4 bg-surface p-5 sm:p-6"
              >
                <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <Icon aria-hidden size={20} strokeWidth={1.9} />
                  <span className="figures absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-ink text-[0.6875rem] font-semibold text-white">
                    {i + 1}
                  </span>
                </span>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-ink">{step.title}</p>
                  <p className="mt-1 text-[0.9375rem] leading-snug text-ink-muted">{step.text}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {step.chips.map((chip) => (
                      <li
                        key={chip}
                        className="rounded-pill bg-well px-2.5 py-1 text-xs text-ink-muted ring-1 ring-line ring-inset"
                      >
                        {chip}
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.li>
            );
          })}
        </motion.ol>
      </Container>
    </section>
  );
}
