/**
 * Lines that follow a field of directions and keep an even distance from each
 * other, the way brush strokes fill a sky. After Jobard and Lefer, “Creating
 * Evenly-Spaced Streamlines of Arbitrary Density” (1997).
 */

import type { Sink } from './pen'

export type Field = (x: number, y: number) => readonly [number, number]

export type Stroke = { points: readonly (readonly [number, number])[] }

type Box = { x: number; y: number; w: number; h: number }

const STEP = 9

export function streamlines(
  field: Field,
  box: Box,
  gap: number,
  options: {
    shortest: number
    longest: number
    open?: (x: number, y: number) => boolean
  }
): Stroke[] {
  const { shortest, longest, open = () => true } = options
  const cols = Math.ceil(box.w / gap) + 1
  const rows = Math.ceil(box.h / gap) + 1
  // Every point laid so far, by square: x, y, and which line it belongs to.
  const squares: number[][] = Array.from({ length: cols * rows }, () => [])

  const inside = (x: number, y: number) =>
    x > box.x && y > box.y && x < box.x + box.w && y < box.y + box.h

  const clear = (x: number, y: number, room: number) => {
    const cx = Math.floor((x - box.x) / gap)
    const cy = Math.floor((y - box.y) / gap)
    for (let j = cy - 1; j <= cy + 1; j++) {
      for (let i = cx - 1; i <= cx + 1; i++) {
        if (i < 0 || j < 0 || i >= cols || j >= rows) continue
        const square = squares[j * cols + i]!
        for (let k = 0; k < square.length; k += 2) {
          const dx = square[k]! - x
          const dy = square[k + 1]! - y
          if (dx * dx + dy * dy < room * room) return false
        }
      }
    }
    return true
  }

  const walk = (x: number, y: number, way: 1 | -1, limit: number) => {
    const points: [number, number][] = []
    const lag = Math.ceil((gap * 2.4) / STEP)
    for (let i = 0; i < limit; i++) {
      const [ax, ay] = field(x, y)
      const [bx, by] = field(
        x + (ax * way * STEP) / 2,
        y + (ay * way * STEP) / 2
      )
      x += bx * way * STEP
      y += by * way * STEP
      if (!inside(x, y) || !open(x, y) || !clear(x, y, gap * 0.62)) break
      // Stop before winding back into itself.
      let own = false
      for (let j = 0; j < points.length - lag; j += 2) {
        const p = points[j]!
        if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < (gap * 0.72) ** 2) {
          own = true
          break
        }
      }
      if (own) break
      points.push([x, y])
    }
    return points
  }

  const lines: Stroke[] = []
  const seeds: [number, number][] = []
  // A loose lattice of starts, then more alongside every line that's laid.
  for (let j = 0; j < 7; j++) {
    for (let i = 0; i < 9; i++) {
      seeds.push([
        box.x + (box.w * (i + 0.5 + 0.3 * Math.sin(j * 5 + i * 3))) / 9,
        box.y + (box.h * (j + 0.5 + 0.3 * Math.sin(i * 7 + j))) / 7
      ])
    }
  }
  for (let next = 0; next < seeds.length && lines.length < 1400; next++) {
    const [x, y] = seeds[next]!
    if (!inside(x, y) || !open(x, y) || !clear(x, y, gap * 0.95)) continue
    const steps = Math.ceil(longest / STEP / 2)
    const points = [
      ...walk(x, y, -1, steps).toReversed(),
      [x, y] as [number, number],
      ...walk(x, y, 1, steps)
    ]
    if (points.length * STEP < shortest) continue
    lines.push({ points })
    for (const [i, [px, py]] of points.entries()) {
      const cx = Math.floor((px - box.x) / gap)
      const cy = Math.floor((py - box.y) / gap)
      squares[cy * cols + cx]?.push(px, py)
      if (i % 4 === 0) {
        const [ax, ay] = field(px, py)
        seeds.push(
          [px - ay * gap, py + ax * gap],
          [px + ay * gap, py - ax * gap]
        )
      }
    }
  }
  return lines
}

const corners = ({ points }: Stroke) =>
  points.filter((_, i) => i % 3 === 0 || i === points.length - 1)

/** Path data for a stroke, rounded off between every third point. */
export function strokePath(stroke: Stroke): string {
  const kept = corners(stroke)
  const first = kept[0]!
  let d = `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`
  for (let i = 1; i < kept.length - 1; i++) {
    const [x, y] = kept[i]!
    const [nx, ny] = kept[i + 1]!
    d += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + nx) / 2).toFixed(1)} ${((y + ny) / 2).toFixed(1)}`
  }
  const last = kept.at(-1)!
  return `${d}L${last[0].toFixed(1)} ${last[1].toFixed(1)}`
}

/** Points along that same path, with how far along it each one is. */
export type Trail = {
  x: Float32Array
  y: Float32Array
  far: Float32Array
  /** A circle that has all of it inside. */
  cx: number
  cy: number
  r: number
}

export function trailOf(stroke: Stroke): Trail {
  const kept = corners(stroke)
  const xs = [kept[0]![0]]
  const ys = [kept[0]![1]]
  const STEPS = 4
  for (let i = 1; i < kept.length - 1; i++) {
    const [ax, ay] = [xs.at(-1)!, ys.at(-1)!]
    const [bx, by] = kept[i]!
    const [cx, cy] = [(bx + kept[i + 1]![0]) / 2, (by + kept[i + 1]![1]) / 2]
    for (let k = 1; k <= STEPS; k++) {
      const t = k / STEPS
      const q = 1 - t
      xs.push(q * q * ax + 2 * q * t * bx + t * t * cx)
      ys.push(q * q * ay + 2 * q * t * by + t * t * cy)
    }
  }
  xs.push(kept.at(-1)![0])
  ys.push(kept.at(-1)![1])
  const far = [0]
  for (let i = 1; i < xs.length; i++)
    far.push(far[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!))
  const [l, r] = [Math.min(...xs), Math.max(...xs)]
  const [t, b] = [Math.min(...ys), Math.max(...ys)]
  return {
    x: Float32Array.from(xs),
    y: Float32Array.from(ys),
    far: Float32Array.from(far),
    cx: (l + r) / 2,
    cy: (t + b) / 2,
    r: Math.hypot(r - l, b - t) / 2
  }
}

/**
 * The part of a trail between two distances along it, with each point moved.
 * Where that tears it in two, the ends are left apart.
 */
export function bend(
  p: Sink,
  { x, y, far }: Trail,
  from: number,
  to: number,
  move: (x: number, y: number) => readonly [number, number]
) {
  let last: readonly [number, number] | undefined
  const add = (px: number, py: number) => {
    const at = move(px, py)
    if (last && Math.hypot(at[0] - last[0], at[1] - last[1]) < 30) {
      p.lineTo(at[0], at[1])
    } else p.moveTo(at[0], at[1])
    last = at
  }
  const between = (i: number, d: number) => {
    const f = (d - far[i - 1]!) / Math.max(1e-6, far[i]! - far[i - 1]!)
    add(
      x[i - 1]! + (x[i]! - x[i - 1]!) * f,
      y[i - 1]! + (y[i]! - y[i - 1]!) * f
    )
  }
  let i = 1
  while (i < far.length - 1 && far[i]! < from) i++
  between(i, from)
  for (; i < far.length && far[i]! < to; i++) add(x[i]!, y[i]!)
  if (i < far.length) between(i, to)
}
