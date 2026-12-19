import { useTranslation } from 'react-i18next';
import { cn } from './cn';

export interface DemoBadgeProps {
  /** Pass the `is_demo` flag from the response; renders nothing when false. */
  isDemo: boolean | null | undefined;
  className?: string;
}

export function DemoBadge({ isDemo, className }: DemoBadgeProps) {
  const { t } = useTranslation();
  if (!isDemo) return null;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-pill border border-line-strong bg-surface px-3 py-0.5 text-xs font-medium text-ink-muted',
        className,
      )}
    >
      {t('demo')}
    </span>
  );
}
