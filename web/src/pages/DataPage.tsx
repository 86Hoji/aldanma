import { useTranslation } from 'react-i18next';
import { PageTitle } from '@/components/PageTitle';
import { PageShell } from '@/components/ui/PageShell';

export default function DataPage() {
  const { t } = useTranslation();
  return (
    <PageShell>
      <PageTitle>{t('pages.data')}</PageTitle>
      <div id="api" />
    </PageShell>
  );
}
