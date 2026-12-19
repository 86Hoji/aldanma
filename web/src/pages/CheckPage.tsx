import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { DataAsOf } from '@/components/DataAsOf';
import { PageTitle } from '@/components/PageTitle';
import { PageShell } from '@/components/ui/PageShell';
import { LiveCheck } from '@/pages/landing/hero/LiveCheck';

/** The hero check on a page of its own; a result opens at /result/:id. */
export default function CheckPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <PageShell>
      <div className="mx-auto max-w-[44rem]">
        <div className="text-center">
          <PageTitle>{t('pages.check')}</PageTitle>
          <p className="mx-auto mt-4 max-w-[34rem] text-lede text-ink-muted">
            {t('checkPage.lede')}
          </p>
          <DataAsOf className="mt-4" />
        </div>
        <div className="mt-10">
          <LiveCheck onResult={(r) => navigate(`/result/${encodeURIComponent(r.id)}`)} />
        </div>
      </div>
    </PageShell>
  );
}
