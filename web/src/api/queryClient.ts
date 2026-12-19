import { QueryClient } from '@tanstack/react-query';
import { isApiError } from './errors';

/** Client-side failures that retrying will not fix. */
const NO_RETRY = new Set(['bad_request', 'unsupported_input', 'not_found', 'unauthorized']);

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) =>
          !(isApiError(error) && NO_RETRY.has(error.code)) && failureCount < 2,
      },
      mutations: { retry: false },
    },
  });
}
