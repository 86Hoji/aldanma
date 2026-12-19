/**
 * Self-hosted fonts (@fontsource files). Browsers fetch only the unicode-range subsets a page
 * uses, and the @font-face rules list only the subsets this site needs (./font-faces.css).
 *
 * - Onest: headings and body. One face for Latin, Cyrillic and the Uzbek ʻ ʼ (U+02BB/U+02BC,
 *   real spacing glyphs) — no per-script fallback fonts.
 * - JetBrains Mono: data only — amounts, licence numbers, dates, codes.
 */
import './font-faces.css';
