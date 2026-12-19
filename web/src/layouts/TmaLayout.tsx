import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { setTelegramInitData } from '@/api/session';

const TELEGRAM_SDK = 'https://telegram.org/js/telegram-web-app.js';

/** Loads Telegram's WebApp script once, only on /tma, so the public site never pays for it. */
function loadTelegramSdk(): Promise<void> {
  if (window.Telegram?.WebApp) return Promise.resolve();
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${TELEGRAM_SDK}"]`);
  return new Promise((resolve) => {
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => resolve(), { once: true });
    if (!existing) {
      script.src = TELEGRAM_SDK;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

/**
 * Compact shell for the Telegram Mini App (/tma/*): no site header or footer.
 * Picks up initData from Telegram's WebApp object when the page runs inside Telegram;
 * the client sends it as X-Telegram-Init-Data on /trips, /family and /help.
 */
export function TmaLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadTelegramSdk().then(() => {
      if (!alive) return;
      const webApp = window.Telegram?.WebApp;
      setTelegramInitData(webApp?.initData ?? null);
      webApp?.setHeaderColor?.('#f6f4ef');
      webApp?.setBackgroundColor?.('#f6f4ef');
      webApp?.expand?.();
      webApp?.ready?.();
      setReady(true);
    });
    return () => {
      alive = false;
      setTelegramInitData(null);
    };
  }, []);

  return (
    <div className="mx-auto min-h-screen max-w-[34rem] px-4 pt-4 pb-28">{ready && <Outlet />}</div>
  );
}
