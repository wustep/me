/**
 * Sets one long run of words into slots of any width.
 *
 * A greedy setter fills each slot and moves on, which leaves gaps beside an
 * object and lets one changed line re-break everything under it. This one
 * weighs the whole passage at once (Knuth and Plass's total fit), so every
 * slot is justified against its outline with the least visible stretch, and
 * it charges a little for each run that differs from the last setting. That
 * is what keeps words from flickering between lines, and what stops a nudge
 * at the top from disturbing the bottom of the page.
 */

export type Words = {
  count: number
  /** Advance width of each word, in px. */
  width: Float64Array
  /** Natural space after each word. */
  space: Float64Array
  /** Empty space before the ink of a word that starts a slot. */
  bearing: Float64Array
  /** How far the end of a word may hang out of its slot (points, commas). */
  hang: Float64Array
  /** 1 where the passage must not break after the word. */
  tied: Uint8Array
  /** Extra cost of ending a slot on this word (a lone “I” or “a”). */
  weak: Float64Array
}

/** Free stretches of the page, in reading order. */
type Slots = {
  count: number
  line: Int16Array
  left: Float64Array
  right: Float64Array
  /** How much each side faces an object: 0 at the page's own margin, 1 well
   *  clear of it. */
  leftFace: Float64Array
  rightFace: Float64Array
}

/** Which words went where. `first[m] === last[m]` is an empty slot. */
export type Setting = {
  count: number
  line: Int16Array
  left: Float64Array
  right: Float64Array
  first: Int16Array
  last: Int16Array
  /** Room kept free before the first word, where a line can't be filled. */
  indent: Float64Array
  /** Factor on the natural spaces in the slot. */
  gap: Float64Array
  /** Factor on the letters' width, within what the eye forgives. */
  scale: Float64Array
  /** Settings since the slot last got other words, up to HOLD. */
  age: Uint8Array
  /** Total cost, for comparing arrangements. */
  cost: number
  /** Lines used. */
  lines: number
}

export const MAX_SLOTS = 220

export function createSlots(): Slots {
  return {
    count: 0,
    line: new Int16Array(MAX_SLOTS),
    left: new Float64Array(MAX_SLOTS),
    right: new Float64Array(MAX_SLOTS),
    leftFace: new Float64Array(MAX_SLOTS),
    rightFace: new Float64Array(MAX_SLOTS)
  }
}

export function createSetting(): Setting {
  return {
    count: 0,
    line: new Int16Array(MAX_SLOTS),
    left: new Float64Array(MAX_SLOTS),
    right: new Float64Array(MAX_SLOTS),
    first: new Int16Array(MAX_SLOTS),
    last: new Int16Array(MAX_SLOTS),
    indent: new Float64Array(MAX_SLOTS),
    gap: new Float64Array(MAX_SLOTS),
    scale: new Float64Array(MAX_SLOTS),
    age: new Uint8Array(MAX_SLOTS),
    cost: 0,
    lines: 0
  }
}

// One step of stretch or squeeze: what a careful setter would allow without
// thinking twice. Cost grows with the cube of the steps taken.
const SPACE_STRETCH = 0.3
const SPACE_SQUEEZE = 0.26
const SCALE_STRETCH = 0.018
const SCALE_SQUEEZE = 0.02
/** Past this a line is not filled. Wider spaces would open rivers. */
const MOST_STEPS = 1
/** Steps of stretch in a line left well short, and further steps to ease down
 *  to it. */
const RAGGED = 0.3
const RELEASE = 1.5

/**
 * How far to stretch a slot that needs `steps` to be filled. There is no point
 * in wide spaces where the line falls short anyway, so past the limit they go
 * back to nearly their natural width, by degrees, or the words would jump.
 */
function stretchFor(steps: number) {
  if (steps <= MOST_STEPS) return steps
  const t = Math.min(1, (steps - MOST_STEPS) / RELEASE)
  return MOST_STEPS - (MOST_STEPS - RAGGED) * t * t * (3 - 2 * t)
}

/**
 * Leaving a slot empty. A sliver beside an object passes for white space, and
 * is better than one word stranded in it; anything wider is a hole.
 */
const priceOfHole = (ems: number) => 8 + 3 * ems ** 2.2

/**
 * Falling short of the end of a slot. Next to an object that only looks like a
 * little more air, and least of all when it is shared between two; at the edge
 * of the page it is a dent.
 */
function priceOfRest(ems: number, left: number, right: number) {
  const faces = Math.max(left, right)
  const both = Math.min(left, right)
  return ems * (14 - 12 * faces) + ems * ems * (6 + 4 * faces - 5 * both)
}

/** The part of what is left over that goes before the words. */
const shareBefore = (left: number, right: number) => left * (1 - right / 2)

/** One word alone in a slot, which reads as stranded. */
const ALONE = 5

/**
 * A slot that has just got other words is slow to change again, or a line on
 * the edge between two settings would flicker from one to the other.
 */
const HOLD = 16
const HOLD_FACTOR = 2.5

const FAR = 1e12

type TypesetOptions = {
  em: number
  /** Cost of each run that differs from `previous`. 0 sets from scratch. */
  inertia: number
  /** How much more it costs where the slot itself is as it was. */
  calm: number
  /** Steps of squeeze allowed. One is tight, a little more can save a change. */
  squeeze: number
}

export function createTypesetter(words: Words) {
  const n = words.count
  const stride = n + 1
  const widthTo = new Float64Array(stride)
  const spaceTo = new Float64Array(stride)
  for (let i = 0; i < n; i++) {
    widthTo[i + 1] = widthTo[i]! + words.width[i]!
    spaceTo[i + 1] = spaceTo[i]! + words.space[i]!
  }

  const cost = new Float64Array((MAX_SLOTS + 1) * stride)
  const from = new Int16Array((MAX_SLOTS + 1) * stride)
  // The run the previous setting had in the place of each slot, and what it
  // costs to have another one there now.
  const lastFirst = new Int16Array(MAX_SLOTS)
  const lastLast = new Int16Array(MAX_SLOTS)
  const change = new Float64Array(MAX_SLOTS)
  const lastAge = new Uint8Array(MAX_SLOTS)

  function matchPrevious(
    slots: Slots,
    previous: Setting | null,
    inertia: number,
    calm: number
  ) {
    let p = 0
    for (let m = 0; m < slots.count; m++) {
      lastFirst[m] = -1
      lastLast[m] = -1
      change[m] = 0
      lastAge[m] = HOLD
      if (!previous) continue
      const line = slots.line[m]!
      while (p < previous.count && previous.line[p]! < line) p++
      let most = 0
      for (let q = p; q < previous.count && line === previous.line[q]; q++) {
        const left = Math.abs(slots.left[m]! - previous.left[q]!)
        const right = Math.abs(slots.right[m]! - previous.right[q]!)
        const overlap =
          Math.min(slots.right[m]!, previous.right[q]!) -
          Math.max(slots.left[m]!, previous.left[q]!)
        if (overlap > most) {
          most = overlap
          lastFirst[m] = previous.first[q]!
          lastLast[m] = previous.last[q]!
          lastAge[m] = previous.age[q]!
          const recent = 1 - lastAge[m]! / HOLD
          change[m] =
            inertia * (left + right < 1 ? calm : 1) * (1 + HOLD_FACTOR * recent)
        }
      }
    }
  }

  function typeset(
    slots: Slots,
    previous: Setting | null,
    out: Setting,
    { em, inertia, calm, squeeze }: TypesetOptions
  ) {
    matchPrevious(slots, inertia > 0 ? previous : null, inertia, calm)

    const total = slots.count
    cost.fill(FAR, 0, (total + 1) * stride)
    cost[0] = 0
    let lo = 0
    let hi = 0
    let endCost = FAR
    let endSlot = -1

    for (let m = 0; m < total; m++) {
      const row = m * stride
      const next = row + stride
      const room = slots.right[m]! - slots.left[m]!
      const wasFirst = lastFirst[m]!
      const wasLast = lastLast[m]!
      const differs = change[m]!
      const hole = priceOfHole(room / em)
      const leftFace = slots.leftFace[m]!
      const rightFace = slots.rightFace[m]!
      let nextLo = stride
      let nextHi = 0
      for (let i = lo; i <= hi; i++) {
        const base = cost[row + i]!
        if (base >= FAR) continue

        if (i === n) {
          // Everything is set; the remaining slots stay empty for free.
          if (base < endCost) {
            endCost = base
            endSlot = m
          }
          continue
        }

        const wasEmpty = wasFirst === wasLast
        const empty = base + hole + (wasEmpty ? 0 : differs)
        if (empty < cost[next + i]!) {
          cost[next + i] = empty
          from[next + i] = i
          if (i < nextLo) nextLo = i
          if (i > nextHi) nextHi = i
        }

        for (let k = i + 1; k <= n; k++) {
          const letters = widthTo[k]! - widthTo[i]!
          const spaces = spaceTo[k - 1]! - spaceTo[i]!
          const slack =
            room - (letters + spaces - words.bearing[i]! - words.hang[k - 1]!)
          let price: number
          if (slack < 0) {
            const step = spaces * SPACE_SQUEEZE + letters * SCALE_SQUEEZE
            const steps = -slack / step
            if (steps > squeeze) break
            price = steps * steps * steps * 1.15
          } else if (k === n) {
            // The passage may end anywhere on its last line.
            price = 0
          } else {
            const step = spaces * SPACE_STRETCH + letters * SCALE_STRETCH
            const steps = slack / step
            if (steps <= MOST_STEPS) price = steps * steps * steps
            else {
              const rest = (slack - step * MOST_STEPS) / em
              price = MOST_STEPS + priceOfRest(rest, leftFace, rightFace)
            }
          }
          if (words.tied[k - 1]) continue
          price += words.weak[k - 1]!
          if (k === i + 1 && k !== n) price += ALONE
          if (i !== wasFirst || k !== wasLast) price += differs

          const sum = base + price
          if (sum < cost[next + k]!) {
            cost[next + k] = sum
            from[next + k] = i
            if (k < nextLo) nextLo = k
            if (k > nextHi) nextHi = k
          }
        }
      }
      if (nextLo > nextHi) break
      lo = nextLo
      hi = nextHi
    }
    const tail = total * stride + n
    if (cost[tail]! < endCost) {
      endCost = cost[tail]!
      endSlot = total
    }

    out.count = 0
    out.lines = 0
    out.cost = endCost
    if (endSlot < 0) return out

    out.count = endSlot
    let k = n
    for (let m = endSlot - 1; m >= 0; m--) {
      const i = from[(m + 1) * stride + k]!
      out.line[m] = slots.line[m]!
      out.left[m] = slots.left[m]!
      out.right[m] = slots.right[m]!
      out.first[m] = i
      out.last[m] = k
      out.indent[m] = 0
      out.gap[m] = 1
      out.scale[m] = 1
      if (lastFirst[m] === -1) out.age[m] = HOLD
      else if (i !== lastFirst[m] || k !== lastLast[m]) out.age[m] = 0
      else out.age[m] = Math.min(HOLD, lastAge[m]! + 1)
      if (k > i) {
        out.lines = Math.max(out.lines, slots.line[m]! + 1)
        const letters = widthTo[k]! - widthTo[i]!
        const spaces = spaceTo[k - 1]! - spaceTo[i]!
        const slack =
          slots.right[m]! -
          slots.left[m]! -
          (letters + spaces - words.bearing[i]! - words.hang[k - 1]!)
        if (slack < 0) {
          const steps =
            -slack / (spaces * SPACE_SQUEEZE + letters * SCALE_SQUEEZE)
          out.gap[m] = 1 - steps * SPACE_SQUEEZE
          out.scale[m] = 1 - steps * SCALE_SQUEEZE
        } else if (k < n) {
          const step = spaces * SPACE_STRETCH + letters * SCALE_STRETCH
          const steps = stretchFor(slack / step)
          out.gap[m] = 1 + steps * SPACE_STRETCH
          out.scale[m] = 1 + steps * SCALE_STRETCH
          out.indent[m] =
            (slack - steps * step) *
            shareBefore(slots.leftFace[m]!, slots.rightFace[m]!)
        }
      }
      k = i
    }
    return out
  }

  return typeset
}
