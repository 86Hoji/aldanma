import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  CalendarClock,
  Check,
  LifeBuoy,
  Phone,
  Plane,
  Send,
  Share2,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import {
  createFamilyInvite,
  createTrip,
  getMyFamily,
  getMyTrips,
  requestHelp,
  shareWithFamily,
} from '@/api/client';
import { USE_MOCKS } from '@/api/config';
import { isApiError } from '@/api/errors';
import { useCheckById, useCountry } from '@/api/hooks';
import { getTelegramInitData } from '@/api/session';
import type { CountryCard, HelpResponse, Segment } from '@/api/types';
import { ErrorState } from '@/components/ErrorState';
import { flagWeightMeta, riskLevelMeta } from '@/components/risk';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { LoadingState } from '@/components/LoadingState';
import { Wordmark } from '@/components/ui/Wordmark';
import { formatIsoDate } from '@/lib/format';
import { BOT_URL } from '@/lib/links';
import { Verdict } from '@/pages/landing/hero/Verdict';

type Tab = 'trip' | 'help' | 'family';

const RED = riskLevelMeta('red');
const GREEN = riskLevelMeta('green');
const HIGH = flagWeightMeta('high');

const COUNTRIES = [
  'PL',
  'DE',
  'KR',
  'RU',
  'TR',
  'AE',
  'GB',
  'LV',
  'LT',
  'BG',
  'SK',
  'HR',
  'JP',
  'US',
];
const SEGMENTS: Segment[] = ['labor_agency', 'korea_eps', 'wat_usa', 'wat_europe'];

const haptic = (type: 'error' | 'success' | 'warning') =>
  window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.(type);

function daysUntil(iso: string) {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
}

function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card rounded-[1.25rem] p-5 ${className}`}>{children}</section>;
}

function PrimaryButton({
  children,
  onClick,
  disabled,
  tone = 'ink',
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'ink' | 'alert';
}) {
  const bg = tone === 'alert' ? `${RED.bg} text-white` : 'bg-ink text-white hover:bg-ink-hover';
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-base font-semibold disabled:opacity-60 ${bg}`}
    >
      {children}
    </motion.button>
  );
}

/** Contacts for the country: embassy, or the mission whose consular district covers it. */
function CountryContacts({ country }: { country: CountryCard }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      {country.embassy ? (
        <a
          href={`tel:${country.embassy.phone.split(',')[0]?.replace(/[^\d+]/g, '')}`}
          className="flex gap-3 rounded-xl bg-well p-4"
        >
          <Building2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <span>
            <span className="block font-medium text-ink">{country.embassy.name}</span>
            <span className="block text-sm text-ink-muted">{country.embassy.address}</span>
            <span className="figures mt-1 block text-sm text-primary">{country.embassy.phone}</span>
          </span>
        </a>
      ) : country.fallback ? (
        <div className="flex gap-3 rounded-xl bg-well p-4">
          <Building2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <span>
            <span className="block text-sm text-ink">{country.fallback.text}</span>
            <span className="figures mt-1 block text-sm text-primary">
              {country.fallback.phone}
            </span>
          </span>
        </div>
      ) : null}
      <a href={`tel:${country.hotline}`} className="flex items-center gap-3 rounded-xl bg-well p-4">
        <Phone className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="text-ink">
          {t('tma.hotline')} <span className="figures font-semibold">{country.hotline}</span>
        </span>
      </a>
    </div>
  );
}

function OutsideTelegram() {
  const { t } = useTranslation();
  return (
    <Panel>
      <p className="text-ink">{t('tma.outside')}</p>
      <a href={BOT_URL} className="mt-4 inline-flex items-center gap-2 font-semibold text-primary">
        <Send className="size-4" aria-hidden /> {t('tma.openBot')}
      </a>
    </Panel>
  );
}

function TripTab({ onHelp }: { onHelp: () => void }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const trips = useQuery({ queryKey: ['tma', 'trips'], queryFn: getMyTrips });
  const trip = trips.data?.find((x) => x.status !== 'returned') ?? trips.data?.[0];
  const country = useCountry(trip?.country_code);

  const [form, setForm] = useState({
    country_code: 'PL',
    segment: 'labor_agency' as Segment,
    visa_expires_on: '',
    contract_ends_on: '',
  });
  const create = useMutation({
    mutationFn: () => createTrip(form),
    onSuccess: () => {
      haptic('success');
      void client.invalidateQueries({ queryKey: ['tma', 'trips'] });
    },
  });

  if (trips.isPending) return <LoadingState className="py-16" />;
  if (trips.isError) return <ErrorState error={trips.error} onRetry={() => void trips.refetch()} />;

  if (!trip) {
    const valid = form.visa_expires_on && form.contract_ends_on;
    return (
      <Panel>
        <h2 className="text-lg font-semibold text-ink">{t('tma.trip.newTitle')}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t('tma.trip.newText')}</p>
        <div className="mt-5 space-y-4">
          <label className="block text-sm font-medium text-ink">
            {t('tma.trip.country')}
            <select
              value={form.country_code}
              onChange={(e) => setForm({ ...form, country_code: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-line-strong bg-well px-3 py-3 text-base"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {t(`tma.countries.${c}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-ink">
            {t('tma.trip.segment')}
            <select
              value={form.segment}
              onChange={(e) => setForm({ ...form, segment: e.target.value as Segment })}
              className="mt-1.5 w-full rounded-xl border border-line-strong bg-well px-3 py-3 text-base"
            >
              {SEGMENTS.map((s) => (
                <option key={s} value={s}>
                  {t(`tma.segments.${s}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium text-ink">
              {t('tma.trip.visa')}
              <input
                type="date"
                value={form.visa_expires_on}
                onChange={(e) => setForm({ ...form, visa_expires_on: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-line-strong bg-well px-3 py-3"
              />
            </label>
            <label className="block text-sm font-medium text-ink">
              {t('tma.trip.contract')}
              <input
                type="date"
                value={form.contract_ends_on}
                onChange={(e) => setForm({ ...form, contract_ends_on: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-line-strong bg-well px-3 py-3"
              />
            </label>
          </div>
          {create.isError && <ErrorState error={create.error} className="py-2" />}
          <PrimaryButton onClick={() => create.mutate()} disabled={!valid || create.isPending}>
            <Plane className="size-5" aria-hidden /> {t('tma.trip.save')}
          </PrimaryButton>
        </div>
      </Panel>
    );
  }

  const visaDays = daysUntil(trip.visa_expires_on);
  return (
    <div className="space-y-4">
      <Panel>
        <p className="text-sm font-medium text-primary">{t('tma.trip.abroad')}</p>
        <h2 className="mt-1 text-[1.75rem] font-semibold text-ink">
          {country.data?.name ?? t(`tma.countries.${trip.country_code}`, trip.country_code)}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-well p-3">
            <p className="text-ink-muted">{t('tma.trip.visa')}</p>
            <p className="figures mt-1 font-semibold text-ink">
              {formatIsoDate(trip.visa_expires_on)}
            </p>
            <p className={visaDays <= 30 ? `mt-1 ${HIGH.text}` : 'mt-1 text-ink-muted'}>
              {t('tma.trip.daysLeft', { count: Math.max(0, visaDays) })}
            </p>
          </div>
          <div className="rounded-xl bg-well p-3">
            <p className="text-ink-muted">{t('tma.trip.contract')}</p>
            <p className="figures mt-1 font-semibold text-ink">
              {formatIsoDate(trip.contract_ends_on)}
            </p>
            <p className="mt-1 flex items-center gap-1 text-ink-muted">
              <CalendarClock className="size-3.5" aria-hidden /> {t('tma.trip.reminders')}
            </p>
          </div>
        </div>
      </Panel>

      {country.data && (
        <Panel>
          <h3 className="font-semibold text-ink">{t('tma.trip.contacts')}</h3>
          <div className="mt-3">
            <CountryContacts country={country.data} />
          </div>
          {country.data.rules.length > 0 && (
            <>
              <h3 className="mt-5 font-semibold text-ink">{t('tma.trip.rules')}</h3>
              <ul className="mt-2 space-y-2">
                {country.data.rules.map((r) => (
                  <li key={r} className="flex gap-2 text-sm text-ink">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {r}
                  </li>
                ))}
              </ul>
            </>
          )}
          {country.data.warnings.map((w) => (
            <p key={w} className={`mt-4 rounded-xl p-3 text-sm ${HIGH.tint} ${HIGH.text}`}>
              {w}
            </p>
          ))}
        </Panel>
      )}

      <PrimaryButton tone="alert" onClick={onHelp}>
        <LifeBuoy className="size-5" aria-hidden /> {t('tma.help.button')}
      </PrimaryButton>
    </div>
  );
}

function HelpTab() {
  const { t } = useTranslation();
  const trips = useQuery({ queryKey: ['tma', 'trips'], queryFn: getMyTrips });
  const tripCountry = trips.data?.find((x) => x.status !== 'returned')?.country_code;
  const [country, setCountry] = useState<string | null>(null);
  const code = country ?? tripCountry ?? 'PL';
  const [confirm, setConfirm] = useState(false);
  const [withLocation, setWithLocation] = useState(false);
  const [result, setResult] = useState<HelpResponse | null>(null);

  const help = useMutation({
    mutationFn: async () => {
      let lat: number | null = null;
      let lon: number | null = null;
      if (withLocation && navigator.geolocation) {
        const pos = await new Promise<GeolocationPosition | null>((resolve) =>
          navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
            timeout: 8000,
          }),
        );
        lat = pos?.coords.latitude ?? null;
        lon = pos?.coords.longitude ?? null;
      }
      return requestHelp({ country_code: code, lat, lon, message: null });
    },
    onSuccess: (r) => {
      haptic('success');
      setResult(r);
    },
    onError: () => haptic('error'),
  });

  if (result) {
    return (
      <div className="space-y-4">
        <Panel className={GREEN.border}>
          <p className={`flex items-center gap-2 text-lg font-semibold ${GREEN.text}`}>
            <Check className="size-5" aria-hidden />
            {result.notified > 0
              ? t('tma.help.sent', { count: result.notified })
              : t('tma.help.sentNoFamily')}
          </p>
          <ol className="mt-4 space-y-3">
            {result.steps.map((s, i) => (
              <li key={s} className="flex gap-3 text-ink">
                <span className="figures flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs text-white">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
        </Panel>
        <Panel>
          <CountryContacts country={result.country} />
        </Panel>
      </div>
    );
  }

  return (
    <Panel>
      <h2 className="text-lg font-semibold text-ink">{t('tma.help.title')}</h2>
      <p className="mt-1 text-sm text-ink-muted">{t('tma.help.text')}</p>
      <label className="mt-5 block text-sm font-medium text-ink">
        {t('tma.trip.country')}
        <select
          value={code}
          onChange={(e) => setCountry(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-line-strong bg-well px-3 py-3 text-base"
        >
          {COUNTRIES.map((c) => (
            <option key={c} value={c}>
              {t(`tma.countries.${c}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-4 flex items-center gap-3 text-sm text-ink">
        <input
          type="checkbox"
          checked={withLocation}
          onChange={(e) => setWithLocation(e.target.checked)}
          className="size-5 accent-[var(--color-primary)]"
        />
        {t('tma.help.location')}
      </label>
      {help.isError && <ErrorState error={help.error} className="py-3" />}
      <div className="mt-5">
        <AnimatePresence mode="wait" initial={false}>
          {confirm ? (
            <motion.div
              key="confirm"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-3"
            >
              <PrimaryButton tone="alert" onClick={() => help.mutate()} disabled={help.isPending}>
                <ShieldAlert className="size-5" aria-hidden /> {t('tma.help.confirm')}
              </PrimaryButton>
              <button
                type="button"
                onClick={() => setConfirm(false)}
                className="w-full py-2 text-sm font-medium text-ink-muted"
              >
                {t('tma.help.cancel')}
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="ask"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <PrimaryButton
                tone="alert"
                onClick={() => {
                  haptic('warning');
                  setConfirm(true);
                }}
              >
                <LifeBuoy className="size-5" aria-hidden /> {t('tma.help.button')}
              </PrimaryButton>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Panel>
  );
}

function FamilyTab() {
  const { t } = useTranslation();
  const family = useQuery({ queryKey: ['tma', 'family'], queryFn: getMyFamily });
  const invite = useMutation({ mutationFn: createFamilyInvite });
  const share = (link: string) => {
    const url = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(t('tma.family.shareText'))}`;
    if (window.Telegram?.WebApp?.openTelegramLink) window.Telegram.WebApp.openTelegramLink(url);
    else window.open(url, '_blank', 'noopener');
  };

  return (
    <div className="space-y-4">
      <Panel>
        <h2 className="text-lg font-semibold text-ink">{t('tma.family.title')}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t('tma.family.text')}</p>
        {family.isPending ? (
          <LoadingState className="py-8" />
        ) : family.isError ? (
          <ErrorState error={family.error} onRetry={() => void family.refetch()} />
        ) : family.data.members.length === 0 ? (
          <p className="mt-4 rounded-xl bg-well p-4 text-sm text-ink-muted">
            {t('tma.family.empty')}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {family.data.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-3">
                <span className="font-medium text-ink">{m.first_name}</span>
                <span className="text-sm text-ink-muted">
                  {formatIsoDate(m.linked_at.slice(0, 10))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {invite.data ? (
        <Panel>
          <p className="text-sm text-ink-muted">{t('tma.family.linkReady')}</p>
          <p className="figures mt-2 rounded-xl bg-well p-3 text-sm break-all text-ink">
            {invite.data.deep_link}
          </p>
          <div className="mt-4">
            <PrimaryButton onClick={() => share(invite.data.deep_link)}>
              <Share2 className="size-5" aria-hidden /> {t('tma.family.share')}
            </PrimaryButton>
          </div>
        </Panel>
      ) : (
        <PrimaryButton onClick={() => invite.mutate()} disabled={invite.isPending}>
          <Users className="size-5" aria-hidden /> {t('tma.family.invite')}
        </PrimaryButton>
      )}
      {invite.isError && <ErrorState error={invite.error} className="py-3" />}
    </div>
  );
}

/** The check opened from the bot: /tma?check_id=chk_… */
function CheckView({ id }: { id: string }) {
  const { t } = useTranslation();
  const check = useCheckById(id);
  const share = useMutation({
    mutationFn: () => shareWithFamily({ check_id: id }),
    onSuccess: () => haptic('success'),
  });
  if (check.isPending) return <LoadingState className="py-16" />;
  if (check.isError) return <ErrorState error={check.error} onRetry={() => void check.refetch()} />;
  return (
    <div className="space-y-4">
      <Verdict result={check.data} full />
      {share.data ? (
        <p className={`rounded-xl p-4 text-center font-medium ${GREEN.tint} ${GREEN.text}`}>
          {t('tma.family.sentTo', { count: share.data.sent_to })}
        </p>
      ) : (
        <PrimaryButton onClick={() => share.mutate()} disabled={share.isPending}>
          <Users className="size-5" aria-hidden /> {t('result.family')}
        </PrimaryButton>
      )}
      {share.isError &&
        (isApiError(share.error) && share.error.code === 'unauthorized' ? (
          <OutsideTelegram />
        ) : (
          <ErrorState error={share.error} className="py-3" />
        ))}
    </div>
  );
}

export default function TmaHomePage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const checkId = params.get('check_id') ?? window.Telegram?.WebApp?.initDataUnsafe?.start_param;
  const [tab, setTab] = useState<Tab>('trip');
  const inTelegram = USE_MOCKS || Boolean(getTelegramInitData());
  const name = window.Telegram?.WebApp?.initDataUnsafe?.user?.first_name;

  const tabs: { key: Tab; label: string; Icon: typeof Plane }[] = [
    { key: 'trip', label: t('tma.tabs.trip'), Icon: Plane },
    { key: 'help', label: t('tma.tabs.help'), Icon: LifeBuoy },
    { key: 'family', label: t('tma.tabs.family'), Icon: Users },
  ];

  return (
    <>
      <header className="mb-5 flex items-center justify-between">
        <Wordmark />
        <LanguageSwitch />
      </header>

      {checkId?.startsWith('chk_') ? (
        <CheckView id={checkId} />
      ) : (
        <>
          <h1 className="mb-4 text-xl font-semibold text-ink">
            {name ? t('tma.hello', { name }) : t('tma.helloAnon')}
          </h1>
          {!inTelegram ? (
            <OutsideTelegram />
          ) : tab === 'trip' ? (
            <TripTab onHelp={() => setTab('help')} />
          ) : tab === 'help' ? (
            <HelpTab />
          ) : (
            <FamilyTab />
          )}
          <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
            <ul className="mx-auto flex max-w-[34rem]">
              {tabs.map(({ key, label, Icon }) => (
                <li key={key} className="flex-1">
                  <button
                    type="button"
                    onClick={() => setTab(key)}
                    aria-current={tab === key ? 'page' : undefined}
                    className={`flex w-full flex-col items-center gap-1 py-3 text-xs font-medium ${
                      tab === key ? (key === 'help' ? RED.text : 'text-ink') : 'text-ink-muted'
                    }`}
                  >
                    <Icon className="size-5" aria-hidden />
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </>
      )}
    </>
  );
}
