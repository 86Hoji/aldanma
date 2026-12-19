import { useTranslation } from 'react-i18next';
import { PageTitle } from '@/components/PageTitle';
import { PageShell } from '@/components/ui/PageShell';

export default function CheckPage() {
  const { t } = useTranslation();
  return (
    <PageShell>
      <PageTitle>{t('pages.check')}</PageTitle>
    </PageShell>
  );
}
