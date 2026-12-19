/** Base URL of the API including /api/v1. Relative values are resolved against the page origin. */
export const API_URL = (import.meta.env.VITE_API_URL ?? '/api/v1').replace(/\/+$/, '');

/** Mocks are on unless VITE_USE_MOCKS is explicitly "false". */
export const USE_MOCKS = (import.meta.env.VITE_USE_MOCKS ?? 'true').toLowerCase() !== 'false';
