/**
 * What a hand does to the worlds, and what they remember of it. A world's
 * memory is its own wherever it's drawn, as a picture inside the last world or
 * all around you, so nothing in it jumps at the moment it takes over.
 */

/** The pointer, or a finger, as one world sees it. */
export type Hand = {
  /** In the world's own units, on the plane of its portal. */
  x: number
  y: number
  /** How much it counts, 0 to 1: it comes and goes, and lets go in a fall. */
  on: number
  /** The toy it's over, and whether it's pressing on it. */
  over?: string
  down: boolean
}

/** When something was last pressed, on the worlds' clock, and where. */
export type Press = { at: number; x: number; y: number }

export const NOBODY: Hand = { x: 1e5, y: 1e5, on: 0, down: false }

/** Towards a number, by a share of the way that's the same at any pace. */
export const ease = (now: number, to: number, rate: number, dt: number) =>
  now + (to - now) * (1 - Math.exp(-rate * dt))

/** A weight on a spring, for whatever gives and comes back. */
export class Spring {
  now = 0
  speed = 0

  constructor(
    /** How stiff it is, and how soon it's still again. */
    private readonly pull: number,
    private readonly drag: number
  ) {}

  step(to: number, dt: number): number {
    // In short steps, or a slow frame would fling it off.
    const steps = Math.ceil(dt / 0.009)
    const h = dt / Math.max(1, steps)
    for (let i = 0; i < steps; i++) {
      this.speed += ((to - this.now) * this.pull - this.speed * this.drag) * h
      this.now += this.speed * h
    }
    return this.now
  }
}

/** How long a finger that has gone still counts, in ms: time to look at it. */
const LINGER = 1100
/** A world that hasn't been drawn for this long, in seconds, starts afresh. */
const FORGET = 0.5

type Memory = { at: number; mine?: unknown }

export class Play {
  /** CSS pixels from the corner of the picture. */
  x = 0
  y = 0
  on = 0
  over: string | undefined
  down = false
  readonly presses = new Map<string, Press>()

  private here = false
  private leaving = 0
  private readonly memories = new Map<string, Memory>()

  /** The hand is at a point, and counts unless something is in front. */
  at(x: number, y: number, here: boolean) {
    this.x = x
    this.y = y
    this.here = here
  }

  /** It has gone, but for a moment longer if that was a tap. */
  leave(tapped = false) {
    this.here = false
    this.down = false
    this.over = undefined
    this.leaving = tapped ? performance.now() + LINGER : 0
  }

  press(toy: string, now: number) {
    this.over = toy
    this.presses.set(toy, { at: now, x: this.x, y: this.y })
  }

  step(dt: number) {
    const here = this.here || performance.now() < this.leaving
    this.on = ease(this.on, here ? 1 : 0, here ? 11 : 5, dt)
    if (this.on < 1e-3) this.on = 0
  }

  /** A world's memory, and when it was last looked at. */
  recall(world: string, now: number): { memory: Memory; last: number } {
    const memory = this.memories.get(world)
    if (memory && now >= memory.at && now - memory.at < FORGET) {
      const last = memory.at
      memory.at = now
      return { memory, last }
    }
    const fresh = { at: now }
    this.memories.set(world, fresh)
    return { memory: fresh, last: now }
  }
}
