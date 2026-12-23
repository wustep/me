import type { Scene } from '../engine/scene'
import { ease } from '../engine/play'

/** How far a hand presses a key, against 1 for what plays by itself. */
export const DEEP = 1.6
/** A key that's only been tapped still goes all the way down, for this long. */
const LEAST = 0.13
/** Seconds after a hand's last key until the music goes on. */
const HUSH = 2.6

/** A row of keys under a hand. */
export class Keys {
  /** How far down it has each key. */
  readonly depth = new Map<number, number>()
  /** The ones it's playing. */
  readonly down = new Set<number>()
  /** How much what plays by itself has stopped to listen, 0 to 1. */
  hush = 0
  private wait = 0

  step(
    { hand, press, t, dt }: Scene,
    row: string,
    under: (x: number, y: number) => number | undefined
  ) {
    const { depth, down } = this
    const isOver = hand.on > 0.02 && hand.over === row
    const at = isOver ? under(hand.x, hand.y) : undefined
    const last = press(row)
    const tapped =
      last && t - last.at < LEAST ? under(last.x, last.y) : undefined

    down.clear()
    if (tapped !== undefined) down.add(tapped)
    if (at !== undefined && hand.down) down.add(at)
    for (const key of [tapped, at]) {
      if (key !== undefined && !depth.has(key)) depth.set(key, 0)
    }
    for (const [key, was] of depth) {
      // Pressed, or only brushed by a hand going over.
      const to = down.has(key) ? DEEP : key === at ? 0.45 * hand.on : 0
      const now = ease(was, to, to > was ? 42 : 10, dt)
      if (now < 0.01 && to === 0) depth.delete(key)
      else depth.set(key, now)
    }
    this.wait = down.size > 0 ? HUSH : Math.max(0, this.wait - dt)
    this.hush = ease(this.hush, this.wait > 0 ? 1 : 0, 7, dt)
  }
}
