/**
 * Turns an object's outline into the stretch of each text line it covers.
 *
 * The outline is a closed polygon around the object's centre. Whenever the
 * object moves it is swept once into rows a few pixels tall, keeping the
 * leftmost and rightmost point of each. A text line then asks for its share,
 * grown by the same margin in every direction, so the words follow the true
 * contour at an even distance.
 */

const MAX_ROWS = 512

export type Extent = {
  left: Float64Array
  right: Float64Array
  /** y of the first row's centre. */
  top: number
  /** Height of a row. */
  step: number
  rows: number
  /** Where the outline itself begins and ends, between two rows. */
  from: number
  to: number
}

export function createExtent(): Extent {
  return {
    left: new Float64Array(MAX_ROWS),
    right: new Float64Array(MAX_ROWS),
    top: 0,
    step: 4,
    rows: 0,
    from: 0,
    to: 0
  }
}

/** Sweep `points` (x, y pairs around the centre, in units of `size`). */
export function sweep(
  out: Extent,
  points: readonly number[],
  size: number,
  x: number,
  y: number,
  angle: number,
  step: number
) {
  const cos = Math.cos(angle) * size
  const sin = Math.sin(angle) * size
  const count = points.length / 2

  let top = Infinity
  let bottom = -Infinity
  for (let i = 0; i < count; i++) {
    const py = y + points[i * 2]! * sin + points[i * 2 + 1]! * cos
    if (py < top) top = py
    if (py > bottom) bottom = py
  }
  // Rows sit on a fixed lattice, so a still object always sweeps the same.
  const firstRow = Math.floor(top / step)
  const rows = Math.min(MAX_ROWS, Math.ceil(bottom / step) - firstRow + 1)
  out.top = firstRow * step
  out.step = step
  out.rows = rows
  out.from = top
  out.to = bottom
  const { left, right } = out
  left.fill(Infinity, 0, rows)
  right.fill(-Infinity, 0, rows)

  let ax = points[(count - 1) * 2]!
  let ay = points[(count - 1) * 2 + 1]!
  let x0 = x + ax * cos - ay * sin
  let y0 = y + ax * sin + ay * cos
  for (let i = 0; i < count; i++) {
    ax = points[i * 2]!
    ay = points[i * 2 + 1]!
    const x1 = x + ax * cos - ay * sin
    const y1 = y + ax * sin + ay * cos
    const r0 = (Math.min(y0, y1) - out.top) / step
    const r1 = (Math.max(y0, y1) - out.top) / step
    const rise = y1 - y0
    for (let r = Math.max(0, Math.floor(r0)); r <= r1 + 1 && r < rows; r++) {
      // Where the edge crosses this row, clamped to the edge's own ends.
      const at = Math.min(Math.max(r, r0), r1) * step + out.top
      const t = Math.abs(rise) < 1e-6 ? 0 : (at - y0) / rise
      const cx = x0 + (x1 - x0) * t
      if (cx < left[r]!) left[r] = cx
      if (cx > right[r]!) right[r] = cx
      if (Math.abs(rise) < 1e-6) {
        if (x1 < left[r]!) left[r] = x1
        if (x1 > right[r]!) right[r] = x1
      }
    }
    x0 = x1
    y0 = y1
  }
}

const span = { left: 0, right: 0, filled: 0 }

/** An outline that only grazes a line's margin, over less than this many
 *  margins, leaves the line whole. */
const GRAZE = 6

/**
 * The stretch the outline covers between `top` and `bottom`, grown by
 * `margin` all round, and how much of it the object fills on average; null
 * where it doesn't reach. The result is reused.
 */
export function coverage(
  extent: Extent,
  top: number,
  bottom: number,
  margin: number
) {
  const { step, rows } = extent
  const from = Math.max(0, Math.ceil((top - margin - extent.top) / step))
  const to = Math.min(
    rows - 1,
    Math.floor((bottom + margin - extent.top) / step)
  )
  if (from > to) return null
  let left = Infinity
  let right = -Infinity
  let inside = 0
  let filled = 0
  for (let r = from; r <= to; r++) {
    const y = Math.min(Math.max(extent.top + r * step, extent.from), extent.to)
    const away = y < top ? top - y : y > bottom ? y - bottom : 0
    if (away === 0) {
      inside++
      filled += extent.right[r]! - extent.left[r]!
    }
    const reach = Math.sqrt(Math.max(0, margin * margin - away * away))
    const l = extent.left[r]! - reach
    const w = extent.right[r]! + reach
    if (l < left) left = l
    if (w > right) right = w
  }
  if (left > right || (!inside && right - left < margin * GRAZE)) return null
  span.left = left
  span.right = right
  span.filled = (filled * step) / Math.max(step, bottom - top)
  return span
}
