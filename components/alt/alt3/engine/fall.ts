import { type Leg, planFall, type View, viewOf } from './camera'
import { CanvasPen } from './pen'
import { Play } from './play'
import { paint, type World } from './scene'

/** How deep the fall is and how fast, at one frame. */
export type Moment = {
  /** Whole numbers are worlds at rest. */
  depth: number
  /** How much of that is only leaning towards the portal, not falling. */
  lean: number
  /** Worlds a second. */
  speed: number
  view: View
  legs: readonly Leg[]
}

export type FallOptions = {
  canvas: HTMLCanvasElement
  /**
   * What the pictures are composed in, inside its padding: as tall as the
   * window at its smallest. On a phone the canvas runs on below, behind the
   * browser's toolbar.
   */
  frame: HTMLElement
  /** The tall element whose scrolling is the falling. */
  track: HTMLElement
  worlds: readonly World[]
  /** The world to open at, if it isn't wherever the page is scrolled to. */
  start?: number
  onView: (view: View) => void
  onMoment: (moment: Moment) => void
}

/** The pace at a world, against an even one: slower, to stay and look. */
const LINGER = 0.26
/** Seconds the picture takes to catch up with the hand. */
const LAG = 0.075
/**
 * How far into a fall it leans when the way down is pointed at. Any more, and
 * the drawing would come up behind the title.
 */
const LEAN = 0.016
/** The most worlds a second, however far the scrollbar is thrown. */
const TOP_SPEED = 7
/** How far the page sinks in by itself when it opens, and over how long. */
const DRIFT = 0.024
const DRIFT_TIME = 6
/** How long a hand has to be still before gravity finishes a fall, in ms. */
const LET_GO = 120
/** Scrolling slower than this, in worlds a second, is only running down. */
const COASTING = 0.3
/** Pixels that a world gives before it lets go of you. */
const NUDGE = 30
/** Past this many pixels, a sharper picture costs more than it shows. */
const MOST_PIXELS = 7.5e6
/** With nobody there for this long, in ms, the worlds hold still. */
const ALONE = 120_000
/** The moment that's shown when nothing is to move. */
const STILL_TIME = 3.1

const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x))
const smooth = (x: number) => x * x * (3 - 2 * x)

/**
 * From 0 to 1, starting at a given speed and coming to rest: what makes
 * gravity take over from a hand without a hitch.
 */
function glide(x: number, speed: number): number {
  const x3 = x ** 3
  return (
    x3 * (10 - 15 * x + 6 * x * x) + speed * (x - x3 * (6 - 8 * x + 3 * x * x))
  )
}

const pace = (t: number) => LINGER * t + (1 - LINGER) * smooth(t)
function unpace(d: number) {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (pace(mid) < d) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** What a page can be moved with. */
type Means = 'wheel' | 'finger' | 'key' | 'scrollbar'

type Journey = {
  from: number
  to: number
  start: number
  time: number
  /** How fast it was going at the start, as a share of the way in that time. */
  speed: number
}

const SCROLL_KEYS = new Set([
  ' ',
  'ArrowDown',
  'ArrowUp',
  'PageDown',
  'PageUp',
  'Home',
  'End'
])

/**
 * Ties the scroll position to the camera and keeps the canvas painted. The
 * page's own scrolling is never blocked: this only reads it, and moves it to
 * dive to a world, to finish a fall that was let go of half way, and to start
 * again from the top when the last world has opened onto the first.
 */
export class Fall {
  private readonly canvas: HTMLCanvasElement
  private readonly box: HTMLElement
  private readonly track: HTMLElement
  private readonly worlds: readonly World[]
  private readonly options: FallOptions
  private readonly pen: CanvasPen
  private readonly motion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  )
  private readonly off = new AbortController()
  private readonly resizer: ResizeObserver

  private view!: View
  private legs!: readonly Leg[]
  private ratio = 1
  private sharpness = 1
  private night: boolean
  private frame = 0
  private last = 0
  private painted = 0
  private time = 0
  private slow = 0

  private shown = 0
  private speed = 0
  private drift = 0
  private journey: Journey | undefined
  private heading = 1
  private touching = false
  private movedBy: Means | undefined
  private gripping = false
  private lastInput = -1e4
  private lastSeen = performance.now()
  private placed = -1
  private wasAt = 0
  private wasThen = 0
  /** The hardest push on the wheel lately. */
  private push = 0
  private pushed = 0
  private readonly warmth = new Map<string, { now: number; to: number }>()
  private readonly play = new Play()
  private nearest = 0

  constructor(options: FallOptions) {
    this.options = options
    this.canvas = options.canvas
    this.box = options.frame
    this.track = options.track
    this.worlds = options.worlds
    this.pen = new CanvasPen(this.canvas.getContext('2d', { alpha: false })!)
    this.night = document.body.classList.contains('dark-mode')
    this.measure()
    if (options.start) this.scrollTo(this.scrollFor(options.start))
    this.wasAt = window.scrollY
    this.shown = this.target()
    this.resizer = new ResizeObserver(() => {
      this.measure()
      this.paint()
    })
    this.resizer.observe(this.canvas)
    this.resizer.observe(this.box)
    this.listen()
    this.paint()
    this.wake()
  }

  destroy() {
    this.off.abort()
    this.resizer.disconnect()
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  /** Repaint at once in the other light, so that a theme change never flashes. */
  setNight(night: boolean) {
    if (night === this.night) return
    this.night = night
    this.paint()
  }

  /** Lean towards something that's being pointed at, or stop. */
  warm(key: string, on: boolean) {
    const at = this.warmth.get(key) ?? { now: 0, to: 0 }
    at.to = on ? 1 : 0
    this.warmth.set(key, at)
    if (on) this.play.over = key
    else if (this.play.over === key) this.play.over = undefined
    this.wake()
  }

  /** Press on a toy in the picture, where the hand is, and maybe hold it. */
  press(toy: string, held: boolean) {
    this.play.press(toy, this.time)
    this.play.down = held
    this.wake()
  }

  /** Fall (or climb) to a world, through everything on the way. */
  dive(index: number) {
    const count = this.worlds.length
    const from = this.shown
    // From the last world, the first is one more fall, not the whole climb.
    const to = index === 0 && from > count - 1.5 ? count : index
    if (this.motion.matches) {
      this.scrollTo(this.scrollFor(to % count))
      this.shown = to % count
      this.paint()
      return
    }
    const far = Math.abs(to - from)
    if (far > 0.002) this.go(to, clamp(0.95 + far * 0.32, 1.3, 3.4))
  }

  private go(to: number, time: number) {
    const far = to - this.shown
    // Already on the way there faster than that? Then sooner.
    const going = this.speed * far > 0 ? this.speed / far : 0
    const seconds = going > 0 ? Math.min(time, 2.4 / going) : time
    this.journey = {
      from: this.shown,
      to,
      start: performance.now(),
      time: seconds * 1000,
      speed: going * seconds
    }
  }

  private listen() {
    const { signal } = this.off
    const passive = { signal, passive: true }
    const input = (means: Means) => {
      this.movedBy = means
      this.lastInput = performance.now()
      this.journey = undefined
    }
    for (const sign of [
      'pointermove',
      'pointerdown',
      'keydown',
      'scroll'
    ] as const) {
      window.addEventListener(
        sign,
        () => {
          this.lastSeen = performance.now()
          this.wake()
        },
        passive
      )
    }
    window.addEventListener(
      'wheel',
      (event) => {
        const now = performance.now()
        const push = Math.abs(event.deltaY) * (event.deltaMode === 1 ? 18 : 1)
        this.push = Math.max(
          push,
          this.push * 0.5 ** ((now - this.pushed) / 350)
        )
        this.pushed = now
        // A trackpad goes on for a second after a flick. The end of that is
        // no longer the hand.
        if (push < 8 && push < this.push * 0.2) return
        input('wheel')
      },
      passive
    )
    window.addEventListener(
      'touchstart',
      () => {
        this.touching = true
        input('finger')
      },
      passive
    )
    for (const end of ['touchend', 'touchcancel'] as const) {
      window.addEventListener(
        end,
        (event) => {
          this.touching = event.touches.length > 0
          this.lastInput = performance.now()
        },
        passive
      )
    }
    window.addEventListener(
      'keydown',
      (event) => {
        if (SCROLL_KEYS.has(event.key)) input('key')
      },
      { signal }
    )
    // The scrollbar gives no word of being held but the press on the page's
    // edge, and of being let go of but the next move without a button down.
    window.addEventListener(
      'pointerdown',
      (event) => {
        if (event.clientX >= document.documentElement.clientWidth) {
          this.gripping = true
          input('scrollbar')
        }
      },
      { signal, capture: true }
    )
    for (const move of ['pointerup', 'pointermove'] as const) {
      window.addEventListener(
        move,
        (event) => {
          if (!event.buttons) this.gripping = false
        },
        passive
      )
    }
    window.addEventListener(
      'scroll',
      () => {
        const y = window.scrollY
        if (Math.abs(y - this.placed) < 1.5) return
        const now = performance.now()
        const speed = Math.abs(y - this.wasAt) / Math.max(8, now - this.wasThen)
        if (y !== this.wasAt) this.heading = y > this.wasAt ? 1 : -1
        this.wasAt = y
        this.wasThen = now
        if (speed * 1000 > COASTING * this.stretch) this.lastInput = now
      },
      passive
    )
    // Where the hand is. This has to know before a toy hears it was pressed.
    const { play } = this
    const early = { signal, passive: true, capture: true }
    for (const sign of ['pointermove', 'pointerdown'] as const) {
      window.addEventListener(
        sign,
        (event) => {
          const inFront = (event.target as Element).closest?.('dialog')
          play.at(event.clientX, event.clientY, !inFront)
        },
        early
      )
    }
    for (const end of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(
        end,
        ({ pointerType }) => {
          play.down = false
          if (pointerType === 'touch') play.leave(end === 'pointerup')
        },
        early
      )
    }
    document.documentElement.addEventListener(
      'pointerleave',
      ({ pointerType }) => {
        if (pointerType !== 'touch') play.leave()
      },
      passive
    )
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) this.sleep()
        else this.wake()
      },
      { signal }
    )
    this.motion.addEventListener('change', () => this.wake(), { signal })
  }

  private wake() {
    if (this.frame || document.hidden) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private sleep() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  private measure() {
    const width = Math.max(1, this.canvas.clientWidth)
    const height = Math.max(1, this.canvas.clientHeight)
    const inside = Math.min(height, this.box.clientHeight || height)
    const { paddingTop, paddingBottom } = getComputedStyle(this.box)
    this.view = viewOf(width, inside, {
      lid: Number.parseFloat(paddingTop),
      sill: Number.parseFloat(paddingBottom),
      under: height - inside
    })
    this.legs = planFall(
      this.worlds.map((world) => world.portal(this.view.tall)),
      this.view
    )
    this.ratio =
      Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt(MOST_PIXELS / (width * height))
      ) * this.sharpness
    const w = Math.round(width * this.ratio)
    const h = Math.round(height * this.ratio)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
    this.options.onView(this.view)
  }

  /** Pixels of scrolling to a world. */
  private get stretch() {
    const { offsetHeight } = this.track
    return Math.max(
      1,
      (offsetHeight - this.canvas.clientHeight) / this.worlds.length
    )
  }

  private depthFor(y: number) {
    const s = clamp(y / this.stretch, 0, this.worlds.length)
    const whole = Math.min(Math.floor(s), this.worlds.length - 1)
    const d = pace(s - whole)
    // Scrolling comes in whole pixels, which can land a hair short of a world.
    if (d > 0.9992) return whole + 1
    if (whole === 0) return this.drift + d * (1 - this.drift)
    return d < 0.0008 ? whole : whole + d
  }

  private scrollFor(depth: number) {
    const whole = Math.min(Math.floor(depth), this.worlds.length - 1)
    const d = depth - whole
    const t =
      whole === 0
        ? unpace(clamp((d - this.drift) / (1 - this.drift), 0, 1))
        : unpace(d)
    // The search above stops a hair short of either end.
    const s = t < 1e-4 ? 0 : t > 1 - 1e-4 ? 1 : t
    return (whole + s) * this.stretch
  }

  private target() {
    return this.depthFor(window.scrollY)
  }

  private scrollTo(y: number) {
    this.placed = Math.round(y)
    this.wasAt = this.placed
    window.scrollTo({ top: this.placed, behavior: 'instant' })
  }

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    // Worlds that only move by themselves don't need more than 60 a second.
    const resting =
      !this.journey &&
      Math.abs(this.speed) < 0.002 &&
      now - this.lastInput > 400
    if (resting && now - this.painted < 14) return
    const dt = clamp((now - this.last) / 1000, 0.001, 0.05)
    this.last = now
    this.time += dt
    this.play.step(dt)
    this.move(now, dt)
    this.paint()
    this.painted = now
    this.watchPace(dt)
    // Nothing to do until something happens.
    if (resting && (this.motion.matches || now - this.lastSeen > ALONE)) {
      this.sleep()
    }
  }

  private move(now: number, dt: number) {
    const count = this.worlds.length
    const before = this.shown
    if (this.motion.matches) {
      this.journey = undefined
      this.drift = 0
      this.shown = Math.round(this.target()) % count
      this.speed = 0
      return
    }

    this.drift = DRIFT * smooth(clamp(this.time / DRIFT_TIME, 0, 1))
    const { journey } = this
    if (journey) {
      const f = clamp((now - journey.start) / journey.time, 0, 1)
      this.shown =
        journey.from + (journey.to - journey.from) * glide(f, journey.speed)
      this.scrollTo(this.scrollFor(clamp(this.shown, 0, count)))
      if (f === 1) this.journey = undefined
    } else {
      const target = this.target()
      const step = (target - this.shown) * (1 - Math.exp(-dt / LAG))
      this.shown += clamp(step, -TOP_SPEED * dt, TOP_SPEED * dt)
      // Near enough is there: otherwise it's the last world that's on top.
      if (Math.abs(target - this.shown) < 3e-4) this.shown = target
      this.settle(now, target)
    }

    // Out of the last world and into the first, which look the same here.
    if (this.shown >= count - 5e-4) {
      // A phone won't have the page moved from under a finger, or before it has
      // run down: it would be put back, or carried on into the next world.
      const lately = Math.max(this.wasThen, this.lastInput)
      const isHeld = this.touching || now - lately < LET_GO
      if (this.movedBy === 'finger' && isHeld) {
        this.shown = count
        this.speed = 0
        return
      }
      this.shown -= count
      this.journey = undefined
      this.scrollTo(0)
      this.speed = 0
      return
    }
    const speed = (this.shown - before) / dt
    this.speed += (speed - this.speed) * (1 - Math.exp(-dt / 0.06))
    if (Math.abs(this.speed) < 1e-4) this.speed = 0
  }

  /** Let go half way down, and gravity does the rest. */
  private settle(now: number, target: number) {
    if (this.touching || this.gripping || now - this.lastInput < LET_GO) return
    const whole = Math.floor(target)
    const top = whole === 0 ? this.drift : 0
    const part = target - whole
    if (part < top + 0.002 || part > 0.998) return
    const { stretch } = this
    const into = window.scrollY - Math.min(whole, this.worlds.length) * stretch
    // A key is a whole step, however little of it the page has moved so far.
    const give = this.movedBy === 'key' ? 0 : NUDGE
    const down = this.heading > 0 ? into > give : into > stretch - give
    this.go(
      whole + (down ? 1 : top),
      0.55 + Math.abs((down ? 1 : 0) - part) * 0.85
    )
  }

  /** If frames keep coming late, draw fewer pixels rather than fewer frames. */
  private watchPace(dt: number) {
    if (Math.abs(this.speed) < 0.05) return
    this.slow = clamp(this.slow + (dt > 0.027 ? 1 : -0.6), 0, 40)
    if (this.slow < 24 || this.ratio <= 1) return
    this.slow = 0
    this.sharpness = Math.max(1 / this.ratio, 0.78) * this.sharpness
    this.measure()
    this.paint()
  }

  private readonly hot = (key: string) => this.warmth.get(key)?.now ?? 0

  private paint() {
    const still = this.motion.matches
    for (const at of this.warmth.values()) {
      at.now = still ? at.to : at.now + (at.to - at.now) * 0.2
    }
    const lean = still ? 0 : this.hot('portal') * LEAN
    const count = this.worlds.length
    const depth = clamp(this.shown + lean, 0, count)
    const { ratio, view, legs, night, worlds, hot } = this
    const nearest = Math.round(depth) % count
    if (nearest !== this.nearest) {
      this.nearest = nearest
      this.play.over = undefined
      this.play.down = false
    }
    const play = still ? undefined : this.play
    paint(
      this.pen,
      { worlds, legs, view, ratio, night, hot, play },
      depth,
      still ? STILL_TIME : this.time
    )
    this.options.onMoment({
      depth,
      lean: lean + (depth < 0.5 ? this.drift : 0),
      speed: this.speed,
      view,
      legs
    })
  }
}
