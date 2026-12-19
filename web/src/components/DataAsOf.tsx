import { useTranslation } from 'react-i18next';
import { useMeta } from '@/api/hooks';
import { formatIsoDate } from '@/lib/format';
import { cn } from './cn';

export interface DataAsOfProps {
  /** ISO date. When omitted, data_as_of from GET /meta is used. */
  value?: string | null;
  /** On the dark band: light text. */
  onBand?: boolean;
  className?: string;
}

export function DataAsOf({ value, onBand, className }: DataAsOfProps) {
  const { t } = useTranslation();
  const meta = useMeta();
  const date = value ?? meta.data?.data_as_of;
  if (!date) return null;
  return (
    <p
      className={cn(
        'inline-flex items-center gap-2 text-sm tabular-nums',
        onBand ? 'text-on-band-muted' : 'text-ink-muted',
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-turquoise" />
      {t('dataAsOf', { date: formatIsoDate(date) })}
    </p>
  );
}
