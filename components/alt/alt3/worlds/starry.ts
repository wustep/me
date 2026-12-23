import type { Pen } from '../engine/pen'
import {
  bend,
  type Field,
  streamlines,
  strokePath,
  type Trail,
  trailOf
} from '../engine/flow'
import { ease } from '../engine/play'
import { outline, type Scene, world } from '../engine/scene'

const TAU = Math.PI * 2

const day = {
  sky: '#2a53bb',
  strokes: ['#1f3f9d', '#3f6fd6', '#6f9fea', '#a9cbf5', '#e4eefb', '#ffd968'],
  moonRings: ['#ffcf4a', '#ffe38d', '#fff3c4', '#a9cbf5', '#6f9fea'],
  star: '#fff6cf',
  starRings: ['#ffd44f', '#fff0b3', '#c5dcf8'],
  far: '#1f3f97',
  farLit: '#3159b8',
  hill: '#18327f',
  hillLit: '#2a4da6',
  near: '#102361',
  roof: '#0b1a4c',
  wall: '#3f66bd',
  wallShade: '#233f8c',
  window: '#ffd24a',
  windowDim: '#8f8a5e',
  tree: '#0c1840',
  treeMid: '#122250',
  treeLit: '#24406f',
  treeWarm: '#5d5438'
}

const night: typeof day = {
  sky: '#101f5c',
  strokes: ['#0b1645', '#1c3585', '#2f57b3', '#5c8bd8', '#b6d2f5', '#ffc93d'],
  moonRings: ['#ffb92e', '#ffd766', '#ffeeb0', '#5c8bd8', '#2f57b3'],
  star: '#fffbe6',
  starRings: ['#ffc531', '#ffe894', '#7fa9e6'],
  far: '#0d1a4d',
  farLit: '#1a2f74',
  hill: '#0a143d',
  hillLit: '#142660',
  near: '#070d2b',
  roof: '#050920',
  wall: '#1e3272',
  wallShade: '#101d4b',
  window: '#ffc42e',
  windowDim: '#574f3c',
  tree: '#050a20',
  treeMid: '#08102c',
  treeLit: '#132248',
  treeWarm: '#3b3524'
}

type Colors = typeof day
type Swirl = { x: number; y: number; r: number; way: 1 | -1 }
type Star = { x: number; y: number; r: number }

type Layout = {
  moon: { x: number; y: number; r: number }
  swirls: readonly Swirl[]
  stars: readonly Star[]
  box: { x: number; y: number; w: number; h: number }
  gap: number
  /** Where the land starts at its lowest. */
  land: number
  /** Above here, the strokes are only the darker blues. */
  quiet: number
  /** How far the near land climbs behind the title, before the village. */
  rise: number
  village: { x: number; y: number; s: number }
  tree: { x: number; y: number; s: number }
}

const WIDE: Layout = {
  moon: { x: 372, y: -214, r: 98 },
  swirls: [
    { x: -130, y: -128, r: 210, way: 1 },
    { x: 118, y: 34, r: 128, way: 1 }
  ],
  stars: [
    { x: -520, y: -356, r: 20 },
    { x: -330, y: -318, r: 24 },
    { x: 62, y: -402, r: 22 },
    { x: 640, y: -30, r: 22 },
    { x: -354, y: 56, r: 30 },
    { x: -700, y: -60, r: 20 },
    { x: 716, y: -338, r: 20 },
    { x: 1000, y: -210, r: 26 },
    { x: -1020, y: -260, r: 26 },
    { x: 1180, y: 20, r: 20 }
  ],
  box: { x: -1300, y: -760, w: 2600, h: 1040 },
  gap: 21,
  land: 170,
  quiet: -424,
  rise: 92,
  village: { x: 250, y: 276, s: 1 },
  tree: { x: -640, y: 560, s: 1.18 }
}

const TALL: Layout = {
  moon: { x: 118, y: -372, r: 112 },
  swirls: [
    { x: -96, y: -80, r: 200, way: 1 },
    { x: 168, y: 92, r: 118, way: 1 }
  ],
  stars: [
    { x: -286, y: -520, r: 22 },
    { x: -100, y: -560, r: 20 },
    { x: 286, y: -142, r: 24 },
    { x: -64, y: 126, r: 26 },
    { x: -300, y: -300, r: 22 },
    { x: -560, y: -470, r: 26 },
    { x: 540, y: -420, r: 26 },
    { x: 610, y: 40, r: 22 }
  ],
  box: { x: -930, y: -930, w: 1860, h: 1330 },
  gap: 21,
  land: 200,
  quiet: -574,
  rise: 0,
  village: { x: 120, y: 326, s: 1.06 },
  tree: { x: -262, y: 720, s: 1.2 }
}

const smooth = (f: number) => {
  const x = Math.min(1, Math.max(0, f))
  return x * x * (3 - 2 * x)
}

/** Which way the paint goes at each point of the sky. */
function fieldOf(l: Layout): Field {
  const whorls = [
    ...l.swirls.map((w) => ({ ...w, inward: 0.32, reach: w.r })),
    { ...l.moon, way: 1 as const, inward: 0, reach: l.moon.r * 1.9 },
    ...l.stars.map((s) => ({
      ...s,
      way: 1 as const,
      inward: 0,
      reach: s.r * 3.2
    }))
  ]
  return (x, y) => {
    // A long swell from left to right, steeper towards the land.
    const slope =
      Math.sin(x * 0.0042 + 0.8) * 0.5 + Math.sin(x * 0.0021 + y * 0.004) * 0.35
    let vx = 0.55
    let vy = slope * 0.55
    for (const w of whorls) {
      const dx = x - w.x
      const dy = y - w.y
      const d = Math.hypot(dx, dy) || 1
      const pull = 2.4 * Math.exp(-((d / w.reach) ** 2))
      vx += (pull * (-dy * w.way - dx * w.inward)) / d
      vy += (pull * (dx * w.way - dy * w.inward)) / d
    }
    const n = Math.hypot(vx, vy) || 1
    return [vx / n, vy / n]
  }
}

/** One colour of the sky: all of its strokes as one path, and each by itself. */
type Tone = { all: string; trails: Trail[] }

function paintSky(l: Layout): Tone[] {
  const clearings = [
    { ...l.moon, r: l.moon.r * 1.86 },
    ...l.stars.map((s) => ({ ...s, r: s.r * 3 }))
  ]
  const open = (x: number, y: number) =>
    clearings.every((c) => (x - c.x) ** 2 + (y - c.y) ** 2 > c.r * c.r)
  const lines = streamlines(fieldOf(l), l.box, l.gap, {
    shortest: 60,
    longest: 900,
    open
  })
  const tones: Tone[] = Array.from({ length: 6 }, () => ({
    all: '',
    trails: []
  }))
  for (const [i, line] of lines.entries()) {
    const mid = line.points[Math.floor(line.points.length / 2)]!
    // Paler near the swirls' arms and low down; yellow close to the lights.
    const roll = (Math.sin(i * 12.9898) * 43_758.5453) % 1
    let light = 0.24 + Math.abs(roll) * 0.42
    for (const w of l.swirls) {
      const d = Math.hypot(mid[0] - w.x, mid[1] - w.y) / w.r
      light +=
        Math.exp(-((d - 0.55) ** 2) * 3) * (0.3 + 0.3 * Math.cos(d * 8.5 - 1))
    }
    light += 0.4 * Math.max(0, 1 - Math.abs(mid[1] - (l.land - 90)) / 150)
    light -= 0.22 * Math.max(0, (-mid[1] - 300) / 300)
    // Along the top the sky keeps to its deepest blues, under the page's links.
    const high = line.points.some(([, y]) => y < l.quiet)
    let tone = Math.max(0, Math.min(high ? 1 : 4, Math.floor(light * 5)))
    const lamp = Math.min(
      ...clearings.map((c) => Math.hypot(mid[0] - c.x, mid[1] - c.y) - c.r)
    )
    if (!high && lamp < 34 && Math.abs(roll) > 0.35) tone = 5
    tones[tone]!.all += strokePath(line)
    tones[tone]!.trails.push(trailOf(line))
  }
  return tones
}

const skies: { wide?: Tone[]; tall?: Tone[] } = {}
/** Laid out once, the first time it's wanted. */
export function starrySky(tall: boolean): Tone[] {
  const key = tall ? 'tall' : 'wide'
  return (skies[key] ??= paintSky(tall ? TALL : WIDE))
}

/** How long each colour's dashes are, how wide, and how fast they drift. */
const DASHES = [
  { on: 70, width: 12, drift: 14 },
  { on: 62, width: 12.5, drift: 17 },
  { on: 54, width: 12, drift: 21 },
  { on: 48, width: 11, drift: 25 },
  { on: 40, width: 9.5, drift: 28 },
  { on: 34, width: 10.5, drift: 22 }
] as const
const BETWEEN = 26

/** How far around a new star the strokes make way for it. */
const REACH = 236
/** How many can be left in the sky, and for how long, in beats. */
const MOST = 3
const LASTS = 18

/** A star that comes out under the pointer, or was left there by a press. */
type Visitor = { x: number; y: number; on: number; since: number }
type Sky = { mine: Visitor; left: Visitor[] }

/** The sky around new stars, drawn over again with its strokes pushed aside. */
function makeWay(
  s: Scene,
  c: Colors,
  sky: readonly Tone[],
  stars: readonly Visitor[]
) {
  const { pen, t } = s
  const move = (px: number, py: number): readonly [number, number] => {
    for (const { x, y, on } of stars) {
      const dx = px - x
      const dy = py - y
      const d = Math.hypot(dx, dy)
      if (d >= REACH || d < 0.01) continue
      const q = 1 - d / REACH
      const out = 1 + (55 * on * q * q) / d
      const turn = 0.5 * on * q * q
      const cos = Math.cos(turn) * out
      const sin = Math.sin(turn) * out
      px = x + dx * cos - dy * sin
      py = y + dx * sin + dy * cos
    }
    return [px, py]
  }
  pen.clip(
    (p) => {
      for (const { x, y } of stars) {
        p.moveTo(x + REACH, y)
        p.arc(x, y, REACH, 0, TAU)
      }
    },
    () => {
      for (const { x, y } of stars) pen.circle(x, y, REACH + 2, c.sky)
      for (const [i, { trails }] of sky.entries()) {
        const { on: long, width, drift } = DASHES[i]!
        const each = long + BETWEEN
        const start = (t * drift) % each
        pen.line(
          (p) => {
            for (const trail of trails) {
              const isNear = stars.some(
                ({ x, y }) =>
                  Math.hypot(trail.cx - x, trail.cy - y) <
                  REACH + trail.r + width
              )
              if (!isNear) continue
              const total = trail.far.at(-1)!
              for (let from = start - each; from < total; from += each) {
                const to = Math.min(total, from + long)
                if (to > 0) bend(p, trail, Math.max(0, from), to, move)
              }
            }
          },
          c.strokes[i]!,
          width
        )
      }
    }
  )
}

function rings(
  s: Scene,
  x: number,
  y: number,
  from: number,
  step: number,
  colors: readonly string[],
  width: number,
  swell: number
) {
  for (const [i, color] of colors.entries()) {
    const r = from + i * step + swell * (i + 1)
    const around = TAU * r
    const count = Math.max(5, Math.round(around / (width * 5.2)))
    const each = around / count
    s.pen.line((p) => p.arc(x, y, r, 0, TAU), color, width, 'round', {
      on: each * 0.56,
      off: each * 0.44,
      shift: s.t * (i % 2 ? 9 : 13) + i * 17
    })
  }
}

/**
 * The cypress is a stack of flames, back to front: where each one starts,
 * where its tip is, how thick it is at the foot and how much it wavers.
 */
const FLAMES: readonly (readonly [
  x: number,
  tipX: number,
  tipY: number,
  thick: number,
  waver: number
])[] = [
  [-6, -44, -900, 128, 26],
  [-104, -128, -520, 92, 18],
  [96, 84, -590, 96, -20],
  [-168, -214, -250, 78, 14],
  [172, 214, -300, 82, -14],
  [-58, -92, -690, 84, -18],
  [48, 28, -720, 84, 20],
  [132, 146, -430, 66, 13],
  [-132, -160, -360, 62, -13],
  [4, -20, -560, 74, 16]
]
const FOOT = 1500

/** One flame's outline, and the strokes that run up inside it. */
function flame(
  [x, tipX, tipY, thick, waver]: (typeof FLAMES)[number],
  n: number
) {
  const steps = 18
  const at = (f: number, side: number) => {
    const y = 120 + (tipY - 120) * f
    const sway = waver * Math.sin(f * 9 + n) * (1 - f * 0.4)
    const half =
      thick * (1 - f) ** 0.72 * (1 + 0.14 * Math.sin(f * 13 + n * 2 + side))
    return `${(x + (tipX - x) * f + sway + half * side).toFixed(1)} ${y.toFixed(1)}`
  }
  const up = Array.from({ length: steps }, (_, i) => at(i / steps, -1))
  const down = Array.from({ length: steps }, (_, i) =>
    at(1 - (i + 1) / steps, 1)
  )
  // Strokes run up inside it. They start above the title, which goes at its
  // foot, and give out where the flame gets too narrow for them.
  const strokes = (sides: readonly number[]) =>
    sides
      .map((side) => {
        const from = (430 + ((n * 53 + side * 90) % 60)) / (120 - tipY)
        const end = 0.95 - Math.abs(side) * 0.16
        const points = Array.from(
          { length: steps * 2 },
          (_, i) => i / steps / 2
        )
          .filter((f) => f >= from && f <= end)
          .map((f) => at(f, side))
        return points.length > 2 ? `M${points.join('L')}` : ''
      })
      .join('')
  return {
    shape: `M${x - thick} ${FOOT}L${up.join('L')}L${tipX} ${tipY}L${down.join('L')}L${x + thick} ${FOOT}Z`,
    cool: strokes([-0.62, -0.2, 0.58]),
    warm: strokes([0.2])
  }
}

const CYPRESS = FLAMES.map(flame)

/** The new stars there are now: the pointer's own, and those it left. */
function visit(s: Scene, l: Layout): Visitor[] {
  const { hand, dt } = s
  const sky = s.keep<Sky>(() => ({
    mine: { x: 0, y: 0, on: 0, since: 0 },
    left: []
  }))
  const { mine, left } = sky
  /** How much room there is for another star at a point. */
  const room = (x: number, y: number, others: readonly Visitor[]) =>
    Math.min(
      smooth((y - l.quiet - 30) / 90),
      ...[l.moon, ...l.stars, ...others.map((v) => ({ ...v, r: 19 }))].map(
        (at, i) =>
          smooth(
            (Math.hypot(x - at.x, y - at.y) - at.r * (i ? 3 : 1.9) - 20) / 50
          )
      )
    )

  const press = s.pressed('sky')
  if (press) {
    const { x, y } = press
    if (room(x, y, left) > 0.6 && y < l.land - 10) {
      left.push({ x, y, on: Math.max(mine.on, 0.35), since: 0 })
      mine.on = 0
      if (left.length > MOST) left[0]!.since = Math.max(left[0]!.since, LASTS)
    }
  }
  for (const star of left) {
    star.since += dt * TEMPO
    star.on = ease(star.on, star.since < LASTS ? 1 : 0, 6, dt)
  }
  sky.left = left.filter((v) => v.on > 0.02)

  if (hand.on > 0) {
    if (mine.on < 0.03) Object.assign(mine, { x: hand.x, y: hand.y })
    mine.x = ease(mine.x, hand.x, 9, dt)
    mine.y = ease(mine.y, hand.y, 9, dt)
  }
  const want = hand.on > 0 ? hand.on * room(mine.x, mine.y, sky.left) : 0
  mine.on = ease(mine.on, want, 7, dt)
  mine.since = 2
  return [mine, ...sky.left].filter((v) => v.on > 0.02)
}

const TEMPO = 1.6

/** The village plays along: whether the window on this step is lit. */
function isLit(beat: number, step: number): boolean {
  const since = (((beat - step) % 8) + 8) % 8
  return since < 1 || (step * 3) % 8 < 3
}

function house(
  pen: Pen,
  c: Colors,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: boolean
) {
  pen.box(x, y - h, w, h, c.wall)
  pen.box(x + w * 0.58, y - h, w * 0.42, h, c.wallShade)
  pen.fill(
    `M${x - 7} ${y - h}L${x + w * 0.3} ${y - h - w * 0.42}H${x + w * 0.72}L${x + w + 7} ${y - h}Z`,
    c.roof
  )
  pen.box(
    x + w * 0.2,
    y - h * 0.62,
    w * 0.22,
    h * 0.36,
    lit ? c.window : c.windowDim
  )
}

export const starry = world({
  id: 'starry-sequencer',
  ground: { day: '#2a53bb', night: '#101f5c' },
  ink: {
    top: { day: '#ffffff', night: '#fff3c9' },
    foot: { day: '#fff3c9', night: '#ffe9a6' }
  },
  portal: (tall) => {
    const { x, y, r } = (tall ? TALL : WIDE).moon
    return { x, y, rx: r, ry: r }
  },
  toys: (tall) => {
    const { quiet, land } = tall ? TALL : WIDE
    const top = quiet + 40
    return [{ name: 'sky', d: outline.box(-1300, top, 2600, land - top) }]
  },
  palette: { day, night },
  draw(s, c) {
    const { pen, t } = s
    const l = s.tall ? TALL : WIDE
    pen.box(-1900, -1600, 3800, 3200, c.sky)

    const sky = starrySky(s.tall)
    for (const [i, { all }] of sky.entries()) {
      if (!all) continue
      const { on, width, drift } = DASHES[i]!
      pen.line(all, c.strokes[i]!, width, 'round', {
        on,
        off: BETWEEN,
        shift: -t * drift
      })
    }

    const visitors = visit(s, l)
    if (visitors.length > 0) makeWay(s, c, sky, visitors)

    // The stars and the village windows keep the same slow beat.
    const beat = t * TEMPO
    const lit = (step: number) => isLit(beat, step)
    for (const [i, star] of l.stars.entries()) {
      if (!s.sees(star.x, star.y, star.r * 3.4)) continue
      const since =
        (((beat - i) % l.stars.length) + l.stars.length) % l.stars.length
      const near =
        s.hand.on * (1 - Math.hypot(s.hand.x - star.x, s.hand.y - star.y) / 80)
      const pulse = Math.max(Math.exp(-since * 1.6), smooth(near) * 0.8)
      pen.circle(star.x, star.y, star.r * (0.92 + pulse * 0.34), c.star)
      rings(
        s,
        star.x,
        star.y,
        star.r * 1.55,
        star.r * 0.56,
        c.starRings,
        star.r * 0.36,
        pulse * 2.4
      )
    }

    for (const { x, y, on, since } of visitors) {
      const pulse = Math.exp(-(since % 4) * 1.6)
      const r = 17.5 * on
      if (r < 1) continue
      pen.circle(x, y, r * (0.92 + pulse * 0.34), c.star)
      rings(s, x, y, r * 1.55, r * 0.56, c.starRings, r * 0.36, pulse * 2)
    }

    rings(
      s,
      l.moon.x,
      l.moon.y,
      l.moon.r * 1.13,
      l.moon.r * 0.155,
      c.moonRings,
      11.5,
      0
    )
    s.next()

    // The land, in planes that come towards you.
    const y = l.land
    s.at(0.05, () => {
      pen.fill(
        `M-1900 ${y + 30}C-1200 ${y - 40} -900 ${y + 60} -560 ${y + 20}C-380 ${y - 4} -250 ${y - 66} -90 ${y + 26}C40 ${y + 80} 160 ${y + 10} 300 ${y - 60}C440 ${y - 130} 560 ${y - 104} 700 ${y - 190}C900 ${y - 300} 1300 ${y - 160} 1900 ${y - 220}V1700H-1900Z`,
        c.far
      )
      pen.line(
        `M-420 ${y + 40}C-320 ${y + 10} -240 ${y - 10} -120 ${y + 62}M180 ${y + 60}C320 ${y + 10} 420 ${y - 60} 600 ${y - 66}M260 ${y + 80}C400 ${y + 30} 520 ${y - 14} 700 ${y - 70}M560 ${y - 6}C660 ${y - 40} 760 ${y - 110} 940 ${y - 130}`,
        c.farLit,
        12,
        'round',
        { on: 58, off: 30 }
      )
    })
    s.at(0.1, () => {
      pen.fill(
        `M-1900 ${y + 90}C-1000 ${y + 30} -600 ${y + 130} -200 ${y + 96}C100 ${y + 60} 300 ${y + 60} 520 ${y + 16}C800 ${y - 40} 1200 ${y - 30} 1900 ${y - 60}V1700H-1900Z`,
        c.hill
      )
      pen.line(
        `M-300 ${y + 126}C-60 ${y + 100} 40 ${y + 90} 160 ${y + 84}M330 ${y + 72}C460 ${y + 50} 600 ${y + 20} 760 ${y + 4}M420 ${y + 92}C560 ${y + 66} 700 ${y + 44} 900 ${y + 30}`,
        c.hillLit,
        12,
        'round',
        { on: 52, off: 30 }
      )
    })
    s.at(0.15, () => {
      pen.put({ x: l.village.x, y: l.village.y, s: l.village.s }, () => {
        house(pen, c, -262, 0, 76, 42, lit(0))
        house(pen, c, 208, -6, 84, 46, lit(5))
        house(pen, c, 318, 6, 70, 38, lit(6))
        house(pen, c, 402, -4, 92, 44, lit(7))
        house(pen, c, -366, 8, 84, 40, lit(4))
        // The church, with the steeple up against the sky.
        pen.fill('M-6 -92L10 -262L26 -92Z', c.roof)
        pen.box(-10, -96, 40, 100, c.wall)
        pen.box(12, -96, 18, 100, c.wallShade)
        pen.box(30, -58, 96, 62, c.wall)
        pen.fill('M24 -58L48 -98H112L134 -58Z', c.roof)
        pen.box(52, -38, 15, 24, lit(2) ? c.window : c.windowDim)
        pen.box(86, -38, 15, 24, lit(3) ? c.window : c.windowDim)
        house(pen, c, -160, 4, 88, 50, lit(1))
        house(pen, c, 126, 6, 66, 36, lit(4))
      })
      const f = l.village.y + 2
      const r = f - l.rise
      pen.fill(
        `M-1900 ${r - 20}C-1100 ${r - 34} -700 ${r - 18} -420 ${r - 6}C-300 ${r} -200 ${r + l.rise * 0.1} -150 ${f - 6 - l.rise * 0.36}C-110 ${f - 8} -60 ${f - 6} 0 ${f - 6}C300 ${f - 6} 500 ${f + 10} 900 ${f - 14}C1300 ${f - 34} 1600 ${f - 6} 1900 ${f - 20}V1700H-1900Z`,
        c.near
      )
    })

    // The cypress is nearest, and first to go by.
    s.at(0.3, () =>
      pen.put({ x: l.tree.x, y: l.tree.y, s: l.tree.s }, () => {
        for (const [i, { shape, cool, warm }] of CYPRESS.entries()) {
          pen.fill(shape, i % 2 ? c.treeMid : c.tree)
          pen.line(cool, c.treeLit, 7.5, 'round', {
            on: 64,
            off: 40,
            shift: i * 37
          })
          if (i % 3 !== 1)
            pen.line(warm, c.treeWarm, 6, 'round', {
              on: 44,
              off: 78,
              shift: i * 53
            })
        }
      })
    )
  }
})
