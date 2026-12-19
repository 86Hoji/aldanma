import { useTranslation } from 'react-i18next';
import { PageTitle } from '@/components/PageTitle';

export default function TmaHomePage() {
  const { t } = useTranslation();
  return <PageTitle>{t('pages.tma')}</PageTitle>;
}
