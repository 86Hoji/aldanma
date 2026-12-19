/**
 * Motion tokens for Framer Motion. CSS durations/easings in ./tokens.css mirror these.
 *
 * Rule: every animation explains something (a scan, a split into a verdict, a count-up,
 * a route being drawn, a help notification). Animate transform and opacity only.
 */
import type { Transition, Variants } from 'framer-motion';

export const spring = {
  /** Reveals, cards settling into place. */
  gentle: { type: 'spring', stiffness: 140, damping: 22, mass: 0.9 },
  /** Buttons, toggles, press feedback. */
  snappy: { type: 'spring', stiffness: 520, damping: 32, mass: 0.7 },
  /** Pointer parallax: slow, heavy, never overshoots much. */
  drift: { type: 'spring', stiffness: 60, damping: 18, mass: 1 },
} as const satisfies Record<string, Transition>;

/** Seconds. */
export const duration = {
  instant: 0.09,
  fast: 0.16,
  base: 0.26,
  slow: 0.52,
  draw: 1.4,
} as const;

export const ease = {
  outExpo: [0.16, 1, 0.3, 1],
  standard: [0.2, 0, 0, 1],
  inOutSoft: [0.65, 0, 0.35, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

/** Reveal-on-scroll: rise a little and fade in. Use with whileInView + viewport={once}. */
export const reveal: Variants = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: spring.gentle },
};

/** Parent variant that staggers `reveal` children. */
export const staggerChildren = (stagger = 0.08, delayChildren = 0): Variants => ({
  hidden: {},
  visible: { transition: { staggerChildren: stagger, delayChildren } },
});

/**
 * Shared viewport options for reveal-once: fires as soon as the element's top passes the
 * lower tenth of the screen. Margin-based rather than a share of the element, so a block
 * taller than the screen (common once a phone stacks a section) still reveals.
 */
export const viewportOnce = { once: true, margin: '0px 0px -10% 0px' } as const;
