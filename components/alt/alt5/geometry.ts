/**
 * Small drawing helpers for the marks. Everything is rounded to a hundredth
 * of a unit, so the server and the browser print the same path (raw trig can
 * differ in the last digit between engines, which React reports).
 */

export const r2 = (n: number) => Math.round(n * 100) / 100

export const range = (count: number) =>
  Array.from({ length: count }, (_, i) => i)

/** "x y" for a point at `radius` and `angle` (radians, clockwise from east). */
export function polar(cx: number, cy: number, radius: number, angle: number) {
  return `${r2(cx + radius * Math.cos(angle))} ${r2(cy + radius * Math.sin(angle))}`
}

/** A seeded PRNG (mulberry32), so a scatter is the same scatter every time. */
export function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}
