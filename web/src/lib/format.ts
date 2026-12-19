/** "2026-12-18" → "18.12.2026" (same in uz and ru). */
export function formatIsoDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : iso;
}

/**
 * 1500 → "1 500", with a non-breaking space, in both uz and ru. Uzbek groups with a space too,
 * but browsers' ICU data for `uz` is uneven (Chrome gives "1,500"), so ru-RU formats both.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function formatNumber(value: number, _lang: 'uz' | 'ru' = 'uz'): string {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
    .format(value)
    .replace(/\u202f/g, '\u00a0');
}

/** "+998712005512" → "+998 71 200 55 12"; other numbers are returned as they are. */
export function formatPhone(phone: string): string {
  const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone.replace(/[\s-]/g, ''));
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone;
}
