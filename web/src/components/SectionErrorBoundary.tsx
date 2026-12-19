import { RotateCw } from 'lucide-react';
import { Component, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Container } from './ui/Container';

function SectionError() {
  const { t } = useTranslation();
  return (
    <Container className="py-12">
      <div
        role="alert"
        className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="text-sm text-ink-muted">{t('errors.section')}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="chip inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-primary/40 hover:text-primary"
        >
          <RotateCw aria-hidden size={14} />
          {t('errors.reload')}
        </button>
      </div>
    </Container>
  );
}

/**
 * Keeps one broken section (a chunk that failed to load, a render error) from taking the
 * whole page down: the rest of the page stays, and this section offers a reload instead.
 * A reload rather than a reset, because React.lazy keeps a failed import's error.
 */
export class SectionErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <SectionError /> : this.props.children;
  }
}
