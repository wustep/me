/**
 * The skeleton all nine letters are drawn on, in drawing units. One unit is
 * the same size in every letter, so stems, bars and corners match across the
 * name whatever a letter is made of. Stems and bars are 100 thick, so an E is
 * bar, gap, bar, gap, bar: 100, 120, 100, 120, 100.
 */

/** Cap height: every letter stands on 540 and reaches 0. */
export const CAP = 540

/**
 * Two decimals. Trig can differ in the last digit between the server and the
 * browser, and React reports that as a hydration mismatch.
 */
export const r2 = (n: number) => Math.round(n * 100) / 100

export const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n))

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
