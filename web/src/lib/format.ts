/** "2026-12-18" → "18.12.2026" (same in uz and ru). */
export function formatIsoDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : iso;
}

/** 1500 → "1 500" (non-breaking space grouping in both uz and ru). */
export function formatNumber(value: number, lang: 'uz' | 'ru' = 'uz'): string {
  return new Intl.NumberFormat(lang === 'ru' ? 'ru-RU' : 'uz-Latn-UZ', {
    maximumFractionDigits: 0,
  }).format(value);
}
