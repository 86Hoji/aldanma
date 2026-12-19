import { useTranslation } from 'react-i18next';
import { useMeta } from '@/api/hooks';
import { formatIsoDate } from '@/lib/format';
import { cn } from './cn';

export interface DataAsOfProps {
  /** ISO date. When omitted, data_as_of from GET /meta is used. */
  value?: string | null;
  className?: string;
}

export function DataAsOf({ value, className }: DataAsOfProps) {
  const { t } = useTranslation();
  const meta = useMeta();
  const date = value ?? meta.data?.data_as_of;
  if (!date) return null;
  return (
    <p
      className={cn(
        'inline-flex items-center gap-2 text-sm text-ink-muted tabular-nums',
        className,
      )}
    >
      <span
        aria-hidden
        className="size-1.5 rounded-full bg-turquoise shadow-[0_0_8px] shadow-turquoise"
      />
      {t('dataAsOf', { date: formatIsoDate(date) })}
    </p>
  );
}
