import type { Disc } from './world'

/**
 * Finds places for the objects where the words around them set well.
 *
 * Every object has a spot chosen by eye. Near that spot there is always some
 * place, a word or half a line away, where the lines beside it come out tight
 * rather than gappy, and it is a different place at every page width. This
 * looks for it: try a small move, price the whole page, keep what is better
 * and, early on, some of what is worse (simulated annealing).
 */

export type Spot = {
  x: number
  y: number
  /** The spot chosen by eye. */
  homeX: number
  homeY: number
}

export type Composer = ReturnType<typeof createComposer>

/** How far an object may stray before it costs, in em, and what it costs. */
const LEASH = 0.6
const TUG = 6

/** Always the same draw, so a page of one width always looks the same. */
function createRandom(seed: number) {
  let s = seed
  return () => {
    s = Math.imul(s + 0x6d_2b_79_f5, 1)
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

export function createComposer({
  spots,
  price,
  em,
  tries: most
}: {
  spots: readonly Spot[]
  /** Price of the page after spot `moved` changed. */
  price: (moved: number) => number
  em: number
  tries: number
}) {
  const random = createRandom(7)

  const strayed = () => {
    let sum = 0
    for (const { x, y, homeX, homeY } of spots) {
      const far = Math.hypot(x - homeX, y - homeY) / em - LEASH
      if (far > 0) sum += far * far * TUG
    }
    return sum
  }

  for (let i = 1; i < spots.length; i++) price(i)
  let current = price(0) + strayed()
  let best = current
  let kept = spots.map(({ x, y }) => ({ x, y }))
  let tried = 0

  /** Try moves until `until` (ms on the clock). Says when it is done. */
  function work(until: number) {
    while (tried < most) {
      const heat = 1 - tried / most
      const i = Math.floor(random() * spots.length)
      const spot = spots[i]!
      const { x, y } = spot
      const reach = em * (0.05 + 0.8 * heat * heat)
      spot.x = x + (random() + random() - 1) * reach
      spot.y = y + (random() + random() - 1) * reach
      const next = price(i) + strayed()
      const worse = next - current
      if (worse <= 0 || random() < Math.exp(-worse / (0.4 + 22 * heat ** 3))) {
        current = next
        if (next < best) {
          best = next
          kept = spots.map((spot) => ({ x: spot.x, y: spot.y }))
        }
      } else {
        spot.x = x
        spot.y = y
        price(i)
      }
      tried++
      if (tried % 4 === 0 && performance.now() > until) return false
    }
    return true
  }

  return { work, best: () => kept }
}

/** Objects closer than this look like an accident. In em. */
const ELBOW_ROOM = 0.32
const CROWDING = 90

/** What it costs that object `i` is on top of another, or nearly. */
export function crowding(
  spots: readonly Spot[],
  discs: readonly (readonly Disc[])[],
  em: number
) {
  let sum = 0
  for (let i = 0; i < spots.length; i++) {
    for (let j = i + 1; j < spots.length; j++) {
      const dx = spots[j]!.x - spots[i]!.x
      const dy = spots[j]!.y - spots[i]!.y
      if (dx * dx + dy * dy > 81 * em * em) continue
      let least = Infinity
      for (const p of discs[i]!) {
        for (const q of discs[j]!) {
          const apart = Math.hypot(dx + q.x - p.x, dy + q.y - p.y) - p.r - q.r
          if (apart < least) least = apart
        }
      }
      const short = ELBOW_ROOM - least / em
      if (short > 0) sum += short * CROWDING
    }
  }
  return sum
}
