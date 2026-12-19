import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { setTelegramInitData } from '@/api/session';

/**
 * Compact shell for the Telegram Mini App (/tma/*): no site header or footer.
 * Picks up initData from Telegram's WebApp object when the page runs inside Telegram;
 * the client sends it as X-Telegram-Init-Data on /trips, /family and /help.
 */
export function TmaLayout() {
  useEffect(() => {
    const webApp = window.Telegram?.WebApp;
    setTelegramInitData(webApp?.initData ?? null);
    webApp?.ready?.();
    return () => setTelegramInitData(null);
  }, []);

  return (
    <div className="min-h-screen px-3 py-4">
      <Outlet />
    </div>
  );
}
