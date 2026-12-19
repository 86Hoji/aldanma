import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { PageTitle } from '@/components/PageTitle';

/** Serves both /graph/:agencyId and /graph/demo (agencyId = "demo"). */
export default function GraphPage({ demo = false }: { demo?: boolean }) {
  const { t } = useTranslation();
  const { agencyId } = useParams<{ agencyId: string }>();
  return (
    <>
      <PageTitle>{t('pages.graph')}</PageTitle>
      <p className="text-sm text-ink-muted">{demo ? 'demo' : agencyId}</p>
    </>
  );
}
