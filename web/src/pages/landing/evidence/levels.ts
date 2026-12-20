import type { FlagWeight, RiskLevel } from '@/api/types';

/** Verdict levels in severity order, for bars and legends. */
export const LEVELS: RiskLevel[] = ['red', 'high', 'medium', 'green', 'unknown'];

export const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

/**
 * The i18n key for a flag's label. `not_in_registry` has two rules in the engine: with weight
 * "high" it means the ad names no agency at all, which needs its own wording.
 */
export const flagLabelKey = (code: string, weight: FlagWeight) =>
  code === 'not_in_registry' && weight === 'high'
    ? 'flagVariant.noAgencyNamed'
    : `flagCode.${code}`;
