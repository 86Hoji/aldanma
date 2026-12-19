import { Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation } from 'react-router-dom';
import { SiteFooter } from './site/SiteFooter';
import { SiteHeader } from './site/SiteHeader';

/** On navigation: go to the #hash target if there is one, else to the top. */
function useScrollOnNavigate() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      // Wait a frame so lazily rendered targets have mounted.
      const id = requestAnimationFrame(() => {
        document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
      });
      return () => cancelAnimationFrame(id);
    }
    window.scrollTo({ top: 0 });
  }, [pathname, hash]);
}

/** Website chrome: night backdrop, floating header, footer. The Mini App uses TmaLayout. */
export function SiteLayout() {
  const { t } = useTranslation();
  useScrollOnNavigate();

  return (
    <div className="relative flex min-h-screen flex-col">
      <div aria-hidden className="page-backdrop" />
      <a
        href="#main"
        className="glass-chip fixed top-3 left-3 z-[60] -translate-y-20 px-4 py-2 text-sm font-semibold text-ink transition-transform focus:translate-y-0"
      >
        {t('a11y.skip')}
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {/* Header and footer stay put while a page chunk loads. */}
        <Suspense fallback={<div className="min-h-screen" />}>
          <Outlet />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
