import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { PageTitle } from '@/components/PageTitle';
import { PageShell } from '@/components/ui/PageShell';

export default function ResultPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  return (
    <PageShell>
      <PageTitle>{t('pages.result')}</PageTitle>
      <p className="text-sm text-ink-muted">{id}</p>
    </PageShell>
  );
}
