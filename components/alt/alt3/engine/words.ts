import type { Moment } from './fall'

const smooth = (from: number, to: number, x: number) => {
  const f = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return f * f * (3 - 2 * f)
}

const set = (el: HTMLElement, name: string, value: number) => {
  const next = value.toFixed(3)
  if (el.style.getPropertyValue(name) !== next) {
    el.style.setProperty(name, next)
  }
}

/**
 * Moves the page's words with the fall. A picture is only calm behind them
 * when it's at rest, so they leave with one world and come with the next.
 */
export class Words {
  private readonly fades: HTMLElement[]
  private readonly captions: HTMLElement[]
  private squeeze = 0
  private rate = 0
  private last = 0

  constructor(frame: HTMLElement) {
    this.fades = [...frame.querySelectorAll<HTMLElement>('[data-fades]')]
    this.captions = [...frame.querySelectorAll<HTMLElement>('[data-caption]')]
  }

  move({ depth, lean, speed }: Moment) {
    const nearest = Math.round(depth)
    const off = Math.max(0, nearest - depth, depth - lean - nearest)
    const rush = Math.abs(speed)

    const now = performance.now()
    const dt = Math.min(0.04, (now - this.last) / 1000)
    this.last = now

    // A title gives like a spring. Squeezed by the fall, it lands a little
    // wider than it should be and draws back.
    const want = Math.max(smooth(0, 0.13, off), smooth(0.5, 1.7, rush))
    this.rate += ((want - this.squeeze) * 230 - this.rate * 20) * dt
    this.squeeze += this.rate * dt
    if (Math.abs(this.rate) + Math.abs(want - this.squeeze) < 2e-3) {
      this.squeeze = want
      this.rate = 0
    }
    const caption = this.captions[nearest % this.captions.length]
    if (caption) set(caption, '--squeeze', this.squeeze)

    const seen = 1 - Math.max(smooth(0.01, 0.13, off), smooth(0.5, 1.3, rush))
    for (const el of this.fades) set(el, 'opacity', seen)
  }
}
