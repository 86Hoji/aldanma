import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../cn';

export type BadgeTone = 'gold' | 'turquoise' | 'neutral';

const TONE: Record<BadgeTone, string> = {
  gold: 'bg-gold/12 text-gold-soft ring-1 ring-inset ring-gold/30',
  turquoise: 'bg-turquoise/12 text-turquoise-bright ring-1 ring-inset ring-turquoise/30',
  neutral: 'glass-chip text-ink-muted',
};

export interface BadgeProps {
  tone?: BadgeTone;
  icon?: LucideIcon;
  /** Monospace uppercase, for codes and registry facts. */
  mono?: boolean;
  className?: string;
  children: ReactNode;
}

/** Small label for facts, codes and categories. Not for verdicts: use RiskBadge. */
export function Badge({ tone = 'neutral', icon: Icon, mono, className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs leading-none font-medium',
        mono && 'figures tracking-wide uppercase',
        TONE[tone],
        className,
      )}
    >
      {Icon && <Icon aria-hidden size={13} strokeWidth={2.2} />}
      {children}
    </span>
  );
}
