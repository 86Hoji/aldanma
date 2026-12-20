/**
 * Mock implementation of every client function, answering from contracts/fixtures.
 * Loaded lazily by client.ts only when VITE_USE_MOCKS is on.
 *
 * Fixture text is Uzbek only; in `ru` mode the mocks still return the uz fixtures.
 */
import { ApiError } from './errors';
import type {
  Agency,
  AgencySearchItem,
  AgencySearchParams,
  CheckRequest,
  CheckResult,
  CountryCard,
  Dataset,
  Evidence,
  FamilyInvite,
  FamilyMe,
  FamilyShareRequest,
  FamilyShareResponse,
  Graph,
  HelpRequest,
  HelpResponse,
  Meta,
  PayeeCheckRequest,
  PayeeCheckResponse,
  Stats,
  Trip,
  TripCreateRequest,
} from './types';

type FixtureName =
  | 'check_thailand_red'
  | 'check_wat_usa_red'
  | 'check_licensed_green'
  | 'help_poland'
  | 'graph_demo'
  | 'country_PL'
  | 'country_LT'
  | 'stats'
  | 'agencies_search'
  | 'datasets'
  | 'evidence'
  | 'meta';

const fixtureFiles = import.meta.glob<unknown>('@contracts/fixtures/*.json', {
  import: 'default',
});

async function fixture<T>(name: FixtureName): Promise<T> {
  const entry = Object.entries(fixtureFiles).find(([path]) => path.endsWith(`/${name}.json`));
  if (!entry) throw new ApiError('internal', `Mock fixture "${name}.json" is missing`);
  const data = await entry[1]();
  // structuredClone so callers can never mutate the shared module copy.
  return structuredClone(data) as T;
}

const sleep = (min: number, max: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, min + Math.random() * (max - min)));

/** Small delay for ordinary reads so loading states are visible. */
const latency = () => sleep(150, 400);

const CHECK_FIXTURES = ['check_thailand_red', 'check_wat_usa_red', 'check_licensed_green'] as const;

function pickCheckFixture(haystack: string): (typeof CHECK_FIXTURES)[number] {
  const s = haystack.toLowerCase();
  if (/(thailand|tailand|таиланд|тайланд)/.test(s)) return 'check_thailand_red';
  if (/(work\s*(and|&)\s*travel|\busa\b|\bj-?1\b|aqsh|сша)/.test(s)) return 'check_wat_usa_red';
  return 'check_licensed_green';
}

// ---------- Check ----------

export async function postCheck(input: CheckRequest): Promise<CheckResult> {
  await sleep(600, 1200);
  let haystack: string;
  if (input.text !== undefined) haystack = input.text;
  else if (input.url !== undefined) haystack = input.url;
  else if (input.file instanceof File) haystack = input.file.name;
  else haystack = '';

  if (input.text !== undefined && input.text.trim() === '') {
    throw new ApiError('bad_request', "E'lon matni bo'sh", 400);
  }
  return fixture<CheckResult>(pickCheckFixture(haystack));
}

export async function getCheck(id: string): Promise<CheckResult> {
  await latency();
  for (const name of CHECK_FIXTURES) {
    const result = await fixture<CheckResult>(name);
    if (result.id === id) return result;
  }
  throw new ApiError('not_found', 'Tekshiruv topilmadi', 404);
}

// ---------- Agencies ----------

const normalise = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(mchj|ooo|ооо)\b/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export async function searchAgencies({
  q,
  limit = 10,
}: AgencySearchParams): Promise<AgencySearchItem[]> {
  await latency();
  const all = await fixture<AgencySearchItem[]>('agencies_search');
  const needle = normalise(q);
  const matches = needle ? all.filter((a) => normalise(a.name).includes(needle)) : all;
  return matches.slice(0, limit);
}

export async function getAgency(id: string): Promise<Agency> {
  await latency();
  const all = await fixture<AgencySearchItem[]>('agencies_search');
  const found = all.find((a) => a.id === id);
  if (!found) throw new ApiError('not_found', 'Agentlik topilmadi', 404);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { match_score, ...agency } = found;
  return { ...agency, revocations: [] };
}

// ---------- Graph ----------

export async function getDemoGraph(): Promise<Graph> {
  await latency();
  return fixture<Graph>('graph_demo');
}

export async function getGraph(agencyId: string): Promise<Graph> {
  if (agencyId === 'demo') return getDemoGraph();
  await latency();
  for (const name of CHECK_FIXTURES) {
    const { graph } = await fixture<CheckResult>(name);
    if (graph?.nodes.some((n) => n.type === 'agency' && n.id === agencyId)) return graph;
  }
  throw new ApiError('not_found', "Bu agentlik uchun bog'lanishlar topilmadi", 404);
}

// ---------- Countries ----------

export async function getCountry(iso2: string): Promise<CountryCard> {
  await latency();
  const code = iso2.toUpperCase();
  // PL has an embassy; LT has none and points to the Riga mission (LV) through `fallback`.
  if (code === 'PL' || code === 'LT') return fixture<CountryCard>(`country_${code}`);
  throw new ApiError('not_found', "Bu davlat bo'yicha ma'lumot yo'q", 404);
}

// ---------- Payee ----------

export async function checkPayee(body: PayeeCheckRequest): Promise<PayeeCheckResponse> {
  await latency();
  const digits = body.value.replace(/\D/g, '');
  const isCard = body.type === 'card';
  if (isCard ? digits.length < 12 : digits.length < 9) {
    throw new ApiError(
      'bad_request',
      isCard ? "Karta raqami noto'g'ri" : "Telefon raqami noto'g'ri",
      400,
    );
  }
  // Same masking style as the fixtures: "8600 **** **** 4417", "+998 90 *** ** 67".
  const masked = isCard
    ? `${digits.slice(0, 4)} **** **** ${digits.slice(-4)}`
    : `+${digits.slice(0, -9)} ${digits.slice(-9, -7)} *** ** ${digits.slice(-2)}`;
  // The Thailand demo card (…4417) and phone (…4567) are the ones seen in other ads.
  const seen = digits.endsWith(isCard ? '4417' : '901234567') ? 2 : 0;
  const what = isCard ? 'karta' : 'telefon';
  return {
    masked,
    seen_count: seen,
    risk_level: seen > 0 ? 'high' : 'unknown',
    text:
      seen > 0
        ? `Bu ${what} raqami yana ${seen} ta e'londa uchragan`
        : `Bu ${what} raqami bazada uchramadi`,
  };
}

// ---------- Trips / family / help (auth endpoints, in-memory) ----------

const trips: Trip[] = [];

export async function createTrip(body: TripCreateRequest): Promise<Trip> {
  await latency();
  const trip: Trip = { id: `trp_${trips.length + 1}`, ...body, status: 'planned' };
  trips.push(trip);
  return trip;
}

export async function getMyTrips(): Promise<Trip[]> {
  await latency();
  return [...trips];
}

export async function createFamilyInvite(): Promise<FamilyInvite> {
  await latency();
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return {
    deep_link: 'https://t.me/aldanmaa_bot?start=fam_DEMO',
    expires_at: expires.toISOString(),
  };
}

export async function getMyFamily(): Promise<FamilyMe> {
  await latency();
  return { members: [] };
}

export async function shareWithFamily(body: FamilyShareRequest): Promise<FamilyShareResponse> {
  await latency();
  if (!body.check_id) throw new ApiError('bad_request', 'check_id kerak', 400);
  return { sent_to: 0 };
}

export async function requestHelp(body: HelpRequest): Promise<HelpResponse> {
  await latency();
  const help = await fixture<HelpResponse>('help_poland');
  if (body.country_code.toUpperCase() === help.country.code) return help;
  throw new ApiError('not_found', "Bu davlat bo'yicha ma'lumot yo'q", 404);
}

// ---------- Landing / open data / meta ----------

export async function getStats(): Promise<Stats> {
  await latency();
  return fixture<Stats>('stats');
}

export async function getDatasets(): Promise<Dataset[]> {
  await latency();
  return fixture<Dataset[]>('datasets');
}

export async function getEvidence(): Promise<Evidence> {
  await latency();
  return fixture<Evidence>('evidence');
}

export async function getMeta(): Promise<Meta> {
  await latency();
  return fixture<Meta>('meta');
}
