/**
 * Self-hosted fonts (@fontsource). Browsers fetch only the unicode-range subsets a page uses.
 *
 * - Fraunces (opsz + wght): headlines. Latin only.
 * - Literata (opsz + wght), Cyrillic only: Russian headlines. See ./literata-cyrillic.css.
 * - Manrope: body text, covers Uzbek Latin oʻ gʻ (U+02BB) and Cyrillic.
 * - JetBrains Mono: licence numbers, amounts, dates, registry facts.
 */
import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/fraunces/opsz-italic.css';
import './literata-cyrillic.css';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
