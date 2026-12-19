import { motion, useReducedMotion } from 'framer-motion';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { RiskLevel } from '@/api/types';
import { cn } from '../cn';
import { RISK_ICON, riskLevelMeta } from '../risk';

export type RiskBadgeSize = 'sm' | 'md' | 'lg';

const SIZE: Record<RiskBadgeSize, { box: string; icon: number }> = {
  sm: { box: 'h-7 gap-1.5 px-2.5 text-xs', icon: 13 },
  md: { box: 'h-9 gap-2 px-3.5 text-sm', icon: 15 },
  lg: { box: 'h-11 gap-2.5 px-4.5 text-base', icon: 18 },
};

export interface RiskBadgeProps {
  level: RiskLevel;
  /** Defaults to the localised label for the level. */
  label?: string;
  size?: RiskBadgeSize;
  /**
   * Departures-board state. false = unlit (waiting for the verdict); true = glowing in the
   * verdict colour. Switching to true flickers the board on once.
   */
  lit?: boolean;
  className?: string;
}

/** The verdict, glowing in its own colour. Colour, icon and label come only from risk.ts. */
export function RiskBadge({ level, label, size = 'md', lit = true, className }: RiskBadgeProps) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const meta = riskLevelMeta(level);
  const Icon = RISK_ICON[meta.icon];
  const s = SIZE[size];

  return (
    <motion.span
      style={{ '--risk': meta.cssVar } as CSSProperties}
      className={cn(
        'inline-flex shrink-0 items-center rounded-pill font-display font-medium tracking-[-0.01em] whitespace-nowrap',
        'transition-[color,background-color,box-shadow,text-shadow] duration-300',
        lit ? 'risk-glow' : 'risk-dim',
        s.box,
        className,
      )}
      initial={false}
      animate={lit && !reduce ? { opacity: [0.35, 1, 0.55, 1] } : { opacity: 1 }}
      transition={{ duration: 0.55, times: [0, 0.3, 0.5, 1] }}
    >
      <Icon aria-hidden size={s.icon} strokeWidth={2.2} />
      <span>{label ?? t(meta.labelKey)}</span>
    </motion.span>
  );
}
