import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { useCheckById } from '@/api/hooks';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Button } from '@/components/ui/Button';
import { PageShell } from '@/components/ui/PageShell';
import { Verdict } from '@/pages/landing/hero/Verdict';

/** GET /checks/{id}: the full verdict, for share links and "Batafsil" from the hero. */
export default function ResultPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const check = useCheckById(id);

  return (
    <PageShell>
      <div className="mx-auto max-w-[52rem]">
        {check.data ? (
          <Verdict result={check.data} full />
        ) : check.isError && check.error.code === 'not_found' ? (
          <div className="card rounded-[1.5rem]">
            <EmptyState
              title={t('result.notFound')}
              description={t('result.notFoundText')}
              action={
                <Button to="/check" className="mt-3">
                  {t('cta.check')}
                </Button>
              }
              className="py-12"
            />
          </div>
        ) : check.isError ? (
          <div className="card rounded-[1.5rem]">
            <ErrorState
              error={check.error}
              onRetry={() => void check.refetch()}
              className="py-12"
            />
          </div>
        ) : (
          <LoadingState className="py-24" />
        )}
      </div>
    </PageShell>
  );
}
