import {
  ArrowLeft,
  CreditCard,
  FileText,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { isApiError } from '@/api/errors';
import { useGraph } from '@/api/hooks';
import { DataAsOf } from '@/components/DataAsOf';
import { DemoBadge } from '@/components/DemoBadge';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { agencyStatusMeta } from '@/components/risk';
import { Button } from '@/components/ui/Button';
import { PageShell } from '@/components/ui/PageShell';
import { LinkGraph } from './graph/LinkGraph';

const FEATURES = [
  { key: 'phone', Icon: Phone },
  { key: 'card', Icon: CreditCard },
  { key: 'address', Icon: MapPin },
  { key: 'director', Icon: UserRound },
  { key: 'ad', Icon: FileText },
] as const;

/** Serves both /graph/:agencyId and /graph/demo. */
export default function GraphPage({ demo = false }: { demo?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { agencyId } = useParams<{ agencyId: string }>();
  const id = demo ? 'demo' : agencyId;
  const graph = useGraph(id);

  return (
    <PageShell>
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/check'))}
        className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-hover"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t('graphPage.back')}
      </button>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-title font-semibold text-ink">{t('pages.graph')}</h1>
        <DemoBadge isDemo={graph.data?.is_demo} />
      </div>

      {graph.data ? (
        <>
          <p className="mt-4 max-w-[46rem] text-lede text-ink">{graph.data.explanation}</p>

          <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="card overflow-x-auto rounded-[1.5rem] p-4 sm:p-6">
              <div className="min-w-[640px]">
                <LinkGraph graph={graph.data} focusId={demo ? undefined : agencyId} />
              </div>
            </div>

            <aside className="space-y-6 text-sm">
              <div className="card rounded-[1.25rem] p-5">
                <h2 className="font-semibold text-ink">{t('graphPage.legendAgencies')}</h2>
                <ul className="mt-3 space-y-2">
                  {(['active', 'suspended', 'revoked', 'not_found'] as const).map((s) => {
                    const meta = agencyStatusMeta(s);
                    return (
                      <li key={s} className="flex items-center gap-2.5 text-ink-muted">
                        <span aria-hidden className={`size-2.5 rounded-full ${meta.bg}`} />
                        {t(meta.labelKey)}
                      </li>
                    );
                  })}
                </ul>
                <h2 className="mt-5 font-semibold text-ink">{t('graphPage.legendLinks')}</h2>
                <ul className="mt-3 space-y-2">
                  {FEATURES.map(({ key, Icon }) => (
                    <li key={key} className="flex items-center gap-2.5 text-ink-muted">
                      <Icon className="size-4 text-ink" aria-hidden />
                      {t(`graphPage.node.${key}`)}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="flex gap-2.5 text-ink-muted">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                {t('graphPage.privacy')}
              </p>
              <p className="text-ink-muted">{t('graphPage.notVerdict')}</p>
              <DataAsOf />
            </aside>
          </div>
        </>
      ) : graph.isError && isApiError(graph.error) && graph.error.code === 'not_found' ? (
        <div className="card mt-10 rounded-[1.5rem]">
          <EmptyState
            title={t('graphPage.empty')}
            description={t('graphPage.emptyText')}
            action={
              <Button to="/check" className="mt-3">
                {t('cta.check')}
              </Button>
            }
            className="py-12"
          />
        </div>
      ) : graph.isError ? (
        <div className="card mt-10 rounded-[1.5rem]">
          <ErrorState error={graph.error} onRetry={() => void graph.refetch()} className="py-12" />
        </div>
      ) : (
        <LoadingState className="py-24" />
      )}
    </PageShell>
  );
}
