/**
 * The ONLY place that maps risk.level / flag.weight / fact.status to colour,
 * icon and label. The backend never sends colours (contract: "General rules").
 *
 * Class strings are written out in full so Tailwind can see them.
 * Icon names follow lucide (https://lucide.dev); the icon set is wired in a later step.
 */
import type { FactStatus, FlagWeight, RiskLevel } from '@/api/types';

export type RiskToken = 'red' | 'high' | 'medium' | 'warning' | 'green' | 'unknown';

export type RiskIconName =
  | 'shield-x'
  | 'shield-alert'
  | 'triangle-alert'
  | 'circle-alert'
  | 'shield-check'
  | 'circle-check'
  | 'circle-help'
  | 'circle-minus';

export interface RiskMeta {
  token: RiskToken;
  /** CSS custom property, for inline styles / SVG (e.g. graph nodes). */
  cssVar: string;
  text: string;
  bg: string;
  border: string;
  icon: RiskIconName;
  /** i18next key. */
  labelKey: string;
}

const TOKENS: Record<RiskToken, Pick<RiskMeta, 'token' | 'cssVar' | 'text' | 'bg' | 'border'>> = {
  red: {
    token: 'red',
    cssVar: 'var(--color-risk-red)',
    text: 'text-risk-red',
    bg: 'bg-risk-red',
    border: 'border-risk-red',
  },
  high: {
    token: 'high',
    cssVar: 'var(--color-risk-high)',
    text: 'text-risk-high',
    bg: 'bg-risk-high',
    border: 'border-risk-high',
  },
  medium: {
    token: 'medium',
    cssVar: 'var(--color-risk-medium)',
    text: 'text-risk-medium',
    bg: 'bg-risk-medium',
    border: 'border-risk-medium',
  },
  warning: {
    token: 'warning',
    cssVar: 'var(--color-risk-warning)',
    text: 'text-risk-warning',
    bg: 'bg-risk-warning',
    border: 'border-risk-warning',
  },
  green: {
    token: 'green',
    cssVar: 'var(--color-risk-green)',
    text: 'text-risk-green',
    bg: 'bg-risk-green',
    border: 'border-risk-green',
  },
  unknown: {
    token: 'unknown',
    cssVar: 'var(--color-risk-unknown)',
    text: 'text-risk-unknown',
    bg: 'bg-risk-unknown',
    border: 'border-risk-unknown',
  },
};

export const RISK_LEVEL: Record<RiskLevel, RiskMeta> = {
  red: { ...TOKENS.red, icon: 'shield-x', labelKey: 'risk.red' },
  high: { ...TOKENS.high, icon: 'shield-alert', labelKey: 'risk.high' },
  medium: { ...TOKENS.medium, icon: 'triangle-alert', labelKey: 'risk.medium' },
  green: { ...TOKENS.green, icon: 'shield-check', labelKey: 'risk.green' },
  unknown: { ...TOKENS.unknown, icon: 'circle-help', labelKey: 'risk.unknown' },
};

export const FLAG_WEIGHT: Record<FlagWeight, RiskMeta> = {
  red: { ...TOKENS.red, icon: 'shield-x', labelKey: 'flag.red' },
  high: { ...TOKENS.high, icon: 'shield-alert', labelKey: 'flag.high' },
  medium: { ...TOKENS.medium, icon: 'triangle-alert', labelKey: 'flag.medium' },
  warning: { ...TOKENS.warning, icon: 'circle-alert', labelKey: 'flag.warning' },
};

export const FACT_STATUS: Record<FactStatus, RiskMeta> = {
  ok: { ...TOKENS.green, icon: 'circle-check', labelKey: 'fact.ok' },
  bad: { ...TOKENS.red, icon: 'shield-x', labelKey: 'fact.bad' },
  missing: { ...TOKENS.medium, icon: 'circle-minus', labelKey: 'fact.missing' },
  unknown: { ...TOKENS.unknown, icon: 'circle-help', labelKey: 'fact.unknown' },
};

export const riskLevelMeta = (level: RiskLevel): RiskMeta => RISK_LEVEL[level];
export const flagWeightMeta = (weight: FlagWeight): RiskMeta => FLAG_WEIGHT[weight];
export const factStatusMeta = (status: FactStatus): RiskMeta => FACT_STATUS[status];
