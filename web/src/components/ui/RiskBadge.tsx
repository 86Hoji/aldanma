import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { RiskLevel } from '@/api/types';
import { cn } from '../cn';
import { RISK_ICON, riskLevelMeta } from '../risk';

export type RiskBadgeSize = 'sm' | 'md' | 'lg';

const SIZE: Record<RiskBadgeSize, { box: string; icon: number }> = {
  sm: { box: 'h-7 gap-1.5 px-2.5 text-xs', icon: 14 },
  md: { box: 'h-9 gap-2 px-3.5 text-sm', icon: 16 },
  lg: { box: 'h-11 gap-2.5 px-4.5 text-base', icon: 19 },
};

export interface RiskBadgeProps {
  level: RiskLevel;
  /** Defaults to the localised label for the level. */
  label?: string;
  size?: RiskBadgeSize;
  /**
   * false = waiting for the verdict (neutral); true = in the verdict's colours. Switching to true
   * fades the colour in once.
   */
  lit?: boolean;
  className?: string;
}

/**
 * The verdict: a light tint of the level's colour, dark text of the same hue and the level's icon.
 * Colour, icon and label come only from risk.ts.
 */
export function RiskBadge({ level, label, size = 'md', lit = true, className }: RiskBadgeProps) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const meta = riskLevelMeta(level);
  const Icon = RISK_ICON[meta.iconName];
  const s = SIZE[size];

  return (
    <motion.span
      className={cn(
        'inline-flex shrink-0 items-center rounded-pill font-semibold whitespace-nowrap ring-1 ring-inset',
        'transition-[color,background-color,box-shadow] duration-300',
        lit ? cn(meta.tint, meta.text, meta.ring) : 'bg-page text-ink-muted ring-line',
        s.box,
        className,
      )}
      initial={false}
      animate={lit && !reduce ? { opacity: [0.55, 1] } : { opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <Icon
        aria-hidden
        size={s.icon}
        strokeWidth={2.2}
        className={cn('shrink-0 transition-colors duration-300', lit && meta.icon)}
      />
      <span>{label ?? t(meta.labelKey)}</span>
    </motion.span>
  );
}
