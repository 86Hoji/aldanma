import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import {
  BatteryFull,
  Check,
  ChevronLeft,
  Landmark,
  LifeBuoy,
  PhoneCall,
  Signal,
  Users,
  Wifi,
  type LucideIcon,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/components/cn';
import { Container } from '@/components/ui/Container';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { RouteMark } from '@/components/ui/Wordmark';
import { ease, reveal, spring, staggerChildren, viewportOnce } from '@/styles/motion';

/** 0 idle · 1 finger on the button · 2 request sent · 3 family notified */
type Step = 0 | 1 | 2 | 3;

function PhoneFrame({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('glass-panel rounded-[2.6rem] p-2', className)}>
      <div className="relative h-full overflow-hidden rounded-[2.15rem] bg-night-950/85 ring-1 ring-white/8">
        <div
          aria-hidden
          className="absolute top-2.5 left-1/2 z-10 h-[1.375rem] w-[5.5rem] -translate-x-1/2 rounded-full bg-black"
        />
        {children}
      </div>
    </div>
  );
}

function StatusBar({ time }: { time: string }) {
  return (
    <div className="flex h-11 items-center justify-between px-6 pt-1 text-ink" aria-hidden>
      <span className="figures text-xs font-semibold">{time}</span>
      <span className="flex items-center gap-1">
        <Signal size={12} />
        <Wifi size={12} />
        <BatteryFull size={14} />
      </span>
    </div>
  );
}

/** The Mini App: country card for Poland and the help button. */
function AppPhone({ step }: { step: Step }) {
  const { t } = useTranslation();
  const rules = t('landing.protection.phone.rules', { returnObjects: true }) as unknown as string[];
  const steps = t('landing.protection.phone.steps', { returnObjects: true }) as unknown as string[];
  const sent = step >= 2;

  const rows: Array<{ icon: LucideIcon; label: string; value: string; gold?: boolean }> = [
    {
      icon: Landmark,
      label: t('landing.protection.phone.embassy'),
      value: t('landing.protection.phone.embassyValue'),
    },
    {
      icon: PhoneCall,
      label: t('landing.protection.phone.hotline'),
      value: t('landing.protection.phone.hotlineValue'),
      gold: true,
    },
  ];

  return (
    <PhoneFrame className="h-[36rem] w-[17.75rem] shrink-0 shadow-lift sm:h-[37.5rem] sm:w-[18.5rem]">
      <StatusBar time={t('landing.protection.phone.time')} />
      <div className="flex h-[calc(100%-2.75rem)] flex-col px-4 pb-4">
        <div className="flex items-center gap-2 py-2 text-sm text-ink">
          <ChevronLeft aria-hidden size={18} className="text-turquoise" />
          <span className="font-semibold">{t('landing.protection.phone.app')}</span>
          <span className="figures ml-auto rounded-md bg-white/8 px-1.5 py-0.5 text-[0.6875rem] text-ink-muted">
            PL
          </span>
        </div>

        <p className="eyebrow mt-3 text-[0.625rem] text-turquoise-bright">
          {t('landing.protection.phone.abroad')}
        </p>
        <p className="mt-2 font-serif text-[2rem] leading-none text-ink">
          {t('landing.protection.phone.country')}
        </p>
        <p className="mt-1 text-sm text-ink-muted">{t('landing.protection.phone.city')}</p>

        <ul className="mt-4 space-y-2">
          {rows.map(({ icon: Icon, label, value, gold }) => (
            <li
              key={label}
              className="flex items-center gap-2.5 rounded-xl bg-white/[0.045] px-3 py-2.5 ring-1 ring-white/8 ring-inset"
            >
              <Icon aria-hidden size={15} className="shrink-0 text-turquoise" />
              <span className="min-w-0 flex-1">
                <span className="block text-[0.6875rem] text-ink-muted">{label}</span>
                <span
                  className={cn(
                    'block truncate text-[0.8125rem]',
                    gold ? 'figures text-gold' : 'text-ink',
                  )}
                >
                  {value}
                </span>
              </span>
            </li>
          ))}
        </ul>

        {/* The button: pressed once the section is in view, then it confirms. */}
        <div className="relative mt-4">
          <motion.div
            className={cn(
              'relative flex h-14 items-center justify-center gap-2 rounded-2xl text-[0.9375rem] font-bold transition-colors duration-300',
              sent
                ? 'bg-turquoise/14 text-turquoise-bright ring-1 ring-turquoise/45 ring-inset'
                : 'bg-gold text-night-950 shadow-glow-gold',
            )}
            animate={{ scale: step === 1 ? 0.94 : 1 }}
            transition={spring.snappy}
          >
            {sent ? <Check aria-hidden size={18} /> : <LifeBuoy aria-hidden size={18} />}
            {sent ? t('landing.protection.phone.sent') : t('landing.protection.phone.help')}
          </motion.div>
          {step === 1 && (
            <motion.span
              aria-hidden
              className="absolute inset-0 rounded-2xl ring-2 ring-gold"
              initial={{ opacity: 0.9, scale: 1 }}
              animate={{ opacity: 0, scale: 1.18 }}
              transition={{ duration: 0.6, ease: ease.outExpo }}
            />
          )}
        </div>

        <div className="mt-4 min-h-0 flex-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.ul
              key={sent ? 'steps' : 'rules'}
              className="space-y-2"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
            >
              {(sent ? steps : rules).map((line, i) => (
                <li
                  key={line}
                  className="flex items-start gap-2 text-xs leading-snug text-ink-muted"
                >
                  <span
                    className={cn(
                      'figures mt-px grid size-4 shrink-0 place-items-center rounded-full text-[0.5625rem]',
                      sent ? 'bg-turquoise text-night-950' : 'bg-white/10 text-ink',
                    )}
                  >
                    {sent ? i + 1 : <Check aria-hidden size={10} />}
                  </span>
                  {line}
                </li>
              ))}
            </motion.ul>
          </AnimatePresence>
        </div>
      </div>
    </PhoneFrame>
  );
}

/** A second, smaller phone: the Telegram notification that the family was told. */
function LockPhone({ notified }: { notified: boolean }) {
  const { t } = useTranslation();
  return (
    <PhoneFrame className="h-[21rem] w-[13.5rem] shrink-0 shadow-lift sm:h-[25rem] sm:w-[14.5rem]">
      <StatusBar time="" />
      <div className="px-4 text-center">
        <p className="mt-3 text-xs text-ink-muted">{t('landing.protection.lock.date')}</p>
        <p className="mt-1 font-serif text-[3.25rem] leading-none font-[380] text-ink">
          {t('landing.protection.lock.time')}
        </p>
      </div>
      <div className="mt-6 px-2.5">
        <AnimatePresence>
          {notified && (
            <motion.div
              role="status"
              className="glass-card rounded-2xl p-3 text-left shadow-glass"
              initial={{ opacity: 0, y: -28, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={spring.gentle}
            >
              <div className="flex items-center gap-1.5">
                <RouteMark className="size-4" />
                <span className="eyebrow text-[0.5625rem] text-ink-muted">
                  {t('landing.protection.lock.app')}
                </span>
                <span className="ml-auto text-[0.625rem] text-ink-muted">
                  {t('landing.protection.lock.now')}
                </span>
              </div>
              <p className="mt-2 text-[0.8125rem] leading-snug font-semibold text-ink">
                {t('landing.protection.lock.title')}
              </p>
              <p className="mt-1 text-[0.6875rem] leading-snug text-ink-muted">
                {t('landing.protection.lock.body')}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </PhoneFrame>
  );
}

function PhoneDuo() {
  const { t } = useTranslation();
  const still = Boolean(useReducedMotion());
  const appRef = useRef<HTMLDivElement>(null);
  const lockRef = useRef<HTMLDivElement>(null);
  const appInView = useInView(appRef, { once: true, amount: 0.65 });
  const lockInView = useInView(lockRef, { once: true, amount: 0.6 });
  const [step, setStep] = useState<Step>(0);

  useEffect(() => {
    if (!appInView || still) return;
    const timers = [
      setTimeout(() => setStep(1), 450),
      setTimeout(() => setStep(2), 900),
      setTimeout(() => setStep(3), 1400),
    ];
    return () => timers.forEach(clearTimeout);
  }, [appInView, still]);

  const shown: Step = still ? 3 : step;

  return (
    <div className="relative flex flex-col items-center gap-8 sm:flex-row sm:items-center sm:justify-center lg:justify-end">
      <figure
        ref={lockRef}
        className="order-2 flex flex-col items-center sm:order-1 sm:mt-24 sm:-rotate-3"
      >
        <LockPhone notified={shown >= 3 && lockInView} />
        <figcaption className="eyebrow mt-4 text-[0.625rem] text-ink-muted">
          {t('landing.protection.captionLock')}
        </figcaption>
      </figure>
      <figure ref={appRef} className="order-1 flex flex-col items-center sm:order-2">
        <AppPhone step={shown} />
        <figcaption className="eyebrow mt-4 text-[0.625rem] text-ink-muted">
          {t('landing.protection.captionApp')}
        </figcaption>
      </figure>
    </div>
  );
}

const POINT_ICONS: LucideIcon[] = [Users, Landmark, PhoneCall];

export default function Protection() {
  const { t } = useTranslation();
  const points = t('landing.protection.points', { returnObjects: true }) as unknown as Array<{
    title: string;
    text: string;
  }>;

  return (
    <section
      aria-labelledby="protection-title"
      className="relative overflow-hidden py-(--space-section)"
    >
      <Container className="grid items-center gap-16 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-5">
          <SectionHeading
            id="protection-title"
            index={t('landing.protection.index')}
            eyebrow={t('landing.protection.eyebrow')}
            title={t('landing.protection.title')}
            lede={t('landing.protection.lede')}
          />
          <motion.ul
            className="mt-10 space-y-6"
            variants={staggerChildren(0.1)}
            initial="hidden"
            whileInView="visible"
            viewport={viewportOnce}
          >
            {points.map((point, i) => {
              const Icon = POINT_ICONS[i] ?? Users;
              return (
                <motion.li key={point.title} variants={reveal} className="flex gap-4">
                  <span className="glass-chip grid size-10 shrink-0 place-items-center">
                    <Icon aria-hidden size={17} className="text-turquoise" />
                  </span>
                  <div>
                    <p className="font-semibold text-ink">{point.title}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{point.text}</p>
                  </div>
                </motion.li>
              );
            })}
          </motion.ul>
        </div>
        <div className="lg:col-span-7">
          <PhoneDuo />
        </div>
      </Container>
    </section>
  );
}
