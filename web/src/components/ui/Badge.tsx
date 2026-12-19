import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../cn';

export type BadgeTone = 'primary' | 'neutral';

const TONE: Record<BadgeTone, string> = {
  primary: 'bg-primary-soft text-primary-hover ring-1 ring-inset ring-primary/20',
  neutral: 'chip text-ink-muted',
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
