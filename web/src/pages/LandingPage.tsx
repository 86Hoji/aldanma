import { useTranslation } from 'react-i18next';
import { PageTitle } from '@/components/PageTitle';

export default function LandingPage() {
  const { t } = useTranslation();
  return <PageTitle>{t('pages.landing')}</PageTitle>;
}
