/**
 * Aurora's motion system. Every animated element on Home draws its timing
 * from here, so sections share one rhythm instead of each inventing its own.
 *
 * Durations are in seconds (framer-motion's unit) and sit inside the ranges
 * the design spec sets out:
 *   micro 150-250ms · hover 200-350ms · content 400-700ms
 *   reveal 500-900ms · identity 800-1400ms · ambient 8-20s (CSS, globals.css)
 */

/** Decelerating curve for things arriving: fast start, long settle. No overshoot. */
export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
/** Gentle, symmetrical curve for things changing in place. */
export const EASE_IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
/** Quick exit, so outgoing content never competes with what replaces it. */
export const EASE_IN: [number, number, number, number] = [0.4, 0, 1, 1];

export const DURATION = {
  micro: 0.2,
  hover: 0.3,
  exit: 0.22,
  content: 0.55,
  reveal: 0.7,
  identity: 1.1,
} as const;

/** How far things travel. Small on purpose: motion should hint, not perform. */
export const DISTANCE = {
  reveal: 16,
  content: 10,
  micro: 4,
} as const;

/** Delay between siblings in a staggered sequence. */
export const STAGGER = {
  tight: 0.05,
  content: 0.08,
  identity: 0.28,
} as const;
