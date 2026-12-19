import { useTranslation } from 'react-i18next';
import { PageTitle } from '@/components/PageTitle';

export default function DataPage() {
  const { t } = useTranslation();
  return <PageTitle>{t('pages.data')}</PageTitle>;
}
