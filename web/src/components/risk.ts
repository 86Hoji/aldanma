/**
 * The ONLY place that maps risk.level / flag.weight / fact.status to colour,
 * icon and label. The backend never sends colours (contract: "General rules").
 *
 * Class strings are written out in full so Tailwind can see them.
 * Icons are lucide (https://lucide.dev): `icon` is the name, RISK_ICON maps it to the component.
 *
 * Each level has three shades (tokens.css): the colour, a light tint and a dark ink of the same
 * hue. Text always uses the ink (AA on white and on the tint); the colour itself is for icons,
 * dots and bars only, because high and medium are under 4.5:1 on white. No glow anywhere.
 */
import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CircleMinus,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import type { AgencyStatus, FactStatus, FlagWeight, RiskLevel } from '@/api/types';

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

export const RISK_ICON: Record<RiskIconName, LucideIcon> = {
  'shield-x': ShieldX,
  'shield-alert': ShieldAlert,
  'triangle-alert': TriangleAlert,
  'circle-alert': CircleAlert,
  'shield-check': ShieldCheck,
  'circle-check': CircleCheck,
  'circle-help': CircleHelp,
  'circle-minus': CircleMinus,
};

export interface RiskMeta {
  token: RiskToken;
  /** CSS custom property, for inline styles / SVG (e.g. graph nodes). */
  cssVar: string;
  /** Text in the level's dark ink: AA on white and on the tint. */
  text: string;
  /** Icons and marks in the level's own colour (non-text, 3:1 or better). */
  icon: string;
  /** Solid fill in the level's colour: dots, bars, a top rule. Never behind text. */
  bg: string;
  /** Light tint, behind ink text (badges). */
  tint: string;
  /** Hairline in the level's colour, for badges on the tint. */
  ring: string;
  border: string;
  iconName: RiskIconName;
  /** i18next key. */
  labelKey: string;
}

type TokenMeta = Pick<
  RiskMeta,
  'token' | 'cssVar' | 'text' | 'icon' | 'bg' | 'tint' | 'ring' | 'border'
>;

const TOKENS: Record<RiskToken, TokenMeta> = {
  red: {
    token: 'red',
    cssVar: 'var(--color-risk-red)',
    text: 'text-risk-red-ink',
    icon: 'text-risk-red',
    bg: 'bg-risk-red',
    tint: 'bg-risk-red-tint',
    ring: 'ring-risk-red/30',
    border: 'border-risk-red',
  },
  high: {
    token: 'high',
    cssVar: 'var(--color-risk-high)',
    text: 'text-risk-high-ink',
    icon: 'text-risk-high',
    bg: 'bg-risk-high',
    tint: 'bg-risk-high-tint',
    ring: 'ring-risk-high/30',
    border: 'border-risk-high',
  },
  medium: {
    token: 'medium',
    cssVar: 'var(--color-risk-medium)',
    text: 'text-risk-medium-ink',
    icon: 'text-risk-medium',
    bg: 'bg-risk-medium',
    tint: 'bg-risk-medium-tint',
    ring: 'ring-risk-medium/30',
    border: 'border-risk-medium',
  },
  warning: {
    token: 'warning',
    cssVar: 'var(--color-risk-warning)',
    text: 'text-risk-warning-ink',
    icon: 'text-risk-warning',
    bg: 'bg-risk-warning',
    tint: 'bg-risk-warning-tint',
    ring: 'ring-risk-warning/30',
    border: 'border-risk-warning',
  },
  green: {
    token: 'green',
    cssVar: 'var(--color-risk-green)',
    text: 'text-risk-green-ink',
    icon: 'text-risk-green',
    bg: 'bg-risk-green',
    tint: 'bg-risk-green-tint',
    ring: 'ring-risk-green/30',
    border: 'border-risk-green',
  },
  unknown: {
    token: 'unknown',
    cssVar: 'var(--color-risk-unknown)',
    text: 'text-risk-unknown-ink',
    icon: 'text-risk-unknown',
    bg: 'bg-risk-unknown',
    tint: 'bg-risk-unknown-tint',
    ring: 'ring-risk-unknown/30',
    border: 'border-risk-unknown',
  },
};

/**
 * Each level has its own label (i18n `risk.*`), so two verdicts never read the same:
 * red "Jiddiy xavf" · high "Yuqori xavf" · medium "Oʻrtacha xavf" ·
 * green "Jiddiy belgi topilmadi" · unknown "Aniqlanmadi" (uz; ru in ru.json).
 */
export const RISK_LEVEL: Record<RiskLevel, RiskMeta> = {
  red: { ...TOKENS.red, iconName: 'shield-x', labelKey: 'risk.red' },
  high: { ...TOKENS.high, iconName: 'shield-alert', labelKey: 'risk.high' },
  medium: { ...TOKENS.medium, iconName: 'triangle-alert', labelKey: 'risk.medium' },
  green: { ...TOKENS.green, iconName: 'shield-check', labelKey: 'risk.green' },
  unknown: { ...TOKENS.unknown, iconName: 'circle-help', labelKey: 'risk.unknown' },
};

export const FLAG_WEIGHT: Record<FlagWeight, RiskMeta> = {
  red: { ...TOKENS.red, iconName: 'shield-x', labelKey: 'flag.red' },
  high: { ...TOKENS.high, iconName: 'shield-alert', labelKey: 'flag.high' },
  medium: { ...TOKENS.medium, iconName: 'triangle-alert', labelKey: 'flag.medium' },
  warning: { ...TOKENS.warning, iconName: 'circle-alert', labelKey: 'flag.warning' },
};

export const FACT_STATUS: Record<FactStatus, RiskMeta> = {
  ok: { ...TOKENS.green, iconName: 'circle-check', labelKey: 'fact.ok' },
  bad: { ...TOKENS.red, iconName: 'shield-x', labelKey: 'fact.bad' },
  missing: { ...TOKENS.medium, iconName: 'circle-minus', labelKey: 'fact.missing' },
  unknown: { ...TOKENS.unknown, iconName: 'circle-help', labelKey: 'fact.unknown' },
};

/**
 * Agency status in the link graph and agency rows. Active stays neutral on purpose: being in the
 * registry is not a "safe" verdict, so it never takes the green.
 */
export const AGENCY_STATUS: Record<AgencyStatus, RiskMeta> = {
  active: { ...TOKENS.unknown, iconName: 'circle-check', labelKey: 'graphPage.status.active' },
  suspended: { ...TOKENS.high, iconName: 'shield-alert', labelKey: 'graphPage.status.suspended' },
  revoked: { ...TOKENS.red, iconName: 'shield-x', labelKey: 'graphPage.status.revoked' },
  not_found: { ...TOKENS.medium, iconName: 'circle-help', labelKey: 'graphPage.status.not_found' },
};

export const agencyStatusMeta = (status: AgencyStatus): RiskMeta => AGENCY_STATUS[status];
export const riskLevelMeta = (level: RiskLevel): RiskMeta => RISK_LEVEL[level];
export const flagWeightMeta = (weight: FlagWeight): RiskMeta => FLAG_WEIGHT[weight];
export const factStatusMeta = (status: FactStatus): RiskMeta => FACT_STATUS[status];
