import type { ExperimentId } from '../content'
import {
  ACROSS,
  BEATS,
  CLIMB,
  MARGIN,
  PLACES,
  REFERENCE,
  UPRIGHT_HEIGHT,
  WIDE_QUERY,
  YEARS
} from './layout'
import { MOVES } from './moves'
import { secondsAt } from './music'

/** Ms for the shock of the last chord to cross the screen. */
const CROSSING = 440

/**
 * His name, struck: its strokes thicken where they are, which takes closer
 * spacing, and thin again as slowly as a chord fades.
 */
const LOUDER: Keyframe[] = [
  { fontWeight: 300, letterSpacing: '-0.045em', easing: 'ease-out' },
  {
    fontWeight: 600,
    letterSpacing: '-0.102em',
    offset: 0.04,
    easing: 'cubic-bezier(0.2, 0.4, 0.3, 1)'
  },
  { fontWeight: 300, letterSpacing: '-0.045em' }
]

/**
 * The sheet as the performance sees it: its parts, how they move and light
 * up, and the playhead. All of it is printed on the page already; this only
 * sets it going, and leaves it as it was.
 */
export function openStage(root: HTMLElement) {
  const wide = window.matchMedia(WIDE_QUERY)
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const stage = root.querySelector<HTMLElement>('[data-stage]')!
  const head = root.querySelector<HTMLElement>('[data-head]')!
  const grip = head.querySelector<HTMLElement>('[role=slider]')!
  const caption = root.querySelector<HTMLElement>('[data-caption]')!
  const parts = new Map<string, HTMLElement>()
  for (const element of root.querySelectorAll<HTMLElement>('[data-part]')) {
    parts.set(element.dataset.part!, element)
  }

  // ---- Motion --------------------------------------------------------------

  const running = new Map<string, Set<Animation>>()

  function animate(
    id: string,
    shape: Element | null | undefined,
    frames: Keyframe[],
    {
      origin = '50% 50%',
      ...options
    }: KeyframeAnimationOptions & { origin?: string }
  ) {
    if (!shape || still.matches) return
    const { style } = shape as SVGElement
    // A share of the shape's own box, or a point in the drawing.
    style.transformBox = origin.includes('%') ? 'fill-box' : 'view-box'
    style.transformOrigin = origin
    const animation = shape.animate(frames, options)
    const own = running.get(id) ?? new Set()
    running.set(id, own.add(animation))
    animation.onfinish = () => own.delete(animation)
  }

  type Shaking = {
    id: string
    draw: (bow: number) => string
    /** How far out it is after so many ms; undefined once it is still. */
    pull: (ms: number) => number | undefined
    start: number
    /** When it was told to stop. */
    damped?: number
  }
  const shaking = new Map<Element, Shaking>()
  let frame = 0

  /** Shake a string, which no transform could without moving its ends. */
  function shake(
    id: string,
    shape: Element | undefined,
    draw: Shaking['draw'],
    pull: Shaking['pull']
  ) {
    if (!shape || still.matches) return
    shaking.set(shape, { id, draw, pull, start: performance.now() })
    frame ||= requestAnimationFrame(swing)
  }

  function swing() {
    const now = performance.now()
    for (const [shape, { draw, pull, start, damped = now }] of shaking) {
      const bow = pull(now - start)
      const left = 1 - (now - damped) / 200
      const over = bow === undefined || left <= 0
      if (over) shaking.delete(shape)
      shape.setAttribute('d', draw(over ? 0 : bow * left))
    }
    frame = shaking.size > 0 ? requestAnimationFrame(swing) : 0
  }

  /** Ease whatever is still moving back to where it rests. */
  function settle(id?: string) {
    for (const string of shaking.values()) {
      if (id === undefined || string.id === id) {
        string.damped ??= performance.now()
      }
    }
    for (const [key, animations] of running) {
      if (id !== undefined && key !== id) continue
      const poses = new Map<Element, Keyframe>()
      for (const { effect } of animations) {
        const { target } = effect as KeyframeEffect
        if (!target) continue
        const { transform, fontWeight, letterSpacing } =
          getComputedStyle(target)
        poses.set(
          target,
          key === 'name' ? { fontWeight, letterSpacing } : { transform }
        )
      }
      for (const animation of animations) animation.cancel()
      animations.clear()
      for (const [target, pose] of poses) {
        // One keyframe: the other end is wherever the drawing rests.
        target.animate([{ ...pose, offset: 0 }], {
          duration: 240,
          easing: 'ease-out'
        })
      }
    }
  }

  /** Play a mark's move against a clock: when each of its beats falls. */
  function perform(
    id: ExperimentId,
    ms: (beat: number) => number,
    wait: number
  ) {
    const drawing = parts.get(id)?.querySelector('svg')
    if (!drawing || still.matches) return
    settle(id)
    MOVES[id].play({
      all: (selector) => [...drawing.querySelectorAll<SVGElement>(selector)],
      ms,
      go: (shape, frames, options) =>
        animate(id, shape, frames, {
          ...options,
          delay: Number(options.delay ?? 0) + wait
        }),
      shake: (shape, draw, pull) => shake(id, shape, draw, pull)
    })
  }

  /** Move a mark the way it sounds, its strike being `strike` ms from now. */
  function moveMark(id: ExperimentId, strike: number) {
    const { at } = PLACES[id]
    perform(
      id,
      (beat) => strike + (secondsAt(at + beat) - secondsAt(at)) * 1000,
      0
    )
  }

  /** The same all in a second or so, `wait` ms from now. */
  function snap(id: ExperimentId, wait = 0, quick = MOVES[id].quick) {
    const { lead } = MOVES[id]
    const strike = Math.min(200, lead * quick)
    perform(id, (beat) => strike + beat * quick, wait)
  }

  function movePost(id: string, wait = 0) {
    animate(
      id,
      parts.get(id)?.querySelector('svg'),
      [
        { transform: 'translateY(0)' },
        { transform: 'translateY(-55%)', offset: 0.28, easing: 'ease-in' },
        { transform: 'translateY(0)' }
      ],
      { duration: 340, delay: wait, easing: 'ease-out' }
    )
  }

  /** A held note swells where it is struck, like the string it is. */
  function moveHeld(id: string, n?: number, delay = 0) {
    const lines = parts.get(id)?.querySelectorAll('[data-line]')
    if (!lines) return
    if (lines.length === 1) swell(lines[0]!, 1.12, delay)
    else swell(lines[n ?? 0]!, 1.75, delay)
  }

  /** The five thin lines swell more than a thick one. */
  function swell(line: Element, scale: number, delay: number, lasts = 1) {
    const id = line.closest<HTMLElement>('[data-part]')!.dataset.part!
    const across = wide.matches ? 'scaleY' : 'scaleX'
    animate(
      id,
      line,
      [{ transform: `${across}(${scale})` }, { transform: `${across}(1)` }],
      {
        delay,
        duration: lasts * (line.matches(':only-of-type') ? 1100 : 460),
        easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)'
      }
    )
  }

  // ---- Names ---------------------------------------------------------------

  /** Lit names, and the beat each goes out. */
  const lit = new Map<string, number>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()

  /** The line at the foot of the wide sheet, about whatever was last heard. */
  function describe(id?: string) {
    const about = id && parts.get(id)?.querySelector('[data-about]')
    caption.textContent = about ? about.textContent : ''
  }

  /** The last post lit. They are a tune: one note at a time. */
  let tune: string | undefined

  function light(id: string, until: number, told = true) {
    const part = parts.get(id)
    if (!part) return
    if (id.startsWith('/')) {
      if (tune) putOut(tune)
      tune = id
    }
    clearTimeout(timers.get(id))
    part.dataset.sounding = ''
    lit.set(id, until)
    if (told) describe(id)
  }

  function putOut(id: string) {
    clearTimeout(timers.get(id))
    delete parts.get(id)?.dataset.sounding
    lit.delete(id)
    if (lit.size === 0) describe()
  }

  /** Put out the names whose time is up: by default, all of them. */
  function dim(beat = Infinity) {
    if (beat === Infinity) {
      for (const timer of timers.values()) clearTimeout(timer)
    }
    for (const [id, until] of lit) if (until <= beat) putOut(id)
  }

  /** Light a name for a moment, when there is no beat to put it out. */
  function flash(id: string, ms = 900) {
    light(id, Infinity)
    timers.set(
      id,
      setTimeout(() => putOut(id), ms)
    )
  }

  /** The same, `wait` ms from now, as one of many: the caption isn't its. */
  function flashOne(id: string, ms: number, wait = 0) {
    clearTimeout(timers.get(id))
    const show = () => {
      light(id, Infinity, false)
      timers.set(
        id,
        setTimeout(() => putOut(id), ms)
      )
    }
    if (wait > 0) timers.set(id, setTimeout(show, wait))
    else show()
  }

  /** The name a tap asked for, which the tune doesn't take down. */
  let asked: string | undefined

  /** Put a name up for as long as it takes to read it and tap again. */
  function ask(id: string) {
    if (asked) putOut(asked)
    flash(id, 3000)
    asked = id
    tune = undefined
  }

  /** Whether a part has a name that can't be seen, as posts do lying down. */
  function nameless(id: string) {
    const name = parts.get(id)?.querySelector('a span')
    return Boolean(name) && getComputedStyle(name!).opacity === '0'
  }

  // ---- All at once ---------------------------------------------------------

  /**
   * The last chord. A shock runs out from the barline over the whole sheet,
   * and everything on it answers as it goes by, each in its own way: his name
   * last, which swells and fades with the chord.
   */
  function tutti() {
    const bar = parts.get('instruments')!.getBoundingClientRect()
    const from = wide.matches
      ? { x: bar.right, y: (bar.top + bar.bottom) / 2 }
      : { x: (bar.left + bar.right) / 2, y: bar.top }
    const pace = CROSSING / Math.hypot(window.innerWidth, window.innerHeight)
    const size = unit()
    const hard = wide.matches ? 15 : 8
    let last = 0

    /** When it gets to a thing, if that is in sight, and how it shoves it. */
    function shock(element: Element) {
      const { left, right, top, bottom } = element.getBoundingClientRect()
      if (bottom <= 0 || top >= window.innerHeight) return
      const x = Math.max(left, Math.min(right, from.x)) - from.x
      const y = Math.max(top, Math.min(bottom, from.y)) - from.y
      const away = Math.hypot(x, y)
      const wait = still.matches ? 0 : away * pace
      last = Math.max(last, wait)
      const by = (share: number) => ({
        transform: `translate(${((x / away || 0) * share * size).toFixed(1)}px, ${((y / away || 0) * share * size).toFixed(1)}px)`
      })
      const shove = [
        { ...by(0), easing: 'ease-out' },
        { ...by(hard), offset: 0.15, easing: 'ease-in-out' },
        { ...by(hard * -0.4), offset: 0.42, easing: 'ease-in-out' },
        { ...by(hard * 0.14), offset: 0.7, easing: 'ease-in-out' },
        by(0)
      ]
      return { wait, shove }
    }

    // Everything is measured before anything moves.
    const marks = Object.keys(MOVES).flatMap((id) => {
      const hit = shock(parts.get(id)!)
      return hit && id !== 'instruments'
        ? [{ ...hit, id: id as ExperimentId }]
        : []
    })
    const rest = [
      ...stage.querySelectorAll('h2, i[data-line]'),
      root.querySelector(':scope > button svg')!
    ].flatMap((shape) => {
      const hit = shock(shape)
      return hit ? [{ ...hit, shape }] : []
    })
    const notes = [...parts].flatMap(([id, part]) => {
      const hit = id.startsWith('/') && shock(part)
      return hit ? [{ ...hit, id }] : []
    })

    for (const { id, wait, shove } of marks) {
      snap(id, wait)
      const link = parts.get(id)!.querySelector('a')
      animate(id, link, shove, { duration: 720, delay: wait })
      flashOne(id, 1900, wait)
    }
    for (const { id, wait } of notes) movePost(id, wait)
    for (const { shape, wait, shove } of rest) {
      if (!shape.matches('[data-line]')) {
        animate('rest', shape, shove, { duration: 720, delay: wait })
      } else if (shape.matches(':only-of-type')) swell(shape, 1.24, wait)
      else {
        // Just far enough for the five to close up into one.
        const { offsetWidth, offsetHeight } = shape as HTMLElement
        const [gap, thick] = wide.matches
          ? [9 * size, offsetHeight]
          : [5 * size, offsetWidth]
        swell(shape, 1 + gap / thick, wait, 2)
      }
    }
    if (still.matches) return
    // The line that struck it all, which is a string too.
    const thick = wide.matches ? 'scaleX(3.5)' : 'scaleY(3.5)'
    head.animate([{ transform: thick }, { transform: 'none' }], {
      pseudoElement: '::before',
      duration: 1100,
      easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)'
    })
    animate('name', root.querySelector('h1'), LOUDER, {
      duration: 3800,
      delay: last + 60
    })
  }

  // ---- The playhead --------------------------------------------------------

  let at = 0
  let shownYear = 0

  /** Put the playhead on a beat. */
  function place(beat: number) {
    delete head.dataset.sweeping
    put(beat)
  }

  /**
   * Sweep it back to one, like a carriage: longer from further off, but no
   * longer than `most`. Returns the ms it takes.
   */
  function sweep(beat: number, most = 800) {
    if (still.matches) {
      place(beat)
      return 0
    }
    const share = Math.abs(at - beat) / BEATS
    const lasts = Math.round(Math.min(most, 240 + 560 * share))
    head.style.setProperty('--sweep', `${lasts}ms`)
    head.dataset.sweeping = ''
    put(beat)
    return lasts
  }

  function put(beat: number) {
    at = beat
    head.style.setProperty('--at', ACROSS.placeOf(beat).toFixed(3))
    head.style.setProperty('--up', CLIMB.placeOf(beat).toFixed(2))
    const year = YEARS.findLast(([, start]) => start <= beat)![0]
    if (year === shownYear) return
    shownYear = year
    grip.setAttribute('aria-valuenow', String(year))
  }

  /** The size in pixels of the unit that the sheet is drawn in. */
  function unit() {
    const { width, height } = stage.getBoundingClientRect()
    return wide.matches
      ? Math.min(width / REFERENCE.width, height / REFERENCE.height)
      : height / UPRIGHT_HEIGHT
  }

  /** The beat that far of the way from one to another, as the line goes. */
  function between(from: number, to: number, share: number) {
    const way = wide.matches ? ACROSS : CLIMB
    const start = way.placeOf(from)
    return way.beatAt(start + (way.placeOf(to) - start) * share)
  }

  /** The beat under a point on the screen. */
  function beatUnder(x: number, y: number) {
    const box = stage.getBoundingClientRect()
    if (!wide.matches) {
      return CLIMB.beatAt(((y - box.top) / box.height) * UPRIGHT_HEIGHT)
    }
    const margin = MARGIN * unit()
    const across = (x - box.left - margin) / (box.width - 2 * margin)
    return ACROSS.beatAt(across * BEATS)
  }

  /** On the upright sheet, how far a beat is below a share of the screen. */
  function below(share: number, beat: number) {
    const box = stage.getBoundingClientRect()
    const y = box.top + (CLIMB.placeOf(beat) / UPRIGHT_HEIGHT) * box.height
    return y - window.innerHeight * share
  }

  return {
    /** Whether the page has to be moved to keep the playhead in sight. */
    scrolls: () => !wide.matches,
    still: () => still.matches,
    settle,
    moveMark,
    movePost,
    moveHeld,
    snap,
    tutti,
    describe,
    light,
    dim,
    flash,
    flashOne,
    ask,
    nameless,
    place,
    sweep,
    between,
    at: () => at,
    hold: (held: boolean) => head.toggleAttribute('data-held', held),
    beatUnder,
    below
  }
}
