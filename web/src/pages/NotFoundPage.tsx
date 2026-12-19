import { useTranslation } from 'react-i18next';
import { PageTitle } from '@/components/PageTitle';

export default function NotFoundPage() {
  const { t } = useTranslation();
  return <PageTitle>{t('pages.notFound')}</PageTitle>;
}
