export type Point = readonly [x: number, y: number]
/** A start, then the two controls and the end of each Bézier after it. */
export type Curve = readonly Point[]

/** Points along a curve, so many to each of its Béziers. */
export function sample(curve: Curve, steps: number): Point[] {
  const points: Point[] = [curve[0]!]
  for (let i = 1; i + 2 < curve.length; i += 3) {
    const [a, b, c, d] = [
      curve[i - 1]!,
      curve[i]!,
      curve[i + 1]!,
      curve[i + 2]!
    ]
    for (let k = 1; k <= steps; k++) {
      const t = k / steps
      const q = 1 - t
      const [wa, wb, wc, wd] = [q ** 3, 3 * q * q * t, 3 * q * t * t, t ** 3]
      points.push([
        wa * a[0] + wb * b[0] + wc * c[0] + wd * d[0],
        wa * a[1] + wb * b[1] + wc * c[1] + wd * d[1]
      ])
    }
  }
  return points
}
