/**
 * TanStack Query hooks over ./client. Screens use only these (or ./client for
 * one-off calls) and never know whether mocks are on.
 *
 * Every query key includes the current language: text in responses is localised
 * by the backend, so switching uz/ru must refetch.
 */
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getCheck,
  getCountry,
  getDatasets,
  getDemoGraph,
  getEvidence,
  getGraph,
  getMeta,
  getStats,
  postCheck,
  searchAgencies,
} from './client';
import type { ApiError } from './errors';
import type { CheckRequest, CheckResult, Lang } from './types';

function useLang(): Lang {
  const { i18n } = useTranslation();
  return i18n.resolvedLanguage === 'uz' ? 'uz' : 'ru';
}

export const queryKeys = {
  check: (lang: Lang, id: string) => ['check', lang, id] as const,
  graph: (lang: Lang, agencyId: string) => ['graph', lang, agencyId] as const,
  agencySearch: (lang: Lang, q: string, limit: number) => ['agencies', lang, q, limit] as const,
  country: (lang: Lang, iso2: string) => ['country', lang, iso2] as const,
  stats: (lang: Lang) => ['stats', lang] as const,
  datasets: (lang: Lang) => ['datasets', lang] as const,
  meta: (lang: Lang) => ['meta', lang] as const,
  evidence: () => ['evidence'] as const,
};

/** POST /check. The result is also seeded into the useCheckById cache. */
export function useCheck() {
  const lang = useLang();
  return useMutation<CheckResult, ApiError, CheckRequest>({
    mutationFn: postCheck,
    onSuccess: (result, _vars, _ctx, { client }) => {
      client.setQueryData(queryKeys.check(lang, result.id), result);
    },
  });
}

/** GET /checks/{id} */
export function useCheckById(id: string | undefined) {
  const lang = useLang();
  return useQuery<CheckResult, ApiError>({
    queryKey: queryKeys.check(lang, id ?? ''),
    queryFn: () => getCheck(id as string),
    enabled: Boolean(id),
  });
}

/** GET /graph/{agency_id}; pass "demo" for GET /graph/demo. */
export function useGraph(agencyId: string | undefined) {
  const lang = useLang();
  return useQuery({
    queryKey: queryKeys.graph(lang, agencyId ?? ''),
    queryFn: () => (agencyId === 'demo' ? getDemoGraph() : getGraph(agencyId as string)),
    enabled: Boolean(agencyId),
  });
}

/** GET /agencies?q=&limit= — disabled while q is blank; keeps old results while typing. */
export function useAgencySearch(q: string, limit = 10) {
  const lang = useLang();
  const query = q.trim();
  return useQuery({
    queryKey: queryKeys.agencySearch(lang, query, limit),
    queryFn: () => searchAgencies({ q: query, limit }),
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
  });
}

/** GET /countries/{iso2} */
export function useCountry(iso2: string | undefined) {
  const lang = useLang();
  const code = (iso2 ?? '').toUpperCase();
  return useQuery({
    queryKey: queryKeys.country(lang, code),
    queryFn: () => getCountry(code),
    enabled: code.length === 2,
  });
}

/** GET /stats */
export function useStats() {
  const lang = useLang();
  return useQuery({ queryKey: queryKeys.stats(lang), queryFn: getStats });
}

/** GET /datasets */
export function useDatasets() {
  const lang = useLang();
  return useQuery({ queryKey: queryKeys.datasets(lang), queryFn: getDatasets });
}

/** GET /meta — rarely changes, cached for 10 minutes. */
export function useMeta() {
  const lang = useLang();
  return useQuery({ queryKey: queryKeys.meta(lang), queryFn: getMeta, staleTime: 10 * 60_000 });
}

/**
 * GET /evidence (proposal) — what the engine said about the collected ads. Built offline by
 * scripts/build_evidence.py, so it is language-free and cached for the session.
 */
export function useEvidence() {
  return useQuery({ queryKey: queryKeys.evidence(), queryFn: getEvidence, staleTime: Infinity });
}
