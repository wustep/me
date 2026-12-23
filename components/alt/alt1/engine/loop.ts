import * as React from 'react'

/**
 * One animation frame for all nine letters. A toy adds its step while it is
 * moving and the step returns false when it has come to rest, so a still page
 * asks for no frames at all. (Hidden tabs get none either; the browser stops
 * calling, and `dt` is capped so nothing leaps on the way back.)
 */

/** Advance by `dt` seconds. Returns whether there is more to do. */
type Step = (dt: number) => boolean

const moving = new Set<Step>()
let frame = 0
let last = 0

/**
 * With reduced motion a spring is always where it is going, so a press still
 * changes what it should but nothing travels.
 */
let still = false
export const isStill = () => still
export function setStill(next: boolean) {
  still = next
}

function tick(now: number) {
  const dt = Math.min(0.04, Math.max(0, (now - last) / 1000))
  last = now
  for (const step of moving) if (!step(dt)) moving.delete(step)
  frame = moving.size > 0 ? requestAnimationFrame(tick) : 0
}

function wake(step: Step) {
  moving.add(step)
  if (frame) return
  last = performance.now()
  frame = requestAnimationFrame(tick)
}

/** Returns a stable `wake` for this toy's step; unmounting stops it. */
export function useLoop(step: Step) {
  const latest = React.useRef(step)
  React.useEffect(() => {
    latest.current = step
  })
  const [run] = React.useState(() => (dt: number) => latest.current(dt))
  React.useEffect(
    () => () => {
      moving.delete(run)
    },
    [run]
  )
  return React.useCallback(() => wake(run), [run])
}

/** A damped spring towards `to`. Keeps its speed when `to` moves. */
export class Spring {
  v = 0
  to: number

  constructor(
    public x = 0,
    private k = 320,
    private c = 22,
    /** Swings smaller than this can't be seen, so it stops. */
    private near = 0.02
  ) {
    this.to = x
  }

  step(dt: number) {
    if (still) {
      this.x = this.to
      this.v = 0
      return false
    }
    const n = Math.max(1, Math.ceil(dt / 0.004))
    const h = dt / n
    for (let i = 0; i < n; i++) {
      this.v += (this.k * (this.to - this.x) - this.c * this.v) * h
      this.x += this.v * h
    }
    const slow = this.near * Math.sqrt(this.k)
    if (Math.abs(this.v) < slow && Math.abs(this.to - this.x) < this.near) {
      this.x = this.to
      this.v = 0
      return false
    }
    return true
  }
}

/** Put a transform on an SVG node without going through React. */
export function move(node: Element | null | undefined, transform: string) {
  node?.setAttribute('transform', transform)
}
