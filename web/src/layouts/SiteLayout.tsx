import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router-dom';
import { DataAsOf } from '@/components/DataAsOf';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { cn } from '@/components/cn';

const NAV = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/check', key: 'nav.check', end: false },
  { to: '/graph/demo', key: 'nav.graph', end: false },
  { to: '/data', key: 'nav.data', end: false },
] as const;

/** Website chrome: header + footer. The Mini App uses TmaLayout instead. */
export function SiteLayout() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
          <NavLink to="/" className="font-semibold">
            {t('app.name')}
          </NavLink>
          <nav className="flex flex-1 gap-4 text-sm">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cn(isActive ? 'text-ink' : 'text-ink-muted')}
              >
                {t(item.key)}
              </NavLink>
            ))}
          </nav>
          <LanguageSwitch />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto max-w-5xl px-4 py-4">
          <DataAsOf />
        </div>
      </footer>
    </div>
  );
}
