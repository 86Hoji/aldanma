import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  FileText,
  Image as ImageIcon,
  LifeBuoy,
  Link2,
  MapPin,
  Plane,
  Send,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { type ReactNode, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/components/cn';
import { Badge } from '@/components/ui/Badge';
import { Container } from '@/components/ui/Container';
import { RiskBadge } from '@/components/ui/RiskBadge';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { reveal, staggerChildren, viewportOnce } from '@/styles/motion';

interface StepCopy {
  code: string;
  title: string;
  text: string;
}

function Chip({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="glass-chip inline-flex h-9 items-center gap-2 px-3.5 text-sm text-ink">
      <Icon aria-hidden size={15} className="text-turquoise" />
      {children}
    </span>
  );
}

/** Step 1: the three ways in, and a pasted channel link about to be sent. */
function SendArtifact() {
  const { t } = useTranslation();
  const inputs = t('landing.how.inputs', { returnObjects: true }) as unknown as string[];
  const icons = [FileText, ImageIcon, Link2];
  return (
    <div className="glass-card p-5 sm:p-6">
      <div className="flex flex-wrap gap-2">
        {inputs.map((label, i) => (
          <Chip key={label} icon={icons[i] ?? FileText}>
            {label}
          </Chip>
        ))}
      </div>
      <div className="mt-5 flex items-center gap-3 rounded-2xl bg-night-950/50 py-2 pr-2 pl-4 ring-1 ring-white/10 ring-inset">
        <span className="figures min-w-0 flex-1 truncate text-sm text-ink-muted">
          {t('landing.how.sampleLink')}
        </span>
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-turquoise text-night-950"
        >
          <Send size={16} />
        </span>
      </div>
    </div>
  );
}

/** Step 2: the verdict as the reader will see it — law, what was asked and how it should be paid. */
function VerdictArtifact() {
  const { t } = useTranslation();
  return (
    <div className="glass-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <RiskBadge level="red" size="sm" />
        <Badge mono>{t('landing.scene.law.article')}</Badge>
      </div>
      <dl className="mt-6 grid gap-x-6 gap-y-5 border-t border-white/8 pt-5 sm:grid-cols-[auto_minmax(0,1fr)]">
        <div>
          <dt className="eyebrow text-ink-muted">{t('landing.how.asked')}</dt>
          <dd className="figures mt-2 text-2xl text-ink-muted line-through decoration-1">
            {t('landing.how.askedValue')}
          </dd>
          <dd className="mt-1 text-xs text-ink-muted">{t('landing.how.askedVia')}</dd>
        </div>
        <div>
          <dt className="eyebrow text-ink-muted">{t('landing.how.honest')}</dt>
          <dd className="mt-2 text-base leading-snug font-semibold text-gold">
            {t('landing.how.honestValue')}
          </dd>
        </div>
      </dl>
      <p className="mt-5 flex gap-2.5 rounded-md border border-turquoise/20 bg-turquoise/8 p-3.5 text-sm leading-relaxed text-ink">
        <ShieldCheck aria-hidden size={18} className="mt-0.5 shrink-0 text-turquoise" />
        {t('landing.how.lawNote')}
      </p>
    </div>
  );
}

/** Step 3: what stays with the person abroad. */
function AfterArtifact() {
  const { t } = useTranslation();
  const after = t('landing.how.after', { returnObjects: true }) as unknown as string[];
  const icons = [MapPin, LifeBuoy, Users];
  return (
    <div className="glass-card flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex flex-wrap gap-2">
        {after.map((label, i) => (
          <Chip key={label} icon={icons[i] ?? MapPin}>
            {label}
          </Chip>
        ))}
      </div>
      <div className="shrink-0 sm:text-right">
        <p className="figures text-3xl leading-none text-gold">1282</p>
        <p className="mt-1.5 text-xs text-ink-muted">{t('footer.hotline')}</p>
      </div>
    </div>
  );
}

const ARTIFACTS = [SendArtifact, VerdictArtifact, AfterArtifact];

function Step({ index, step, still }: { index: number; step: StepCopy; still: boolean }) {
  const ref = useRef<HTMLLIElement>(null);
  // A stop is "reached" when it crosses the same line the route's tip is drawn to (65%).
  const reached = useInView(ref, { once: true, margin: '0px 0px -35% 0px' });
  const on = still || reached;
  const Artifact = ARTIFACTS[index] ?? SendArtifact;

  return (
    <li ref={ref} className="relative pl-16 sm:pl-24">
      <span
        aria-hidden
        className={cn(
          'figures absolute top-0 left-0 grid size-10 place-items-center rounded-full text-sm font-semibold sm:size-12',
          'transition-[background-color,color,box-shadow] duration-500 ease-out-expo',
          on ? 'bg-turquoise text-night-950 shadow-glow-turquoise' : 'glass-chip text-ink-muted',
        )}
      >
        {String(index + 1).padStart(2, '0')}
      </span>
      <motion.div
        className="grid gap-6 lg:grid-cols-12 lg:gap-10"
        variants={staggerChildren(0.1)}
        initial="hidden"
        whileInView="visible"
        viewport={viewportOnce}
      >
        <motion.div variants={reveal} className="lg:col-span-5">
          <p className="eyebrow pt-1 text-gold sm:pt-2">{step.code}</p>
          <h3 className="mt-3 text-[1.75rem] leading-tight text-ink sm:text-3xl">{step.title}</h3>
          <p className="mt-4 max-w-md leading-relaxed text-ink-muted">{step.text}</p>
        </motion.div>
        <motion.div variants={reveal} className="lg:col-span-7 lg:pt-2">
          <Artifact />
        </motion.div>
      </motion.div>
    </li>
  );
}

export default function HowItWorks() {
  const { t } = useTranslation();
  const still = Boolean(useReducedMotion());
  const steps = t('landing.how.steps', { returnObjects: true }) as unknown as StepCopy[];

  const routeRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: routeRef,
    offset: ['start 65%', 'end 65%'],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  const planeY = useTransform(progress, (v) => `${v * 100}%`);

  return (
    <section aria-labelledby="how-title" className="relative py-(--space-section)">
      <Container>
        <SectionHeading
          id="how-title"
          index={t('landing.how.index')}
          eyebrow={t('landing.how.eyebrow')}
          title={t('landing.how.title')}
          lede={t('landing.how.lede')}
        />

        <div ref={routeRef} className="relative mt-16 lg:mt-20">
          {/* The route: dashed track, a turquoise line drawn by scroll, a plane at its tip. */}
          <div
            aria-hidden
            className="absolute top-5 bottom-0 left-[1.21875rem] w-px sm:top-6 sm:left-[1.46875rem]"
          >
            <div className="absolute inset-0 bg-[repeating-linear-gradient(to_bottom,rgb(255_255_255/0.18)_0_4px,transparent_4px_11px)]" />
            <motion.div
              className="absolute inset-0 origin-top bg-turquoise shadow-[0_0_10px] shadow-turquoise/60"
              style={{ scaleY: still ? 1 : progress }}
            />
            {!still && (
              <motion.div className="absolute inset-0" style={{ y: planeY }}>
                <span className="absolute -top-3.5 left-1/2 grid size-7 -translate-x-1/2 place-items-center rounded-full bg-night-900 ring-1 ring-turquoise/60">
                  <Plane size={13} className="rotate-90 text-turquoise-bright" />
                </span>
              </motion.div>
            )}
          </div>

          <ol className="space-y-20 sm:space-y-28">
            {steps.map((step, i) => (
              <Step key={step.code} index={i} step={step} still={still} />
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
