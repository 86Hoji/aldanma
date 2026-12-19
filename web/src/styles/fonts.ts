/**
 * Self-hosted fonts (@fontsource files). Browsers fetch only the unicode-range subsets a page
 * uses, and the @font-face rules list only the subsets this site needs (./font-faces.css).
 *
 * - Fraunces (opsz + wght): headlines. Latin only.
 * - Literata (opsz + wght), Cyrillic only: Russian headlines. See ./literata-cyrillic.css.
 * - Manrope: body text, covers Uzbek Latin oʻ gʻ (U+02BB) and Cyrillic.
 * - JetBrains Mono: licence numbers, amounts, dates, registry facts.
 */
import './font-faces.css';
import './literata-cyrillic.css';
