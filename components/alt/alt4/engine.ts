import type { Thing } from './things'
import { type Composer, createComposer, crowding, type Spot } from './compose'
import { createFlow, type Flow } from './flow'
import { measure } from './measure'
import { createSheet, MARGIN, MAX_LINES, type Shape, type Sheet } from './sheet'
import { silhouettes } from './silhouettes'
import { spreadFor } from './spreads'
import { createSetting, createTypesetter, type Setting } from './typeset'
import {
  advance,
  type Body,
  type Bounds,
  createBody,
  type Grip,
  noteOverhang,
  place
} from './world'

/** Baseline within the line box, in em (from the face's own metrics). */
const ASCENT = 1.031
const DESCENT = 0.27

/** The page's margins at the sides and the top, and the size and middle of the
 *  sun or moon in its corner. In em, the same as in the stylesheet. */
const PAD = 0.28
const TOP = 0.12
const GLYPH = 0.62
const GLYPH_MIDDLE = 0.6
/** Extra room before that sun or moon. */
const NOOK_MARGIN = 0.14
/** What the page runs on for after its last baseline, and after its lowest
 *  object, in em. */
const TAIL = 0.9
const FOOT = 0.4

/** How the words are set while things move: loyal to where they were, most of
 *  all in lines that nothing touched, and squeezed if that avoids a change. */
const MOVING = { inertia: 1.6, calm: 14, squeeze: 1.12 }
/** Once all is still, a little change nearby is worth a better line. */
const RESTING = { inertia: 0.8, calm: 14, squeeze: 1.12 }
/** From nothing. */
const FRESH = { inertia: 0, calm: 1, squeeze: 1 }

/** Moves tried to find a new arrangement, and ms of a frame to spend on it. */
const TRIES = 2400
const SLICE = 8
/** Price of an em of white left beside an object, and of one too short to use. */
const AIR = 3
const WHITE = 6

/** Seconds an object takes to drift in, and between one and the next. */
const ARRIVAL = 1.15
const ARRIVAL_GAP = 0.05
/** Seconds that one which runs into another holds back, so that the other is
 *  there, how far it shoves that, in em, and how smartly. */
const KNOCK_DELAY = 0.4
const KNOCK = 1.2
const KNOCK_SNAP = 1.4

/** This near its place, in em, an arriving object counts as being there: it is
 *  still clear of the words, and they are left alone from then on. */
const THERE = 0.15

/** One press of an arrow key: a push in em per second, or a step in em. */
const NUDGE = 3.4
const STEP = 0.6

/**
 * While the page scrolls the objects trail behind a little and tilt, as things
 * adrift would. How far, and how far their ends tilt, in em, and the speed in
 * em per second that takes them halfway. Each keeps to the air around it, so
 * nobody's line moves while they read it, and a page that is read as it scrolls
 * is slower than this by far.
 */
const TRAIL = 0.13
const TILT = 0.08
const TRAIL_SPEED = 14
/** Spring that lets them float back once the page has stopped. Light things
 *  are quicker, and bob. */
const TRAIL_RATE = 5
const TRAIL_DAMPING = 0.4
/** The push that a tap gives one, in the same terms. */
const POKE = 7.5

/** What makes a place for an object's name a poor one, per em: text or other
 *  objects under it, being off the object's middle or away from its lower part,
 *  and running into the page's margin. */
const HIDDEN_TEXT = 10
const HIDDEN_THINGS = 2.5
const OFF_MIDDLE = 0.7
const OFF_HEIGHT = 0.5
const OFF_PAGE = 4
/** Nearer to its own link than this, in em, a name says the same thing twice. */
const BESIDE = 1
const SAID_TWICE = 4
/** Air it wants on either side, and the least it leaves at the page's edge. */
const TAG_AIR = 0.25
const TAG_EDGE = 0.07

type Pose = { x: number; y: number; angle: number }

type Item = {
  /** Its place in the list, and on the sheet. */
  index: number
  thing: Thing
  el: HTMLElement
  body: Body
  /** Where the sheet last saw it. */
  seen: Pose
  /** Still on its way in from outside the page. */
  arrival: {
    delay: number
    from: Pose
    to: Pose
    knock: Knock | null
  } | null
  /** How far it trails behind the scrolling page, from -1 to 1, which of its
   *  ends leads, and the furthest it has room to go. */
  trail: { at: number; speed: number; lean: number; room: number }
}

/** Being shoved the last bit of the way by another object as that arrives. */
type Knock = {
  /** When the other sets out, and how many times this shove it travels. */
  delay: number
  times: number
  /** How far off the object waits for it, and how far it rolls from there. */
  x: number
  angle: number
}

type Hand = { item: Item; clientX: number; clientY: number }

type ReflowOptions = {
  stage: HTMLElement
  passage: HTMLElement
  ghosts: HTMLElement
  /** The name on whichever object is noticed. */
  tag: HTMLElement
  things: readonly { thing: Thing; el: HTMLElement }[]
  /** The visitor asked for less motion: nothing glides, drifts or coasts. */
  still: boolean
}

export type Reflow = ReturnType<typeof createReflow>

/** How far down the page an object reaches, from and to. */
const spanOf = ({ extent }: Sheet['shades'][number]) =>
  [extent.top, extent.top + extent.rows * extent.step] as const

export function createReflow({
  stage,
  passage,
  ghosts,
  tag,
  things,
  still
}: ReflowOptions) {
  let typeset: ReturnType<typeof createTypesetter>
  let flow: Flow | null = null
  let sheet: Sheet
  let spread: ReturnType<typeof spreadFor> | null = null
  let items: Item[] = []
  /** Lines the page is tall enough for, and how low its objects reach. */
  let shownLines = 0
  let lowest = 0
  /** Top of the words within the page. */
  let textTop = 0

  let setting: Setting = createSetting()
  let spare: Setting = createSetting()
  let isSet = false
  /** The page as it will be once every object has arrived. Its lines fall into
   *  place as soon as there is room for them. */
  let ending: Setting | null = null

  let composer: Composer | null = null
  /** Something moved since the words were last given their final setting. */
  let restless = false

  let page: Bounds = { left: 0, right: 0, top: 0, bottom: 0 }
  /** The screen as it was when the last object was let go, and all that lay on
   *  it. They bounce off its edges, so that nothing is thrown out of sight. */
  let arena: { bounds: Bounds; bodies: Set<Body> } | null = null
  let grip: Grip | null = null
  let hand: Hand | null = null

  let noticed: Item | null = null
  /** Where the page is scrolled to, read once a frame before anything moves,
   *  and where it was a frame ago. */
  let view = { left: 0, top: 0, height: 0 }
  let lastTop = 0

  let frame = 0
  let before = 0
  let clock = 0

  // --- setting the page ----------------------------------------------------

  function set(manner: typeof FRESH, loyalTo = isSet ? setting : null) {
    const { em } = sheet.format
    const options = { em, ...manner }
    const next = typeset(sheet.cut(), loyalTo, spare, options)
    spare = setting
    setting = next
    isSet = true
  }

  function see(item: Item) {
    const { index, body, seen, arrival } = item
    seen.x = body.x
    seen.y = body.y
    seen.angle = body.angle
    const { x, y, angle } = (arrival && isThere(body, arrival.to)) || body
    sheet.move(index, x, y, angle)
  }

  /** The place an object is going to, once that is next to where it is. */
  function isThere(body: Body, to: Pose) {
    const turned = Math.abs(body.angle - to.angle) * body.reach
    const off = Math.hypot(body.x - to.x, body.y - to.y) + turned
    return off < THERE * sheet.format.em ? to : null
  }

  /**
   * The measures of the page, all of them shares of its width. They are worked
   * out rather than read back, because each browser rounds them its own way
   * and the lines have to break alike in every one. Only the extra room beside
   * a notch is read.
   */
  function readFormat() {
    const { width } = stage.getBoundingClientRect()
    const style = getComputedStyle(stage)
    const em = width / Number.parseFloat(style.getPropertyValue('--columns'))
    const atLeast = (share: number, drawn: string) => {
      const px = Number.parseFloat(drawn)
      return px > share * em * 1.02 ? px : share * em
    }
    return {
      width,
      em,
      pad: atLeast(PAD, getComputedStyle(passage).paddingLeft),
      top: atLeast(TOP, style.paddingTop)
    }
  }

  /** Lay everything out for the width there is. */
  function layout() {
    const opening = spread === null
    const kept = opening ? null : where()
    flow?.destroy()
    letGo()
    arena = null
    noticed = null

    const { width, em, pad, top } = readFormat()
    const text = measure(passage, em)
    const { line } = text
    const baseline = top + (line - (ASCENT + DESCENT) * em) / 2 + ASCENT * em
    const natural = text.length / (width - 2 * pad)
    typeset = createTypesetter(text.words)
    flow = createFlow(text, width, passage, ghosts)
    look()
    lastTop = view.top
    textTop = text.top - window.scrollY - stage.getBoundingClientRect().top

    const next = spreadFor(width / em)
    const same = next === spread
    spread = next
    items = []
    const shapes: Shape[] = []
    for (const { thing, el } of things) {
      const placement = spread.placements.find(({ id }) => id === thing.id)
      el.hidden = !placement
      if (!placement) continue
      const { ratio, centre, outline, discs } = silhouettes[thing.id]
      const size = placement.width * em
      el.style.setProperty('--size', `${size.toFixed(2)}px`)
      el.style.setProperty('--ratio', String(ratio))
      el.style.setProperty('--cx', String(centre[0]))
      el.style.setProperty('--cy', String(centre[1]))
      // On a page of the same format an object stays where it was thrown.
      const at = (same && kept?.get(thing.id)) || placement
      const body = createBody(
        discs.map(([x, y, r]) => ({ x: x * size, y: y * size, r: r * size })),
        thing.weight,
        at.x * width,
        baseline + at.y * line,
        at.angle ?? 0
      )
      const seen = { x: body.x, y: body.y, angle: body.angle }
      const index = items.length
      const lean = index % 2 ? 1 : -1
      const trail = { at: 0, speed: 0, lean, room: placement.room ?? 1 }
      items.push({ index, thing, el, body, seen, arrival: null, trail })
      shapes.push({ outline, size })
    }
    sheet = createSheet(shapes, {
      width,
      pad,
      em,
      line,
      baseline,
      lines: Math.min(MAX_LINES, Math.ceil(natural * 1.8) + 6),
      corner: {
        left: width - pad - (GLYPH + MARGIN + NOOK_MARGIN) * em,
        bottom: (GLYPH_MIDDLE + GLYPH / 2) * em
      }
    })
    for (const item of items) see(item)
    lowest = lowestNow()
    isSet = false
    set(FRESH)
    sizePage(setting.lines)

    // The words have changed since this spread was laid out by hand.
    const stale = !same && setting.cost > spread.cost * 1.3 + 15
    composer = stale ? compose(shapes) : null

    if (opening) {
      if (!composer) open()
    } else {
      flow.aim(setting, false)
      for (const { body } of items) noteOverhang(body, page)
      drawThings()
    }
    flow.draw()
    wake()
  }

  /** Where everything lies, in terms that survive a change of size. */
  function where() {
    const { width, line, baseline } = sheet.format
    return new Map(
      items.map(({ thing, body }) => [
        thing.id,
        {
          x: body.x / width,
          y: (body.y - baseline) / line,
          angle: body.angle
        }
      ])
    )
  }

  /** Look for a better arrangement, on a copy of the sheet. */
  function compose(shapes: readonly Shape[]) {
    const { em } = sheet.format
    const draft = createSheet(shapes, sheet.format)
    const scratch = createSetting()
    const discs = items.map(({ body }) => body.discs)
    const spots: Spot[] = items.map(({ body: { x, y } }) => ({
      x,
      y,
      homeX: x,
      homeY: y
    }))
    return createComposer({
      spots,
      em,
      tries: TRIES,
      price(moved) {
        const { x, y } = spots[moved]!
        draft.move(moved, x, y, items[moved]!.body.angle)
        const slots = draft.cut()
        const options = { em, ...FRESH }
        let price = typeset(slots, null, scratch, options).cost
        for (const shade of draft.shades) price += shade.air * AIR
        return price + draft.white() * WHITE + crowding(spots, discs, em)
      }
    })
  }

  function takeComposed(spots: readonly { x: number; y: number }[]) {
    for (const { index, body, seen } of items) {
      body.x = spots[index]!.x
      body.y = spots[index]!.y
      const bottom = spanOf(sheet.shades[index]!)[1] + body.y - seen.y
      lowest = Math.max(lowest, bottom)
      noteOverhang(body, page)
    }
    sizePage(shownLines)
    // A new arrangement owes nothing to how the words were set before.
    isSet = false
    if (stage.dataset.ready === undefined) open()
  }

  /**
   * Bring the objects on, in the order the spread lists them. The plain passage
   * parts to let them in.
   */
  function open() {
    stage.dataset.ready = ''
    if (still) {
      for (const { body } of items) noteOverhang(body, page)
      restless = true
      drawThings()
      return
    }
    const { width, em } = sheet.format
    clock = 0
    ending = setting
    setting = createSetting()
    isSet = false
    const sides = items.map(({ index }) => sideFor(index))
    let delay = 0.1
    for (const { id, knocks } of spread!.placements) {
      const item = find(id)!
      const { body, index } = item
      const to = { x: body.x, y: body.y, angle: body.angle }
      // In from the side, a little turned.
      const side = sides[index]!
      const far = body.reach + em
      body.x = side < 0 ? -far : width + far
      body.y += (index % 2 ? 1 : -1) * em * 1.6
      body.angle += side * 1.1
      const from = { x: body.x, y: body.y, angle: body.angle }
      const hit = knocks && find(knocks)
      if (hit?.arrival) {
        delay += KNOCK_DELAY
        const x = side * KNOCK * em
        const times = (from.x - to.x) / x
        hit.arrival.knock = { delay, times, x, angle: x / hit.body.reach }
        hit.arrival.from.x -= x
        hit.arrival.from.y = hit.arrival.to.y
      }
      item.arrival = { delay, from, to, knock: null }
      delay += ARRIVAL_GAP
    }
  }

  /** The nearer side of the page, unless the way from the other is clearer. */
  function sideFor(index: number) {
    const { x } = items[index]!.body
    const [top, bottom] = spanOf(sheet.shades[index]!)
    const inTheWay = (side: number) => {
      let sum = 0
      for (const item of items) {
        if ((item.body.x - x) * side <= 0) continue
        const [from, to] = spanOf(sheet.shades[item.index]!)
        sum += Math.max(0, Math.min(bottom, to) - Math.max(top, from))
      }
      return sum
    }
    const nearer = x < sheet.format.width / 2 ? -1 : 1
    return inTheWay(nearer) > 2 * inTheWay(-nearer) ? -nearer : nearer
  }

  // --- moving the objects --------------------------------------------------

  function drawThings() {
    const { em } = sheet.format
    for (const { el, body, trail } of items) {
      const y = body.y + trail.at * TRAIL * em
      const angle =
        body.angle + (trail.at * trail.lean * TILT * em) / body.reach
      el.style.transform = `translate(${body.x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${angle.toFixed(4)}rad)`
    }
  }

  /**
   * Set an object's name across it like one more line of the page: on a line
   * that the object takes up anyway, where it hides the least text. The link in
   * the text lights up at the same time, and where that stands right beside the
   * object, it is name enough.
   */
  function placeTag() {
    if (!noticed || !flow) return
    const { em, width, pad, line, baseline } = sheet.format
    const own = sheet.shades[noticed.index]!
    const [top, bottom] = spanOf(own)
    const { width: size } = tag.getBoundingClientRect()
    const link = flow.placeOf(
      passage.querySelector(`[data-experiment='${noticed.thing.id}']`)
    )
    const isBeside = (l: number, from: number, to: number) =>
      l === link?.row &&
      link.left - to < BESIDE * em &&
      from - link.right < BESIDE * em

    const margin = MARGIN * em
    const air = TAG_AIR * em
    const first = TAG_EDGE * em
    const last = width - first - size
    let best = Infinity
    let left = first
    let row = own.first
    let said = false
    for (let l = own.first; l <= own.last; l++) {
      const middle = baseline + (l * line - em * 0.3)
      if (middle < top || middle > bottom) continue
      const from = Math.max(own.left[l]! + margin, 0)
      const to = Math.min(own.right[l]! - margin, width)
      if (isBeside(l, from, to)) said = true
      const least = Math.min(size, to - from) * 0.7
      const seen =
        middle - line / 2 > view.top &&
        middle + line / 2 < view.top + view.height
      let height = Math.abs(middle - top - (bottom - top) * 0.62) / em
      if (!seen) height += 99
      for (let x = first; x <= last; x += em / 14) {
        const end = x + size
        if (Math.min(end, to) - Math.max(x, from) < least) continue
        const off = Math.max(0, pad - x, end - (width - pad))
        let price = height * OFF_HEIGHT + (off / em) * OFF_PAGE
        price += (Math.abs(x + end - from - to) / 2 / em) * OFF_MIDDLE
        if (price >= best) continue
        price += (flow.inkOn(l, x - air, end + air) / em) * HIDDEN_TEXT
        if (isBeside(l, x, end)) price += SAID_TWICE
        for (const shade of sheet.shades) {
          if (shade === own || l < shade.first || l > shade.last) continue
          const under =
            Math.min(end, shade.right[l]! - margin) -
            Math.max(x, shade.left[l]! + margin)
          if (under > 0) price += (under / em) * HIDDEN_THINGS
        }
        if (price < best) {
          best = price
          left = x
          row = l
        }
      }
    }
    said ||= isBeside(row, left, left + size)
    tag.style.visibility = said ? 'hidden' : ''
    tag.style.lineHeight = passage.style.lineHeight
    tag.style.transform = `translate(${left.toFixed(2)}px,${(textTop + flow.rowTop(row)).toFixed(2)}px)`
  }

  /** Bring what is still arriving a little further. */
  function drift(seconds: number) {
    clock += seconds
    /** The share of its way that is left to one that set out then. */
    const leftOf = (delay: number) =>
      (1 - Math.min(1, Math.max(0, (clock - delay) / ARRIVAL))) ** 4
    let any = false
    for (const item of items) {
      const { arrival, body } = item
      if (!arrival) continue
      const { delay, from, to, knock } = arrival
      const left = leftOf(delay)
      body.x = to.x + (from.x - to.x) * left
      body.y = to.y + (from.y - to.y) * left
      body.angle = to.angle + (from.angle - to.angle) * left
      let shove = 0
      if (knock) {
        shove = Math.min(1, leftOf(knock.delay) * knock.times) ** KNOCK_SNAP
        body.x += knock.x * shove
        body.angle += knock.angle * shove
      }
      if (left === 0 && shove === 0) {
        item.arrival = null
        noteOverhang(body, page)
      }
      any = true
    }
    return any
  }

  function look() {
    const box = stage.getBoundingClientRect()
    view = { left: -box.left, top: -box.top, height: window.innerHeight }
    if (!grip || !hand) return
    // The hand stays put on the screen while the page scrolls under it.
    grip.x = hand.clientX + view.left
    grip.y = hand.clientY + view.top
  }

  /** Move whatever is thrown, held or pushed. */
  function push(seconds: number) {
    const free = items.filter((item) => !item.arrival).map((item) => item.body)
    if (!still) return advance(free, seconds, grip, boundsOf)
    place(free, grip, boundsOf)
    return false
  }

  const boundsOf = (body: Body) =>
    arena?.bodies.has(body) ? arena.bounds : page

  /**
   * Let the objects trail behind a page that scrolls at `speed`, in px per
   * second, all but a held one.
   */
  function sway(seconds: number, speed: number) {
    const share = speed / sheet.format.em / TRAIL_SPEED
    const behind = (share * Math.abs(share)) / (1 + share * share)
    let any = false
    for (const item of items) {
      const { trail, thing } = item
      const adrift = !still && !item.arrival && hand?.item !== item
      const pull = adrift ? behind * trail.room : 0
      if (pull === 0 && trail.at === 0 && trail.speed === 0) continue
      const ease = Math.sqrt(thing.weight)
      const rate = TRAIL_RATE / ease
      const steps = Math.ceil(seconds * 240)
      const dt = seconds / steps
      for (let s = 0; s < steps; s++) {
        const back = rate * rate * (pull - trail.at)
        trail.speed +=
          (back - 2 * TRAIL_DAMPING * ease * rate * trail.speed) * dt
        trail.at += trail.speed * dt
      }
      if (Math.abs(trail.at) > trail.room) {
        trail.at = Math.sign(trail.at) * trail.room
        trail.speed = 0
      }
      // Less than a fifth of a pixel, and hardly moving.
      if (!pull && Math.abs(trail.at) < 0.02 && Math.abs(trail.speed) < 0.1) {
        trail.at = 0
        trail.speed = 0
      }
      any = true
    }
    return any
  }

  function tick(now: number) {
    const elapsed = Math.max(1 / 240, (now - before) / 1000)
    // A slow machine sees the objects move slower, not leap. Their arrival is
    // laid out in time and can keep to it.
    const seconds = Math.min(1 / 30, elapsed)
    before = now
    look()
    if (composer?.work(performance.now() + SLICE)) {
      takeComposed(composer.best())
      composer = null
    }
    const drifting = drift(Math.min(0.1, elapsed))
    const moving = push(seconds) || drifting
    const swaying = sway(seconds, (view.top - lastTop) / elapsed)
    lastTop = view.top

    let changed = false
    for (const item of items) {
      const { body, seen } = item
      if (body.x === seen.x && body.y === seen.y && body.angle === seen.angle) {
        continue
      }
      changed = true
      see(item)
    }
    if (changed) {
      restless = true
      // Starting over, from the browser's own layout or from another spread,
      // the words glide to their first places.
      const over = !isSet
      if (over) set(FRESH)
      else set(MOVING, drifting ? ending : setting)
      flow!.aim(setting, over && !still)
      if (setting.lines > shownLines) sizePage(setting.lines)
      // A name would only flap about over the words.
      tag.style.visibility = 'hidden'
    } else if (restless && !moving) {
      // All is still again, so give the words their best setting.
      restless = false
      arena = null
      set(RESTING)
      flow!.aim(setting, !still)
      placeTag()
    }
    if (changed || swaying) drawThings()
    const busy = flow!.advance(seconds)
    flow!.draw()
    const awake =
      moving || swaying || busy || restless || grip || composer !== null
    frame = awake ? requestAnimationFrame(tick) : 0
    if (!frame) shrink()
  }

  function wake() {
    if (frame) return
    before = performance.now()
    frame = requestAnimationFrame(tick)
  }

  // --- the page itself -----------------------------------------------------

  const lowestNow = () =>
    Math.max(...sheet.shades.map((shade) => spanOf(shade)[1]))

  function heightFor(count: number) {
    const { baseline, line, em } = sheet.format
    const text = baseline + (count - 1) * line + em * TAIL
    return Math.ceil(Math.max(text, lowest + em * FOOT))
  }

  function sizePage(count: number) {
    shownLines = count
    const height = heightFor(count)
    stage.style.height = `${height}px`
    page = { left: 0, right: sheet.format.width, top: 0, bottom: height }
  }

  /** Take back spare lines, but only where nobody sees the page jump, and not
   *  from under an object. */
  function shrink() {
    if (setting.lines >= shownLines) return
    lowest = Math.min(lowestNow(), page.bottom - sheet.format.em * FOOT)
    if (heightFor(setting.lines) > view.top + view.height) {
      sizePage(setting.lines)
    }
  }

  // --- hands ---------------------------------------------------------------

  const find = (id: string) => items.find((item) => item.thing.id === id)

  function grab(id: string, clientX: number, clientY: number) {
    const item = find(id)
    if (!item) return
    const { body } = item
    composer = null
    item.arrival = null
    hand = { item, clientX, clientY }
    grip = { body, localX: 0, localY: 0, x: 0, y: 0 }
    look()
    const cos = Math.cos(body.angle)
    const sin = Math.sin(body.angle)
    const dx = grip.x - body.x
    const dy = grip.y - body.y
    grip.localX = dx * cos + dy * sin
    grip.localY = -dx * sin + dy * cos
  }

  /** Something adrift dips where it is tapped. */
  function poke(id: string, clientX: number) {
    const item = find(id)
    if (!item || still) return
    look()
    const { body, trail } = item
    trail.speed = POKE
    trail.lean = clientX + view.left < body.x ? -1 : 1
    wake()
  }

  /** Something that still glides stops under a finger. */
  function stop(id: string) {
    const body = find(id)?.body
    if (!body?.moving) return
    body.vx = 0
    body.vy = 0
    body.spin = 0
    body.moving = false
  }

  function pull(clientX: number, clientY: number) {
    if (!hand || !grip) return
    hand.clientX = clientX
    hand.clientY = clientY
    grip.body.moving = true
    wake()
  }

  function letGo() {
    const body = grip?.body
    grip = null
    hand = null
    return body
  }

  function release() {
    look()
    // The hand may have moved since the last frame, and here that counts.
    if (still && grip) push(0)
    const thrown = letGo()
    if (!thrown) return
    const top = Math.max(page.top, view.top)
    const bottom = Math.min(page.bottom, view.top + view.height)
    const bodies = items.map((item) => item.body)
    arena = {
      bounds: { ...page, top, bottom },
      bodies: new Set(
        bodies.filter(
          (body) => body === thrown || (body.y > top && body.y < bottom)
        )
      )
    }
    for (const body of bodies) noteOverhang(body, boundsOf(body))
    if (thrown.moving || still) wake()
  }

  /** An arrow key: a small push, or a plain step if motion is unwelcome. */
  function nudge(id: string, dx: number, dy: number) {
    const item = find(id)
    if (!item) return
    const { body } = item
    const { em } = sheet.format
    composer = null
    item.arrival = null
    arena = null
    if (still) {
      const x = body.x + dx * STEP * em
      const y = body.y + dy * STEP * em
      body.x = Math.min(Math.max(x, page.left), page.right)
      body.y = Math.min(Math.max(y, page.top), page.bottom)
    } else {
      if (dx) body.vx = dx * NUDGE * em
      if (dy) body.vy = dy * NUDGE * em
      body.moving = true
    }
    wake()
  }

  /** Show an object's name, or none. */
  function notice(id: string | null) {
    noticed = (id && find(id)) || null
    if (!noticed || restless) return
    look()
    placeTag()
  }

  function scrolled() {
    // The walls were the edges of the screen, and the screen has moved on.
    arena = null
    if (hand || !still) wake()
  }

  /** Somebody is about to search the page, or is back from doing so. */
  function searching(on: boolean) {
    if (!on) flow?.tighten()
    else if (!frame) flow?.loosen()
  }

  layout()

  return {
    layout,
    searching,
    grab,
    pull,
    release,
    poke,
    stop,
    nudge,
    notice,
    scrolled,
    destroy() {
      cancelAnimationFrame(frame)
      flow?.destroy()
      delete stage.dataset.ready
      delete passage.dataset.live
      stage.style.height = ''
      passage.style.lineHeight = ''
    }
  }
}
