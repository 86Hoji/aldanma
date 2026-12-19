import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from './cn';

export interface LoadingStateProps {
  /** `checking` cycles through the check pipeline steps while POST /check runs. */
  variant?: 'default' | 'checking';
  label?: string;
  className?: string;
}

export function LoadingState({ variant = 'default', label, className }: LoadingStateProps) {
  const { t } = useTranslation();
  const steps = t('loading.steps', { returnObjects: true }) as unknown as string[];
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (variant !== 'checking') return;
    const timer = setInterval(() => setStep((s) => (s + 1) % steps.length), 900);
    return () => clearInterval(timer);
  }, [variant, steps.length]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-col items-center gap-3 p-6 text-center', className)}
    >
      <motion.span
        aria-hidden
        className="block size-8 rounded-pill border-4 border-border border-t-accent"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 0.9, ease: 'linear' }}
      />
      <p className="font-medium">
        {label ?? t(variant === 'checking' ? 'loading.checking' : 'loading.default')}
      </p>
      {variant === 'checking' && (
        <AnimatePresence mode="wait">
          <motion.p
            key={step}
            className="text-sm text-ink-muted"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
          >
            {steps[step]}
          </motion.p>
        </AnimatePresence>
      )}
    </div>
  );
}
