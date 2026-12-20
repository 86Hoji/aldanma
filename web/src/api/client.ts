/**
 * Typed client: one function per endpoint in contracts/API_CONTRACT.md.
 *
 * With VITE_USE_MOCKS (default) every function answers from contracts/fixtures via ./mocks,
 * which is loaded lazily so it never ships to users when mocks are off.
 * Screens use the hooks in ./hooks and never know which mode is active.
 */
import { API_URL, USE_MOCKS } from './config';
import { ApiError, codeFromStatus, isApiErrorBody } from './errors';
import { getLang, getTelegramInitData } from './session';
import type {
  Agency,
  AgencySearchItem,
  AgencySearchParams,
  CheckRequest,
  CheckResult,
  CountryCard,
  Dataset,
  DatasetFormat,
  DatasetName,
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

type Query = Record<string, string | number | undefined>;

interface RequestOptions {
  query?: Query;
  json?: unknown;
  form?: FormData;
  /** Sends X-Telegram-Init-Data (Mini App endpoints: /trips, /family, /help). */
  auth?: boolean;
  signal?: AbortSignal;
}

const mocks = () => import('./mocks');

function buildUrl(path: string, query: Query = {}): string {
  const url = new URL(`${API_URL}${path}`, window.location.origin);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function request<T>(
  method: 'GET' | 'POST',
  path: string,
  opts: RequestOptions = {},
): Promise<T> {
  const lang = getLang();
  const headers: Record<string, string> = { Accept: 'application/json' };
  let body: BodyInit | undefined;
  // multipart sends lang as a form field (contract table); everything else as a query param.
  const query: Query = { ...opts.query };

  if (opts.form) {
    opts.form.set('lang', lang);
    body = opts.form;
  } else {
    query.lang = lang;
    if (opts.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.json);
    }
  }

  if (opts.auth) {
    const initData = getTelegramInitData();
    if (!initData) {
      throw new ApiError('unauthorized', 'Telegram initData is missing', 401);
    }
    headers['X-Telegram-Init-Data'] = initData;
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), { method, headers, body, signal: opts.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError('network_error', err instanceof Error ? err.message : 'Network error');
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (isApiErrorBody(data)) {
      throw new ApiError(data.error.code, data.error.message, response.status);
    }
    throw new ApiError(codeFromStatus(response.status), response.statusText, response.status);
  }

  return data as T;
}

// ---------- Check ----------

export async function postCheck(input: CheckRequest): Promise<CheckResult> {
  if (USE_MOCKS) return (await mocks()).postCheck(input);
  const form = new FormData();
  form.set('source', input.source);
  if (input.text !== undefined) form.set('text', input.text);
  if (input.url !== undefined) form.set('url', input.url);
  if (input.file !== undefined) form.set('file', input.file);
  return request<CheckResult>('POST', '/check', { form });
}

export async function getCheck(id: string): Promise<CheckResult> {
  if (USE_MOCKS) return (await mocks()).getCheck(id);
  return request<CheckResult>('GET', `/checks/${encodeURIComponent(id)}`);
}

// ---------- Agencies ----------

export async function searchAgencies(params: AgencySearchParams): Promise<AgencySearchItem[]> {
  if (USE_MOCKS) return (await mocks()).searchAgencies(params);
  return request<AgencySearchItem[]>('GET', '/agencies', {
    query: { q: params.q, limit: params.limit ?? 10 },
  });
}

export async function getAgency(id: string): Promise<Agency> {
  if (USE_MOCKS) return (await mocks()).getAgency(id);
  return request<Agency>('GET', `/agencies/${encodeURIComponent(id)}`);
}

// ---------- Graph ----------

export async function getGraph(agencyId: string): Promise<Graph> {
  if (USE_MOCKS) return (await mocks()).getGraph(agencyId);
  return request<Graph>('GET', `/graph/${encodeURIComponent(agencyId)}`);
}

export async function getDemoGraph(): Promise<Graph> {
  if (USE_MOCKS) return (await mocks()).getDemoGraph();
  return request<Graph>('GET', '/graph/demo');
}

// ---------- Countries ----------

export async function getCountry(iso2: string): Promise<CountryCard> {
  if (USE_MOCKS) return (await mocks()).getCountry(iso2);
  return request<CountryCard>('GET', `/countries/${encodeURIComponent(iso2.toUpperCase())}`);
}

// ---------- Payee ----------

export async function checkPayee(body: PayeeCheckRequest): Promise<PayeeCheckResponse> {
  if (USE_MOCKS) return (await mocks()).checkPayee(body);
  return request<PayeeCheckResponse>('POST', '/payee/check', { json: body });
}

// ---------- Trips (auth) ----------

export async function createTrip(body: TripCreateRequest): Promise<Trip> {
  if (USE_MOCKS) return (await mocks()).createTrip(body);
  return request<Trip>('POST', '/trips', { json: body, auth: true });
}

export async function getMyTrips(): Promise<Trip[]> {
  if (USE_MOCKS) return (await mocks()).getMyTrips();
  return request<Trip[]>('GET', '/trips/me', { auth: true });
}

// ---------- Family shield (auth) ----------

export async function createFamilyInvite(): Promise<FamilyInvite> {
  if (USE_MOCKS) return (await mocks()).createFamilyInvite();
  return request<FamilyInvite>('POST', '/family/invite', { auth: true });
}

export async function getMyFamily(): Promise<FamilyMe> {
  if (USE_MOCKS) return (await mocks()).getMyFamily();
  return request<FamilyMe>('GET', '/family/me', { auth: true });
}

export async function shareWithFamily(body: FamilyShareRequest): Promise<FamilyShareResponse> {
  if (USE_MOCKS) return (await mocks()).shareWithFamily(body);
  return request<FamilyShareResponse>('POST', '/family/share', { json: body, auth: true });
}

// ---------- Help (auth) ----------

export async function requestHelp(body: HelpRequest): Promise<HelpResponse> {
  if (USE_MOCKS) return (await mocks()).requestHelp(body);
  return request<HelpResponse>('POST', '/help', { json: body, auth: true });
}

// ---------- Landing / open data / meta ----------

export async function getStats(): Promise<Stats> {
  if (USE_MOCKS) return (await mocks()).getStats();
  return request<Stats>('GET', '/stats');
}

export async function getDatasets(): Promise<Dataset[]> {
  if (USE_MOCKS) return (await mocks()).getDatasets();
  return request<Dataset[]>('GET', '/datasets');
}

/**
 * GET /datasets/{name}?format=json|csv is a file download, so the UI links to it
 * instead of fetching it. The real API URL is returned in both modes.
 */
export function datasetDownloadUrl(name: DatasetName, format: DatasetFormat): string {
  return buildUrl(`/datasets/${encodeURIComponent(name)}`, { format, lang: getLang() });
}

/**
 * The collected ads run through the engine (scripts/build_evidence.py). The backend has no
 * GET /evidence yet (see the proposal in contracts/API_CONTRACT.md), so mock and real mode both
 * read the bundled contracts/fixtures/evidence.json, loaded as its own chunk.
 */
export async function getEvidence(): Promise<Evidence> {
  const file = await import('@contracts/fixtures/evidence.json');
  return file.default as unknown as Evidence;
}

export async function getMeta(): Promise<Meta> {
  if (USE_MOCKS) return (await mocks()).getMeta();
  return request<Meta>('GET', '/meta');
}
