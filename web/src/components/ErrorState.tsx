import { useTranslation } from 'react-i18next';
import { toApiError } from '@/api/errors';
import { cn } from './cn';

export interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}

/** Friendly text per contract error code; the server's own message is shown underneath. */
export function ErrorState({ error, onRetry, className }: ErrorStateProps) {
  const { t } = useTranslation();
  const apiError = toApiError(error);

  return (
    <div role="alert" className={cn('flex flex-col items-center gap-2 p-6 text-center', className)}>
      <p className="font-semibold">{t('errors.title')}</p>
      <p>{t(`errors.${apiError.code}`)}</p>
      {apiError.message && <p className="text-sm text-ink-muted">{apiError.message}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded-pill border border-line-strong bg-surface px-4 py-1.5 text-sm"
        >
          {t('errors.retry')}
        </button>
      )}
    </div>
  );
}
