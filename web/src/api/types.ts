/**
 * Hand-written types for contracts/API_CONTRACT.md.
 *
 * Temporary: once the backend is up these will be replaced by types generated from
 * its /openapi.json (`npm run gen:types` → src/api/schema.gen.ts). Keep names and
 * shapes 1:1 with the contract; do not add fields that are not in it.
 */

// ---------- Enums ----------

export type Lang = 'uz' | 'ru';

export type Segment = 'labor_agency' | 'korea_eps' | 'wat_usa' | 'wat_europe' | 'unknown';

export type RiskLevel = 'red' | 'high' | 'medium' | 'green' | 'unknown';

export type FlagWeight = 'red' | 'high' | 'medium' | 'warning';

export type FactStatus = 'ok' | 'bad' | 'missing' | 'unknown';

export type AgencyStatus = 'active' | 'suspended' | 'revoked' | 'not_found';

export type GraphNodeType = 'agency' | 'phone' | 'card' | 'address' | 'director' | 'ad';

export type GraphEdgeType =
  'same_director' | 'same_phone' | 'same_address' | 'same_card' | 'mentioned_in';

export type ClientSource = 'bot' | 'web' | 'miniapp';

export type TripStatus = 'planned' | 'abroad' | 'returned';

export type ErrorCode =
  | 'bad_request'
  | 'unsupported_input'
  | 'ocr_failed'
  | 'llm_failed'
  | 'not_found'
  | 'unauthorized'
  | 'rate_limited'
  | 'internal';

export type AlternativeType = 'agency' | 'program' | 'sponsor';

export type PayeeType = 'card' | 'phone';

export type PaymentMethod = 'personal_card' | 'company_account' | 'cash' | 'crypto' | 'unknown';

export type VisaType = 'work' | 'tourist' | 'student' | 'j1' | 'e9' | 'unknown';

/** meta.llm / meta.ocr */
export type ServiceStatus = 'ok' | 'degraded' | 'down';

// ---------- Open strings ----------
// Not strict enums: the backend may send other values. The known values are listed so
// both sides use the same spelling; `(string & {})` keeps autocomplete without rejecting others.

type OpenString<Known extends string> = Known | (string & {});

/** Official wording from the quarterly rating: namunali ≥ 90, yaxshi 70–89, qoniqarli 50–69, qoniqarsiz ≤ 49. */
export type Rating = OpenString<'namunali' | 'yaxshi' | 'qoniqarli' | 'qoniqarsiz'>;

export type FactKey = OpenString<
  | 'registry'
  | 'license'
  | 'rating'
  | 'company_age'
  | 'sponsor_list'
  | 'payee'
  | 'contract_registration'
>;

/**
 * Under ZRU-501 as amended by ZRU-1095 (11.11.2025) a licensed agency may charge, but only under a
 * contract registered in "Xorijda ish", paid into a bank deposit. The red signal is payment outside
 * that path (`payment_outside_deposit`, `contract_not_registered`), not the fee itself.
 */
export const FLAG_CODES = [
  'payment_outside_deposit',
  'contract_not_registered',
  'not_in_registry',
  'license_revoked',
  'eps_paid_selection',
  'sponsor_not_listed',
  'linked_to_revoked',
  'price_above_official',
  'payee_in_complaints',
  'tourist_visa',
  'no_contract',
  'low_rating',
  'young_company',
  'time_pressure',
  'free_ticket',
  'personal_card',
  'trap_country',
] as const;

/** The contract's `flag.code` list, in the contract's order (/method renders it from here). */
export type KnownFlagCode = (typeof FLAG_CODES)[number];
export type FlagCode = OpenString<KnownFlagCode>;

export type DatasetName =
  'agencies' | 'revocations' | 'ratings' | 'consulates' | 'honest_prices' | 'j1_sponsors';

export type DatasetFormat = 'json' | 'csv';

// ---------- Shared shapes ----------

/** Dates are ISO 8601 strings, e.g. "2026-12-19". */
export type IsoDate = string;
/** Date-times are ISO 8601 strings, e.g. "2026-12-19T17:05:00+05:00". */
export type IsoDateTime = string;

export interface Money {
  amount: number;
  currency: string;
}

export interface Source {
  title: string;
  url: string;
}

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
  };
}

// ---------- POST /check, GET /checks/{id} ----------

interface CheckRequestBase {
  source: ClientSource;
}

/** Exactly one of text / file / url. `lang` is added by the client. */
export type CheckRequest = CheckRequestBase &
  (
    | { text: string; file?: never; url?: never }
    | { file: Blob; text?: never; url?: never }
    | { url: string; text?: never; file?: never }
  );

export interface CheckCountry {
  code: string;
  name: string;
}

export interface Risk {
  level: RiskLevel;
  title: string;
  summary: string;
}

export interface Extracted {
  agency_name: string | null;
  phones: string[];
  /** Always masked by the backend. */
  cards: string[];
  amount: Money | null;
  payment_method: PaymentMethod | null;
  visa_type: VisaType | null;
  /** Sponsor name as written in the ad. */
  sponsor: string | null;
}

export interface Fact {
  key: FactKey;
  status: FactStatus;
  text: string;
  source: Source;
  as_of: IsoDate;
}

/** CheckResult.law is null when the law does not apply; when present, applies is always true. */
export interface Law {
  applies: true;
  article: string;
  text: string;
  source: Source;
}

export interface HonestPriceItem {
  label: string;
  amount: Money;
  refundable: boolean;
}

export interface HonestPrice {
  text: string;
  /** Empty when the price is "per contract" (labor migration, Work and Travel Europe). */
  items: HonestPriceItem[];
  asked: Money | null;
  source: Source;
}

export interface Flag {
  code: FlagCode;
  weight: FlagWeight;
  text: string;
  source: Source | null;
}

export interface CountryWarning {
  text: string;
  source: Source;
}

export interface Alternative {
  type: AlternativeType;
  id: string | null;
  name: string;
  rating: Rating | null;
  phone: string | null;
  url: string | null;
}

export interface Payee {
  seen_count: number;
  text: string;
}

export interface CheckHelp {
  hotline: string;
  mrc_url: string;
}

export interface CheckResult {
  id: string;
  created_at: IsoDateTime;
  segment: Segment;
  country: CheckCountry | null;
  risk: Risk;
  extracted: Extracted;
  facts: Fact[];
  /** Null when the law does not apply (e.g. Work and Travel) and when risk.level is unknown. */
  law: Law | null;
  /** Null when risk.level is unknown. */
  honest_price: HonestPrice | null;
  flags: Flag[];
  country_warning: CountryWarning | null;
  alternatives: Alternative[];
  payee: Payee | null;
  graph: Graph | null;
  help: CheckHelp;
  data_as_of: IsoDate;
  disclaimer: string;
}

// ---------- Agencies ----------

export interface AgencyBase {
  id: string;
  name: string;
  license_no: string;
  status: AgencyStatus;
  rating: Rating | null;
  address: string;
  phone: string;
  /** ISO 3166-1 alpha-2 codes. */
  countries: string[];
}

/** Item of GET /agencies?q=&limit= */
export interface AgencySearchItem extends AgencyBase {
  match_score: number;
}

export interface Revocation {
  date: IsoDate;
  reason: string;
  source: Source;
}

/** GET /agencies/{id}: same fields as search, without match_score. */
export interface Agency extends AgencyBase {
  revocations: Revocation[];
}

export interface AgencySearchParams {
  q: string;
  limit?: number;
}

// ---------- Graph ----------

export interface GraphNode {
  id: string;
  type: GraphNodeType;
  label: string;
  /** Agency status for `agency` nodes, null otherwise. */
  status: AgencyStatus | null;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: GraphEdgeType;
}

export interface Graph {
  is_demo: boolean;
  nodes: GraphNode[];
  edges: GraphEdge[];
  explanation: string;
}

// ---------- Countries ----------

export interface Embassy {
  name: string;
  address: string;
  phone: string;
  url: string;
}

export interface Mrc {
  name: string;
  url: string;
}

/**
 * Where to turn when the country has no Uzbek mission: the mission whose consular district covers
 * it (`via_country`), otherwise the MFA hotline (`via_country` null).
 */
export interface ConsularFallback {
  text: string;
  via_country: string | null;
  phone: string;
  url: string;
}

export interface CountryCard {
  code: string;
  name: string;
  /** Null for countries with no Uzbek mission; then `fallback` is set. */
  embassy: Embassy | null;
  /** Set only when `embassy` is null. */
  fallback: ConsularFallback | null;
  consular_district: string[];
  hotline: string;
  mrc: Mrc;
  rules: string[];
  warnings: string[];
}

// ---------- Payee ----------

export interface PayeeCheckRequest {
  value: string;
  type: PayeeType;
}

export interface PayeeCheckResponse {
  masked: string;
  seen_count: number;
  risk_level: RiskLevel;
  text: string;
}

// ---------- Trips (auth) ----------

export interface TripCreateRequest {
  country_code: string;
  segment: Segment;
  check_id?: string;
  visa_expires_on: IsoDate;
  contract_ends_on: IsoDate;
}

export interface Trip {
  id: string;
  country_code: string;
  segment: Segment;
  /** Optional on create, so it may be absent or null on the trip. */
  check_id?: string | null;
  visa_expires_on: IsoDate;
  contract_ends_on: IsoDate;
  status: TripStatus;
}

// ---------- Family shield (auth) ----------

export interface FamilyInvite {
  deep_link: string;
  expires_at: IsoDateTime;
}

export interface FamilyMember {
  id: string;
  first_name: string;
  linked_at: IsoDateTime;
}

export interface FamilyMe {
  members: FamilyMember[];
}

export interface FamilyShareRequest {
  check_id: string;
}

export interface FamilyShareResponse {
  sent_to: number;
}

// ---------- Help (auth) ----------

export interface HelpRequest {
  country_code: string;
  lat: number | null;
  lon: number | null;
  message: string | null;
}

export interface HelpResponse {
  notified: number;
  country: CountryCard;
  steps: string[];
}

// ---------- Landing / open data / meta ----------

export interface Stats {
  ads_checked: number;
  ads_asking_money: number;
  /** Non-demo checks whose risk.level is red. */
  ads_serious_risk: number;
  /** Checks whose agency is not in the registry or that name no agency. */
  ads_unlicensed: number;
  agencies_in_registry: number;
  revoked_licenses: number;
  data_as_of: IsoDate;
}

export interface Dataset {
  name: DatasetName;
  title: string;
  rows: number;
  updated_at: IsoDate;
  formats: DatasetFormat[];
  /** Relative to the API host, e.g. "/api/v1/datasets/agencies". */
  url: string;
}

export interface Meta {
  version: string;
  data_as_of: IsoDate;
  llm: ServiceStatus;
  ocr: ServiceStatus;
}

// ---------- Evidence (proposal, see API_CONTRACT.md "GET /evidence") ----------

/** How an agency named in an ad stands: in the licence registry, the state Migration Agency, or neither. */
export type EvidenceAgencyStatus = 'registry' | 'state' | 'not_found' | 'left_registry';

export interface EvidenceAgency {
  /** Shown as is for registry and state agencies; masked ("EURO_G•••••") otherwise. */
  name: string;
  status: EvidenceAgencyStatus;
  masked: boolean;
}

export interface EvidenceFlag {
  code: FlagCode;
  weight: FlagWeight;
}

export type EvidenceChannelKind = 'state' | 'licensed' | 'unlicensed' | 'mixed';

export interface EvidenceChannel extends Record<RiskLevel, number> {
  /** Telegram handle; masked when the channel carries the name of an unlisted agency. */
  channel: string;
  masked: boolean;
  kind: EvidenceChannelKind;
  ads: number;
  /** 0..1 */
  red_high_share: number;
}

export interface EvidenceShared {
  kind: 'phone' | 'card';
  /** "+998 •• ••• •• 11" / "8600 •••• •••• 4417" */
  masked: string;
  ads: number;
  channels: string[];
  agency: EvidenceAgency | null;
  /** How many different agencies the ads name. */
  agencies: number;
  levels: Partial<Record<RiskLevel, number>>;
}

export interface EvidenceSample {
  id: string;
  /** Masked, at most ~200 characters. */
  excerpt: string;
  channel: string;
  date: IsoDate;
  verdict: RiskLevel;
  flags: EvidenceFlag[];
  agency: EvidenceAgency | null;
  /** Null when the ad's agency is masked: the post would name it. */
  source_url: string | null;
}

export type EvidenceNoteKey = 'agency' | 'no_prepayment_claim' | 'payment_upfront' | 'phone';

export interface EvidenceNote {
  key: EvidenceNoteKey;
  /** Character offsets into `EvidenceHero.text` (UTF-16, as JavaScript counts). */
  start: number;
  end: number;
  status?: EvidenceAgencyStatus;
  /** For `phone`: other ads in the base with the same number. */
  other_ads?: number;
}

export interface EvidenceHero {
  id: string;
  text: string;
  channel: string;
  date: IsoDate;
  agency: EvidenceAgency | null;
  verdict: RiskLevel;
  flags: EvidenceFlag[];
  notes: EvidenceNote[];
  /** What extraction read from this ad, masked. */
  extracted: {
    source: 'llm' | 'regex';
    agency_name: string | null;
    phones: string[];
    cards: string[];
    country_code: string | null;
    amount: number | null;
    currency: string | null;
    asks_money: boolean;
  };
  source_url: string | null;
}

export interface EvidenceLawCase extends Omit<EvidenceHero, 'notes' | 'extracted'> {
  highlight: { start: number; end: number };
}

export type EvidenceField = 'agency_name' | 'phone' | 'card' | 'country' | 'price';

export interface EvidenceCoverage {
  field: EvidenceField;
  ads: number;
  share: number;
}

export interface EvidenceRecall {
  labelled: number;
  matched: number;
  share: number;
}

export interface EvidenceAgreement {
  ads: number;
  same_level: number;
  share: number;
  regex_levels: Record<RiskLevel, number>;
  pairs: { llm: RiskLevel; regex: RiskLevel; ads: number }[];
}

export type EvidenceLimitationKey =
  | 'llm_failed'
  | 'regex_no_names'
  | 'price_missing'
  | 'no_cards'
  | 'unknown_verdict'
  | 'eps_misread'
  | 'few_channels';

export interface EvidenceLimitation {
  key: EvidenceLimitationKey;
  ads?: number;
  of?: number;
  channels?: number;
}

export interface EvidenceRule {
  code: FlagCode;
  weights: FlagWeight[];
  source: Source | null;
}

export interface Evidence {
  generated_at: IsoDate;
  data_as_of: IsoDate;
  extraction: {
    /** "llm" when at least one ad was read by the LLM; "regex" when only the fallback ran. */
    path: 'llm' | 'regex';
    model: string | null;
    llm_ads: number;
    regex_ads: number;
  };
  /** Repo files and code the numbers come from. */
  files: Record<string, string>;
  totals: {
    ads_checked: number;
    channels: number;
    date_from: IsoDate;
    date_to: IsoDate;
    agencies_named: number;
    agencies_in_registry: number;
    agencies_state: number;
    agencies_not_found: number;
    ads_without_agency: number;
    ads_naming_registry_agency: number;
    ads_naming_unlisted_agency: number;
    ads_naming_state: number;
    ads_unlicensed: number;
    ads_with_phone: number;
    ads_with_card: number;
  };
  verdicts: Record<RiskLevel, number>;
  flags: (EvidenceFlag & { count: number })[];
  channels: EvidenceChannel[];
  shared: EvidenceShared[];
  samples: EvidenceSample[];
  hero: EvidenceHero | null;
  /** The real ad shown beside the law sheet; `highlight` marks the payment terms. */
  law_case: EvidenceLawCase | null;
  /** Sizes of the datasets every check is compared against. */
  sources: {
    registry_agencies: number;
    registry_ever: number;
    revocation_records: number;
    revocation_agencies: number;
    revocations_terminated: number;
    revocations_suspended: number;
    agencies_revoked_status: number;
    j1_sponsors: number;
    ratings: number;
    country_warnings: number;
  };
  model: {
    coverage: EvidenceCoverage[];
    regex_coverage: EvidenceCoverage[] | null;
    agency_recall: EvidenceRecall;
    phone_recall: EvidenceRecall;
    agreement: EvidenceAgreement | null;
    fp_fixes: {
      commit: string;
      fixes: ('state_program' | 'foreign_employer' | 'self_match')[];
    } | null;
    limitations: EvidenceLimitation[];
  };
  rules: EvidenceRule[];
}
