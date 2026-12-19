import { ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { DataAsOf } from '@/components/DataAsOf';
import { Container } from '@/components/ui/Container';
import { Wordmark } from '@/components/ui/Wordmark';
import { BOT_URL, REGISTRY_URL } from '@/lib/links';

function FooterLink({ to, href, children }: { to?: string; href?: string; children: ReactNode }) {
  const cls =
    'inline-flex items-center gap-1 rounded text-sm text-ink-muted transition-colors duration-200 hover:text-primary';
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {children}
        <ArrowUpRight aria-hidden size={14} />
      </a>
    );
  }
  return (
    <Link to={to ?? '/'} className={cls}>
      {children}
    </Link>
  );
}

export function SiteFooter() {
  const { t } = useTranslation();
  return (
    <footer className="relative border-t border-line bg-surface">
      <Container className="grid gap-12 py-14 md:grid-cols-12 md:gap-8">
        <div className="md:col-span-5">
          <Wordmark />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-ink-muted">
            {t('footer.about')}
          </p>
          <p className="mt-4 max-w-sm text-xs leading-relaxed text-ink-muted">
            {t('landing.final.note')}
          </p>
        </div>

        <nav aria-label={t('footer.service')} className="grid grid-cols-2 gap-8 md:col-span-4">
          <div>
            <p className="text-sm font-semibold text-ink">{t('footer.service')}</p>
            <ul className="mt-5 space-y-3">
              <li>
                <FooterLink to="/check">{t('nav.check')}</FooterLink>
              </li>
              <li>
                <FooterLink to="/graph/demo">{t('footer.graph')}</FooterLink>
              </li>
              <li>
                <FooterLink href={BOT_URL}>{t('footer.bot')}</FooterLink>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">{t('footer.data')}</p>
            <ul className="mt-5 space-y-3">
              <li>
                <FooterLink to="/data">{t('nav.data')}</FooterLink>
              </li>
              <li>
                <FooterLink to="/data#api">{t('nav.api')}</FooterLink>
              </li>
              <li>
                <FooterLink href={REGISTRY_URL}>{t('footer.registry')}</FooterLink>
              </li>
            </ul>
          </div>
        </nav>

        <div className="md:col-span-3">
          <p className="text-sm font-semibold text-ink">{t('footer.hotline')}</p>
          <a
            href="tel:1282"
            className="figures mt-4 block w-fit rounded text-5xl font-medium text-primary transition-colors hover:text-primary-hover"
          >
            1282
          </a>
          <p className="mt-2 text-sm text-ink-muted">{t('footer.hotlineNote')}</p>
          <DataAsOf className="mt-6" />
        </div>
      </Container>

      <Container className="flex flex-col gap-2 border-t border-line py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
        <span>{t('footer.rights')}</span>
        <span>{t('footer.tagline')}</span>
      </Container>
    </footer>
  );
}
