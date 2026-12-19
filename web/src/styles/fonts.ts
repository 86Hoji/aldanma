/**
 * Self-hosted fonts (@fontsource files). Browsers fetch only the unicode-range subsets a page
 * uses, and the @font-face rules list only the subsets this site needs (./font-faces.css).
 *
 * - Unbounded: display (headlines, big numbers, verdicts). One face for Latin, Cyrillic and the
 *   Uzbek ʻ ʼ (U+02BB/U+02BC, real spacing glyphs, kerned) — no per-script fallback fonts.
 * - Manrope: body text, Latin and Cyrillic. It has no ʻ ʼ glyphs: those two marks come from the
 *   system UI font in body text.
 * - JetBrains Mono: data only — amounts, licence numbers, dates, codes.
 */
import './font-faces.css';
