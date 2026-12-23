import { coverage, createExtent, type Extent, sweep } from './outline'
import { createSlots, MAX_SLOTS } from './typeset'

/** The part of a line's height that has to stay clear of an object, in em. */
const INK_TOP = 0.7
const INK_BOTTOM = 0.1
/** Air around an object, and the least room worth setting words in. */
export const MARGIN = 0.2
const LEAST_RUN = 2.6
/** How far in from the margin the end of a line has to be, in em, before it
 *  counts as facing an object. */
const FACING = 0.5

export const MAX_LINES = 96

/** What an object is to the words: an outline, and how big it is in px. */
export type Shape = { outline: readonly number[]; size: number }

/** The measures of the page the words are set on, in px. */
type Format = {
  width: number
  pad: number
  em: number
  line: number
  /** Baseline of the first line. */
  baseline: number
  /** Lines on offer. */
  lines: number
  /** The top right corner, which something else already has. */
  corner: { left: number; bottom: number }
}

/** The stretch of every line that one object covers. */
type Shade = {
  extent: Extent
  /** Lines it reaches, first to last. */
  first: number
  last: number
  left: Float64Array
  right: Float64Array
  /** White it leaves inside those stretches beyond its margin, in em. */
  air: number
}

export type Sheet = ReturnType<typeof createSheet>

/** A page with objects on it, and the stretches of line left between them. */
export function createSheet(shapes: readonly Shape[], format: Format) {
  const { width, pad, em, line, baseline, lines, corner } = format
  const margin = MARGIN * em
  const slots = createSlots()
  const shades: Shade[] = shapes.map(() => ({
    extent: createExtent(),
    first: 0,
    last: -1,
    left: new Float64Array(MAX_LINES),
    right: new Float64Array(MAX_LINES),
    air: 0
  }))

  /** Put object `i` somewhere and work out what it covers there. */
  function move(i: number, x: number, y: number, angle: number) {
    const shade = shades[i]!
    const { outline, size } = shapes[i]!
    const { extent } = shade
    // Fine enough to follow a curve, coarse enough to do every frame.
    sweep(extent, outline, size, x, y, angle, em / 14)
    const bottom = extent.top + extent.rows * extent.step
    const reach = margin + INK_TOP * em
    shade.first = Math.max(
      0,
      Math.floor((extent.top - reach - baseline) / line)
    )
    shade.last = Math.min(
      lines - 1,
      Math.ceil((bottom + reach - baseline) / line)
    )
    shade.air = 0
    for (let l = shade.first; l <= shade.last; l++) {
      const at = baseline + l * line
      const top = at - INK_TOP * em
      const covered = coverage(extent, top, at + INK_BOTTOM * em, margin)
      if (!covered || covered.right <= 0 || covered.left >= width) {
        shade.left[l] = Infinity
        shade.right[l] = -Infinity
        continue
      }
      shade.left[l] = covered.left
      shade.right[l] = covered.right
      shade.air += Math.max(
        0,
        (covered.right - covered.left - 2 * margin - covered.filled) / em
      )
    }
  }

  /** Room lost in stretches too short for words, in em. */
  let white = 0

  // The covered stretches of one line, from the left.
  const from = new Float64Array(shapes.length + 1)
  const to = new Float64Array(shapes.length + 1)
  let count = 0

  function cover(left: number, right: number) {
    let at = count++
    while (at > 0 && from[at - 1]! > left) {
      from[at] = from[at - 1]!
      to[at] = to[at - 1]!
      at--
    }
    from[at] = left
    to[at] = right
  }

  const facing = (away: number) =>
    Math.min(1, Math.max(0, away / (FACING * em)))

  /** Cut the free stretches of every line. */
  function cut() {
    const least = LEAST_RUN * em
    slots.count = 0
    white = 0
    for (let l = 0; l < lines; l++) {
      count = 0
      let edge = width - pad
      if (baseline + l * line - INK_TOP * em < corner.bottom) {
        cover(corner.left, width)
        edge = corner.left
      }
      for (const shade of shades) {
        if (l < shade.first || l > shade.last) continue
        if (shade.right[l]! > shade.left[l]!) {
          cover(shade.left[l]!, shade.right[l]!)
        }
      }
      let left = pad
      for (let i = 0; i <= count; i++) {
        const end = i < count ? from[i]! : Infinity
        const right = Math.min(end, width - pad)
        if (right - left >= least && slots.count < MAX_SLOTS) {
          const m = slots.count++
          slots.line[m] = l
          slots.left[m] = left
          slots.right[m] = right
          slots.leftFace[m] = facing(left - pad)
          slots.rightFace[m] = facing(edge - right)
        } else if (right > left) white += (right - left) / em
        if (i < count) left = Math.max(left, to[i]!)
      }
    }
    return slots
  }

  return { format, shades, move, cut, white: () => white }
}
