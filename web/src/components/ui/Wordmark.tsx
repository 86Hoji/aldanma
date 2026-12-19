import { cn } from '../cn';

/**
 * Mark: a route arc from a blue-green origin (Tashkent) to a small turquoise destination ring —
 * the road out, drawn as on a flight chart.
 */
interface MarkProps {
  className?: string;
  /** On the ink band: light strokes instead of blue-green. */
  onBand?: boolean;
}

export function RouteMark({ className, onBand }: MarkProps) {
  const stroke = onBand ? 'var(--color-on-band-muted)' : 'var(--color-primary)';
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden className={cn('size-7', className)}>
      <path
        d="M5.5 20.5C7.5 9 20.5 9 22.5 20.5"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="0.1 3.4"
      />
      <circle cx="5.5" cy="20.5" r="2.6" fill={stroke} />
      <circle cx="22.5" cy="20.5" r="2.4" stroke="var(--color-turquoise)" strokeWidth="1.8" />
    </svg>
  );
}

export function Wordmark({ className, onBand }: MarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <RouteMark onBand={onBand} />
      <span
        className={cn(
          'font-display text-[1.1875rem] leading-none font-bold tracking-[-0.02em]',
          onBand ? 'text-on-band' : 'text-ink',
        )}
      >
        Aldanma
      </span>
    </span>
  );
}
