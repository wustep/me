import { type Scene, world } from '../engine/scene'
import { DEEP, Keys } from './keys'

/** One light level. What's in the spot is drawn in one, the rest in another. */
type Kit = {
  red: string
  redLit: string
  redShade: string
  slate: string
  slateLit: string
  slateShade: string
  ink: string
  knob: string
  pale: string
  key: string
  keyShade: string
  keyEdge: string
  black: string
  blackLit: string
  wood: string
  woodShade: string
  led: string
  ledOff: string
}

const dayLit: Kit = {
  red: '#d62f3f',
  redLit: '#ec5358',
  redShade: '#a31b30',
  slate: '#474d5e',
  slateLit: '#606880',
  slateShade: '#343847',
  ink: '#14141b',
  knob: '#262833',
  pale: '#f1ece2',
  key: '#fffaf1',
  keyShade: '#d3cad3',
  keyEdge: '#a89ba9',
  black: '#17151c',
  blackLit: '#3a3745',
  wood: '#eab061',
  woodShade: '#b27534',
  led: '#ff7a5c',
  ledOff: '#5b2f3b'
}

const dayDim: Kit = {
  red: '#ad1f34',
  redLit: '#bd3040',
  redShade: '#83142a',
  slate: '#363a4a',
  slateLit: '#464b5f',
  slateShade: '#272a37',
  ink: '#100f16',
  knob: '#1c1d27',
  pale: '#c9bfbf',
  key: '#d9cbd0',
  keyShade: '#ab9cab',
  keyEdge: '#82728a',
  black: '#120f16',
  blackLit: '#2a2733',
  wood: '#c08a4c',
  woodShade: '#8b5729',
  led: '#ff6a50',
  ledOff: '#46232f'
}

const nightLit: Kit = {
  ...dayLit,
  red: '#c4263a',
  redLit: '#df444e',
  redShade: '#8c1429',
  key: '#ffeedd',
  keyShade: '#c9b3bd',
  keyEdge: '#8f7a8c'
}

const nightDim: Kit = {
  red: '#3d0a18',
  redLit: '#54111f',
  redShade: '#260510',
  slate: '#1a1b26',
  slateLit: '#272938',
  slateShade: '#101119',
  ink: '#08070c',
  knob: '#11111a',
  pale: '#6b5a66',
  key: '#5a4456',
  keyShade: '#3b2b3c',
  keyEdge: '#291c2c',
  black: '#0b080f',
  blackLit: '#1a1622',
  wood: '#6b4626',
  woodShade: '#3f2714',
  led: '#ff5f48',
  ledOff: '#2a121c'
}

const FAR = 1500

type Layout = {
  display: { x: number; y: number; w: number; h: number }
  /** The panel's top and bottom, then the keys' top and bottom. */
  panel: [number, number]
  keys: [number, number]
  keyWidth: number
  /** Where the lowest key starts; the pitch stick sits to its left. */
  keysFrom: number
  spot: { x: number; y: number; rx: number; ry: number }
}

const WIDE: Layout = {
  display: { x: -20, y: -262, w: 196, h: 126 },
  panel: [-402, -66],
  keys: [-26, 264],
  keyWidth: 62,
  keysFrom: -590,
  spot: { x: 156, y: -62, rx: 566, ry: 486 }
}

const TALL: Layout = {
  display: { x: 0, y: -376, w: 250, h: 162 },
  panel: [-562, 30],
  keys: [72, 406],
  keyWidth: 74,
  keysFrom: -1110,
  spot: { x: 40, y: -120, rx: 470, ry: 560 }
}

// Four chords, two bars, round and round: [when, key, how long], in beats.
// Keys are numbered from middle C, white and black together.
const PHRASE: readonly (readonly [number, number, number])[] = [
  [0, 0, 1.8],
  [0.5, 7, 1.3],
  [1, 16, 0.9],
  [1.5, 12, 0.5],
  [2, -3, 1.8],
  [2.5, 7, 1.3],
  [3, 12, 0.9],
  [3.5, 16, 0.5],
  [4, 5, 1.8],
  [4.5, 9, 1.3],
  [5, 17, 0.9],
  [5.5, 12, 0.5],
  [6, -5, 1.8],
  [6.5, 11, 1.3],
  [7, 14, 0.9],
  [7.5, 19, 0.5]
]
const PHRASE_BEATS = 8
const BEATS_PER_SECOND = 1.7

/** How far down a key is, from 0 to 1. */
function pressed(t: number, key: number): number {
  const beat = (t * BEATS_PER_SECOND) % PHRASE_BEATS
  let down = 0
  for (const [at, note, length] of PHRASE) {
    if (note !== key) continue
    const since = (beat - at + PHRASE_BEATS) % PHRASE_BEATS
    if (since < length) {
      down = Math.max(down, Math.min(1, since / 0.08, (length - since) / 0.14))
    }
  }
  return down
}

const WHITE = [0, 2, 4, 5, 7, 9, 11]
/** The keys' own shapes, for both layouts. */
const BLACK_LONG = 0.635
const BLACK_WIDE = 0.58
const BLACK_NUDGE = [-4, 4, 0, -5, 0, 5, 0]
const hasBlack = (i: number) => i % 7 !== 2 && i % 7 !== 6

const whiteAt = (l: Layout, i: number) => l.keysFrom + i * l.keyWidth
const blackAt = (l: Layout, i: number) =>
  whiteAt(l, i + 1) - (l.keyWidth * BLACK_WIDE) / 2 + BLACK_NUDGE[i % 7]!

/** The key at a point: twice its number, and one more for the black after it. */
function keyUnder(l: Layout, x: number, y: number): number | undefined {
  const [top, bottom] = l.keys
  if (y < top || y > bottom) return undefined
  const i = Math.floor((x - l.keysFrom) / l.keyWidth)
  if (i < 0) return undefined
  if (y < top + (bottom - top) * BLACK_LONG) {
    for (const n of [i, i - 1]) {
      const from = blackAt(l, Math.max(0, n))
      const isIn = x >= from && x < from + l.keyWidth * BLACK_WIDE
      if (n >= 0 && hasBlack(n) && isIn) return n * 2 + 1
    }
  }
  return i * 2
}

/** What a hand has done to the keyboard. */
type Hands = {
  keys: Keys
  /** How high each of the nine bars has been thrown. */
  bars: number[]
}

const BARS = 9

function listen(s: Scene, l: Layout): Hands {
  const hands = s.keep<Hands>(() => ({
    keys: new Keys(),
    bars: Array.from({ length: BARS }, () => 0)
  }))
  const { keys } = hands
  keys.step(s, 'keys', (x, y) => keyUnder(l, x, y))
  hands.bars = hands.bars.map((bar) => bar * Math.exp(-3.2 * s.dt))
  for (const key of keys.down) {
    // The bars leap where the note is, from low on the left to high: over as
    // many of them as are in view.
    const [first, reach] = s.tall ? [4.5, 350] : [0, 640]
    const f = (whiteAt(l, key / 2) + reach) / (2 * reach)
    const place = first + Math.min(1, Math.max(0, f)) * (BARS - 1 - first)
    for (const [i, bar] of hands.bars.entries()) {
      const near = Math.max(0, 1 - Math.abs(i - place) * 0.24)
      hands.bars[i] = Math.max(bar, (near * keys.depth.get(key)!) / DEEP)
    }
  }
  return hands
}

/** A part of the keyboard, the room it takes up, and how a light shows it. */
type Part = {
  x: number
  y: number
  w: number
  h: number
  draw: (k: Kit) => void
}

/** How far out of its room a part can look, for being raised off the panel. */
const SLACK = 40

/**
 * Lay down parts that don't overlap, each in the light it's in. Only what's on
 * the edge of the spot is drawn twice and clipped to it: a clip this big, with
 * the whole keyboard in it, is slow in Firefox.
 */
function lay(
  s: Scene,
  { dim, lit }: { dim: Kit; lit: Kit },
  { x, y, rx, ry }: Layout['spot'],
  parts: readonly Part[]
) {
  const edge: Part[] = []
  for (const part of parts) {
    const { w, h, draw } = part
    const reach = Math.max(w, h) / 2 + SLACK
    if (!s.sees(part.x + w / 2, part.y + h / 2, reach)) continue
    // Where its sides are, if the spot were a circle of radius 1 around 0.
    const left = (part.x - SLACK - x) / rx
    const right = (part.x + w + SLACK - x) / rx
    const top = (part.y - SLACK - y) / ry
    const bottom = (part.y + h + SLACK - y) / ry
    const far = Math.hypot(Math.max(-left, right), Math.max(-top, bottom))
    const near = Math.hypot(
      Math.max(left, -right, 0),
      Math.max(top, -bottom, 0)
    )
    draw(far < 1 ? lit : dim)
    if (far >= 1 && near < 1) edge.push(part)
  }
  if (edge.length === 0) return
  s.pen.clip(
    (p) => p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2),
    () => {
      for (const { draw } of edge) draw(lit)
    }
  )
}

function knob(s: Scene, x: number, y: number, r: number, turn: number): Part {
  const { pen } = s
  const from = Math.PI * 0.75
  const to = from + Math.PI * 1.5
  const at = from + Math.PI * 1.5 * turn
  return {
    x: x - r * 1.5,
    y: y - r * 1.5,
    w: r * 3,
    h: r * 3,
    draw(k) {
      // Its ring of lights, its shadow, then the cap standing up off the panel.
      const ring = (end: number, color: string) =>
        pen.line(
          (p) => p.arc(x, y, r * 1.36, from, end),
          color,
          r * 0.14,
          'butt'
        )
      ring(to, k.ledOff)
      ring(at, k.led)
      pen.circle(x + r * 0.26, y + r * 0.3, r, k.slateShade)
      for (const h of [0.006, 0.014]) s.at(h, () => pen.circle(x, y, r, k.ink))
      s.at(0.022, () => {
        pen.circle(x, y, r * 0.86, k.knob)
        pen.line(
          `M${x + Math.cos(at) * r * 0.28} ${y + Math.sin(at) * r * 0.28}L${x + Math.cos(at) * r * 0.8} ${y + Math.sin(at) * r * 0.8}`,
          k.pale,
          r * 0.15
        )
      })
    }
  }
}

const button = ({ pen }: Scene, x: number, y: number, on = false): Part => ({
  x: x - 21,
  y: y - 26,
  w: 44,
  h: 42,
  draw(k) {
    pen.box(x - 19, y - 9, 42, 24, k.slateShade, 6)
    pen.box(x - 21, y - 12, 42, 24, on ? k.pale : k.knob, 6)
    pen.box(x - 21, y - 26, 42, 5, on ? k.led : k.ledOff, 2)
  }
})

const section = (
  { pen }: Scene,
  x: number,
  y: number,
  w: number,
  h: number
): Part => ({
  x,
  y,
  w,
  h,
  draw(k) {
    pen.box(x, y, w, h, k.slateShade, 16)
    pen.box(x, y, w - 5, h - 6, k.slate, 16)
    pen.box(x + 24, y + 20, Math.min(96, w * 0.3), 9, k.pale, 2)
  }
})

/** Nine drawbars, as columns of lights. */
const drawbars = (
  { pen, t }: Scene,
  x: number,
  y: number,
  pitch: number,
  rows: number,
  step: number,
  hands: Hands
): Part[] =>
  [8, 6, 7, 4, 2, 5, 3, 1, 5].map((level, i) => {
    const sway = Math.sin(t * 0.9 + i * 1.7) * 0.8
    const thrown = hands.bars[i]!
    const idle = (level + sway) * (1 - hands.keys.hush * 0.6)
    const lit = Math.round(Math.max(1, Math.min(rows, idle + thrown * rows)))
    const cx = x + i * pitch
    const slot = {
      x: cx - pitch * 0.34,
      y: y - 6,
      w: pitch * 0.68,
      h: rows * step + 8
    }
    return {
      ...slot,
      draw(k) {
        pen.box(slot.x, slot.y, slot.w, slot.h, k.ink, 6)
        for (let r = 0; r < rows; r++) {
          pen.box(
            cx - pitch * 0.22,
            y + r * step,
            pitch * 0.44,
            step * 0.66,
            r < lit ? k.led : k.ledOff,
            2
          )
        }
      }
    }
  })

/** The bed that the keys are in, the white ones, and the black over those. */
function keyboard(s: Scene, l: Layout, keys: Keys) {
  const { pen } = s
  const [top, bottom] = l.keys
  const w = l.keyWidth
  const count = Math.ceil((FAR - l.keysFrom) / w)
  // The lowest key drawn is a C; middle C is as near the spot as we can get.
  const middle = Math.round((l.spot.x - 200 - l.keysFrom) / w / 7) * 7
  const keyNumber = (i: number) =>
    WHITE[i % 7]! + 12 * Math.floor((i - middle) / 7)
  /** The further down of what the phrase and the hand make it. */
  const depth = (key: number, number: number) =>
    Math.max(pressed(s.t, number) * (1 - keys.hush), keys.depth.get(key) ?? 0)

  const bed: Part = {
    x: l.keysFrom - 10,
    y: top - 14,
    w: FAR * 2,
    h: bottom - top + 26,
    draw(k) {
      pen.box(bed.x, bed.y, bed.w, bed.h, k.ink)
      // Red felt behind the keys.
      pen.box(bed.x, bed.y, bed.w, 9, k.redShade)
    }
  }
  const white: Part[] = []
  const black: Part[] = []
  const long = (bottom - top) * BLACK_LONG
  const bw = w * BLACK_WIDE
  for (let i = 0; i < count; i++) {
    const x = whiteAt(l, i)
    const down = depth(i * 2, keyNumber(i))
    white.push({
      x,
      y: top,
      w,
      h: bottom - top,
      draw(k) {
        const foot = bottom - down * 7
        pen.box(x + 1, top, w - 2, foot - top, k.key, 6)
        pen.box(x + 1, foot - 9, w - 2, 9, k.keyShade, 5)
        if (down > 0) {
          // A key that's down is in the shadow of the one to its left.
          pen.box(x + 1, top, 11 * down, foot - top - 3, k.keyShade)
        }
        pen.box(x + w - 2.5, top, 2.5, bottom - top, k.keyEdge)
      }
    })
    if (hasBlack(i)) {
      const sunk = Math.min(1, depth(i * 2 + 1, keyNumber(i) + 1))
      black.push(blackKey(s, blackAt(l, i), top, bw, long, sunk))
    }
  }
  return { bed, white, black }
}

function blackKey(
  s: Scene,
  x: number,
  top: number,
  w: number,
  long: number,
  down: number
): Part {
  const { pen } = s
  const lift = 1 - down * 0.75
  return {
    x,
    y: top - 4,
    w: w + 17,
    h: long + 17,
    draw(k) {
      pen.fill(
        `M${x + w} ${top}L${x + w + 17 * lift} ${top + 6}L${x + w + 17 * lift} ${top + long + 13 * lift}L${x + 10 * lift} ${top + long + 13 * lift}L${x} ${top + long}L${x + w} ${top + long}Z`,
        k.keyShade
      )
      for (const h of [0, 0.007]) {
        s.at(h * lift, () => pen.box(x, top - 4, w, long + 4, k.black, 5))
      }
      s.at(0.014 * lift, () => {
        pen.box(x + 4, top - 4, w - 8, long - 10 + down * 6, k.blackLit, 4)
        pen.box(x + 7, top - 4, w - 11, long - 13 + down * 6, k.black, 4)
      })
    }
  }
}

function pitchStick(s: Scene, x: number, y: number): Part {
  const { pen } = s
  const lean = Math.sin(s.t * 0.7) * 3
  return {
    x: x - 38,
    y: y - 60,
    w: 76,
    h: 190,
    draw(k) {
      pen.box(x - 38, y - 60, 76, 190, k.redShade, 12)
      pen.box(x - 32, y - 52, 64, 174, k.ink, 9)
      pen.box(x + 12 + lean, y - 34, 30, 150, k.ink, 6)
      for (const h of [0.004, 0.012, 0.02]) {
        s.at(h, () => pen.box(x - 17 + lean, y - 44, 34, 152, k.woodShade, 8))
      }
      s.at(0.028, () => {
        pen.box(x - 17 + lean, y - 44, 34, 152, k.wood, 8)
        pen.box(x + 9 + lean, y - 44, 8, 152, k.woodShade, 4)
      })
    }
  }
}

const wheel = ({ pen }: Scene, x: number, y: number): Part => ({
  x: x - 30,
  y: y - 60,
  w: 60,
  h: 190,
  draw(k) {
    pen.box(x - 30, y - 60, 60, 190, k.redShade, 12)
    pen.box(x - 24, y - 52, 48, 174, k.ink, 9)
    for (let i = 0; i < 11; i++) {
      const a = ((i + 0.5) / 11) * Math.PI
      pen.box(
        x - 18,
        y + 35 - Math.cos(a) * 78,
        36,
        9 * Math.sin(a) + 1,
        k.blackLit,
        2
      )
    }
  }
})

/** The display's frame. What's on it is the next world. */
function screen({ pen }: Scene, { display }: Layout): Part {
  const bezel = 17
  const w = display.w + bezel * 2
  const h = display.h + bezel * 2
  const x = display.x - w / 2
  const y = display.y - h / 2
  return {
    x,
    y,
    w: w + 7,
    h: h + 9,
    draw(k) {
      pen.box(x + 7, y + 9, w, h, k.slateShade, 12)
      pen.box(x, y, w, h, k.ink, 12)
    }
  }
}

/** The red body, which everything else is set into. */
const body = ({ pen }: Scene, l: Layout): Part => ({
  x: -FAR,
  y: -1500,
  w: FAR * 2,
  h: 3000,
  draw(k) {
    pen.box(-FAR, -1500, FAR * 2, 3000, k.red)
    pen.box(-FAR, l.panel[0] - 18, FAR * 2, 5, k.redLit)
    pen.box(-FAR, l.keys[1] + 12, FAR * 2, 9, k.redShade)
  }
})

function board(
  s: Scene,
  kits: { dim: Kit; lit: Kit },
  l: Layout,
  hands: Hands
) {
  const [top, bottom] = l.panel
  const d = l.display
  const { bed, white, black } = keyboard(s, l, hands.keys)
  const panels = [bed]
  const controls = [screen(s, l), ...white]

  if (s.tall) {
    const low = top + 406
    panels.push(
      section(s, -620, top, 440, 390),
      section(s, -164, top, 640, 390),
      section(s, -620, low, 440, bottom - low),
      section(s, -164, low, 640, bottom - low),
      // Only seen while it's still a picture on the screen of the Mac.
      section(s, -1076, top, 440, 390),
      section(s, -1076, low, 440, bottom - low),
      section(s, 492, top, 584, 390),
      section(s, 492, low, 584, bottom - low)
    )
    controls.push(...drawbars(s, -560, top + 74, 42, 10, 28, hands))
    for (const [i, x] of [-556, -452, -348, -244].entries())
      controls.push(knob(s, x, top + 512, 36, [0.3, 0.7, 0.5, 0.82][i]!))
    for (const [i, x] of [-88, 26, 140, 254, 368].entries())
      controls.push(knob(s, x, top + 512, 36, [0.62, 0.35, 0.8, 0.5, 0.2][i]!))
    for (const [i, x] of [-1000, -856, -712].entries()) {
      controls.push(
        knob(s, x, top + 130, 44, [0.4, 0.75, 0.3][i]!),
        button(s, x, top + 290, i === 0),
        button(s, x, top + 512, i === 2)
      )
    }
    for (const [i, x] of [580, 716, 852, 988].entries()) {
      controls.push(
        knob(s, x, top + 130, 44, [0.6, 0.25, 0.8, 0.5][i]!),
        knob(s, x, top + 270, 36, [0.3, 0.6, 0.45, 0.7][i]!),
        button(s, x, top + 512, i % 2 === 1)
      )
    }
    // The big dial beside the display, and the keys beneath.
    controls.push(knob(s, 262, d.y + 6, 62, 0.44))
    for (const [i, x] of [-90, -30, 30, 90].entries())
      controls.push(button(s, x, d.y + 154, i === 1))
  } else {
    const h = bottom - top
    panels.push(
      section(s, -1180, top, 400, h),
      section(s, -764, top, 420, h),
      section(s, -328, top, 616, h),
      section(s, 304, top, 420, h),
      section(s, 740, top, 560, h),
      pitchStick(s, -738, 92),
      wheel(s, -646, 92)
    )
    for (const [i, x] of [-1100, -980, -860].entries()) {
      controls.push(
        knob(s, x, top + 122, 32, [0.2, 0.6, 0.4][i]!),
        button(s, x, top + 262, i === 1)
      )
    }
    controls.push(...drawbars(s, -720, top + 62, 41, 10, 24, hands))
    for (const [i, x] of [368, 484, 600].entries()) {
      controls.push(
        knob(s, x + 28, top + 116, 34, [0.55, 0.8, 0.35][i]!),
        knob(s, x + 28, top + 238, 34, [0.7, 0.25, 0.6][i]!)
      )
    }
    for (const [i, x] of [810, 920, 1030, 1140].entries()) {
      controls.push(
        knob(s, x + 10, top + 122, 32, [0.3, 0.5, 0.9, 0.4][i]!),
        button(s, x + 10, top + 262, i % 2 === 0)
      )
    }
    controls.push(knob(s, 206, d.y + 4, 46, 0.44))
    for (const [i, x] of [-90, -30, 30, 90].entries())
      controls.push(button(s, d.x + x * 0.98, d.y + 138, i === 1))
    for (const i of [0, 1, 2, 3]) {
      const x = -274 + (i % 2) * 66
      controls.push(button(s, x, d.y - 34 + Math.floor(i / 2) * 72, i === 2))
    }
  }

  // From the bottom up, because what's in the light is only drawn once.
  for (const parts of [[body(s, l)], panels, controls, black]) {
    lay(s, kits, l.spot, parts)
  }
}

export const stagebench = world({
  id: 'stagebench',
  ground: { day: '#c42a3b', night: '#5d1020' },
  ink: {
    top: { day: '#fff6ee', night: '#ffe9dc' },
    foot: { day: '#fff6ee', night: '#ffe9dc' }
  },
  portal: (tall) => {
    const { x, y, w, h } = (tall ? TALL : WIDE).display
    return { x, y, w, h, r: 5 }
  },
  rows: (tall) => {
    const { keys, keysFrom } = tall ? TALL : WIDE
    const [y, bottom] = keys
    return [{ name: 'keys', x: keysFrom, y, w: FAR - keysFrom, h: bottom - y }]
  },
  palette: {
    day: { dim: dayDim, lit: dayLit },
    night: { dim: nightDim, lit: nightLit }
  },
  draw(s, c) {
    const l = s.tall ? TALL : WIDE
    board(s, c, l, listen(s, l))
    s.next()
  }
})
