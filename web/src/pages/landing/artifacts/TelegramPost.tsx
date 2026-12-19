import { ChevronLeft, Eye, MoreVertical, Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/components/cn';

export interface TelegramPostProps {
  channel: string;
  /** Two letters for the avatar, as Telegram draws a channel without a photo. */
  initials: string;
  subscribers: string;
  /** The date pill above the post, e.g. "19-dekabr". */
  date: string;
  /** Post author signature, shown in the footer like a signed channel post. */
  signature?: string;
  views: string;
  time: string;
  reactions?: Array<{ emoji: string; count: string }>;
  className?: string;
  children: ReactNode;
}

/**
 * A channel post as Telegram (light theme) shows it: header with avatar, channel name and
 * subscriber count; the default wallpaper; a bubble with its tail, views, signature and time.
 * An artifact: it is drawn to be recognised, so it uses Telegram's colours (tg-* tokens) and the
 * platform UI font rather than the site's.
 */
export function TelegramPost({
  channel,
  initials,
  subscribers,
  date,
  signature,
  views,
  time,
  reactions = [],
  className,
  children,
}: TelegramPostProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-[1.375rem] font-system text-tg-text shadow-[0_1px_2px_rgb(0_0_0/0.08),0_28px_56px_-28px_rgb(30_40_20/0.5)] ring-1 ring-black/8',
        className,
      )}
    >
      <div aria-hidden className="flex h-14 items-center gap-2.5 bg-tg-header px-2">
        <ChevronLeft size={26} strokeWidth={2.2} className="shrink-0 text-tg-link" />
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-linear-to-b from-tg-avatar-from to-tg-avatar-to text-[0.9375rem] font-semibold text-white">
          {initials}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[0.9375rem] font-semibold">{channel}</span>
          <span className="block truncate text-[0.8125rem] text-tg-subtle">{subscribers}</span>
        </span>
        <Search size={20} className="shrink-0 text-tg-subtle" />
        <MoreVertical size={20} className="mr-1 shrink-0 text-tg-subtle" />
      </div>

      <div
        className="px-3 pt-3 pb-5"
        style={{
          backgroundColor: 'var(--color-tg-wall-4)',
          backgroundImage:
            'radial-gradient(70% 60% at 12% 8%, var(--color-tg-wall-1), transparent 70%),' +
            'radial-gradient(60% 55% at 92% 30%, var(--color-tg-wall-3), transparent 70%),' +
            'radial-gradient(70% 60% at 25% 95%, var(--color-tg-wall-2), transparent 75%)',
        }}
      >
        <p className="mx-auto w-fit rounded-full bg-black/50 px-2.5 py-0.5 text-[0.8125rem] font-medium text-white">
          {date}
        </p>

        <div className="relative mt-3 mr-8 ml-2">
          <div className="relative rounded-[1rem] rounded-bl-none bg-tg-bubble px-3 pt-2 pb-1.5 shadow-[0_1px_1px_rgb(0_0_0/0.12)]">
            <div className="text-[0.9375rem] leading-[1.38] break-words">{children}</div>

            {reactions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {reactions.map((r) => (
                  <span
                    key={r.emoji}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-tg-link/12 px-2 text-[0.8125rem] font-semibold text-tg-reaction"
                  >
                    <span aria-hidden>{r.emoji}</span>
                    {r.count}
                  </span>
                ))}
              </div>
            )}

            <p className="mt-1 flex items-center justify-end gap-1.5 text-xs text-tg-meta">
              <Eye aria-hidden size={14} />
              <span>{views}</span>
              {signature && <span className="ml-1">{signature},</span>}
              <span>{time}</span>
            </p>
          </div>
          {/* The bubble's tail, bottom-left, as on an incoming message. */}
          <svg
            aria-hidden
            viewBox="0 0 9 17"
            className="absolute bottom-0 -left-[8px] h-[17px] w-[9px] fill-tg-bubble"
          >
            <path d="M9 0v17H1.2C.5 17 .1 16.3.5 15.7 4.7 10 8.6 6.4 9 0Z" />
          </svg>
        </div>
      </div>
    </div>
  );
}
