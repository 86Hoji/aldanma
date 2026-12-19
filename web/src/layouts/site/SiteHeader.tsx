import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion';
import { Menu, Send, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { cn } from '@/components/cn';
import { Button } from '@/components/ui/Button';
import { Wordmark } from '@/components/ui/Wordmark';
import { BOT_URL } from '@/lib/links';
import { spring } from '@/styles/motion';

const NAV = [
  { to: '/check', key: 'nav.check' },
  { to: '/data', key: 'nav.data' },
  { to: '/data#api', key: 'nav.api' },
] as const;

const navLinkClass = (active: boolean) =>
  cn(
    'relative rounded-pill px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-200 lg:px-3.5',
    active ? 'text-ink' : 'text-ink-muted hover:text-ink',
  );

/** Transparent over the hero; turns into a floating glass bar once the page scrolls. */
export function SiteHeader() {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(() => window.scrollY > 16);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 16));

  // Escape and outside clicks close the mobile menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !menuButtonRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    panelRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const close = () => setOpen(false);
  const solid = scrolled || open;

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="mx-auto max-w-site px-[calc(var(--space-gutter)-0.75rem)] pt-2.5">
        <div className="relative flex h-(--header-h) items-center gap-3 rounded-[1.375rem] pr-2 pl-3 sm:pl-4">
          {/* Glass bar fades in under the content; the blur itself is never animated. */}
          <div
            aria-hidden
            className={cn(
              'glass-card absolute inset-0 rounded-[1.375rem] shadow-glass transition-opacity duration-300 ease-standard',
              solid ? 'opacity-100' : 'opacity-0',
            )}
            // Denser than plain glass: the bar also passes over the light paper section.
            style={{
              backgroundColor: 'color-mix(in oklab, var(--color-night-900) 84%, transparent)',
            }}
          />

          <Link to="/" className="relative rounded-md" aria-label="Aldanma" onClick={close}>
            <Wordmark />
          </Link>

          <nav aria-label={t('nav.primary')} className="relative ml-2 hidden md:block lg:ml-6">
            <ul className="flex items-center gap-1">
              {NAV.map((item) => (
                <li key={item.to}>
                  {item.to.includes('#') ? (
                    <Link to={item.to} className={navLinkClass(false)}>
                      {t(item.key)}
                    </Link>
                  ) : (
                    <NavLink to={item.to} className={({ isActive }) => navLinkClass(isActive)}>
                      {({ isActive }) => (
                        <>
                          {t(item.key)}
                          {isActive && (
                            <motion.span
                              layoutId="nav-active"
                              aria-hidden
                              className="absolute inset-x-3.5 -bottom-0.5 h-px bg-turquoise"
                              transition={spring.snappy}
                            />
                          )}
                        </>
                      )}
                    </NavLink>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          <div className="relative ml-auto flex items-center gap-2">
            {/* Wrappers carry the breakpoints: `cn` doesn't merge classes, so a `hidden`
                passed into these components would lose to their own `inline-flex`. */}
            <div className="hidden md:flex">
              <LanguageSwitch />
            </div>
            <div className="hidden sm:flex">
              <Button href={BOT_URL} size="sm" icon={Send}>
                {t('cta.bot')}
              </Button>
            </div>
            <button
              ref={menuButtonRef}
              type="button"
              className="glass-chip inline-flex size-10 items-center justify-center text-ink md:hidden"
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={open ? t('nav.close') : t('nav.menu')}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X aria-hidden size={18} /> : <Menu aria-hidden size={18} />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {open && (
            <motion.div
              ref={panelRef}
              id={menuId}
              className="glass-card mt-2 overflow-hidden p-2 md:hidden"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
              transition={spring.snappy}
              style={{ transformOrigin: 'top right' }}
            >
              <nav aria-label={t('nav.primary')}>
                <ul className="flex flex-col">
                  {NAV.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={close}
                        className="flex h-12 items-center rounded-xl px-4 text-base font-medium text-ink hover:bg-white/6"
                      >
                        {t(item.key)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="mt-2 flex items-center justify-between gap-3 border-t border-white/8 px-2 pt-3 pb-1">
                <LanguageSwitch />
                <Button href={BOT_URL} size="sm" icon={Send} onClick={close} className="sm:hidden">
                  {t('cta.bot')}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
