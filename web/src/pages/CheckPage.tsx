import { useTranslation } from 'react-i18next';
import { PageTitle } from '@/components/PageTitle';

export default function CheckPage() {
  const { t } = useTranslation();
  return <PageTitle>{t('pages.check')}</PageTitle>;
}
