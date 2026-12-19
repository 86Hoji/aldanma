import type { ElementType, HTMLAttributes } from 'react';
import { cn } from '../cn';

export type GlassLevel = 'panel' | 'card' | 'chip';

const LEVEL: Record<GlassLevel, string> = {
  panel: 'glass-panel',
  card: 'glass-card',
  chip: 'glass-chip',
};

export interface GlassPanelProps extends HTMLAttributes<HTMLElement> {
  /** panel: large containers · card: floating cards · chip: pills and small labels. */
  level?: GlassLevel;
  as?: ElementType;
}

export function GlassPanel({
  level = 'panel',
  as: Tag = 'div',
  className,
  ...rest
}: GlassPanelProps) {
  return <Tag className={cn('relative', LEVEL[level], className)} {...rest} />;
}
