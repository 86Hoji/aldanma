import type { ApiErrorBody, ErrorCode } from './types';

/**
 * `network_error` is client-side only (named in the contract; the backend never sends it): the request never reached the API (offline, CORS, DNS).
 * Every other code comes from the contract.
 */
export type ApiErrorCode = ErrorCode | 'network_error';

const CONTRACT_CODES: readonly ErrorCode[] = [
  'bad_request',
  'unsupported_input',
  'ocr_failed',
  'llm_failed',
  'not_found',
  'unauthorized',
  'rate_limited',
  'internal',
];

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number | null;

  constructor(code: ApiErrorCode, message: string, status: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && (CONTRACT_CODES as readonly string[]).includes(value);
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false;
  const inner = (value as { error: unknown }).error;
  return (
    typeof inner === 'object' &&
    inner !== null &&
    isErrorCode((inner as { code?: unknown }).code) &&
    typeof (inner as { message?: unknown }).message === 'string'
  );
}

/** Fallback when the body is not in the contract error shape (proxy errors, HTML pages…). */
export function codeFromStatus(status: number): ErrorCode {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 404) return 'not_found';
  if (status === 429) return 'rate_limited';
  if (status === 413 || status === 415) return 'unsupported_input';
  if (status >= 400 && status < 500) return 'bad_request';
  return 'internal';
}

/** Normalises anything thrown by a query into an ApiError. */
export function toApiError(error: unknown): ApiError {
  if (isApiError(error)) return error;
  if (error instanceof Error) return new ApiError('internal', error.message);
  return new ApiError('internal', String(error));
}
