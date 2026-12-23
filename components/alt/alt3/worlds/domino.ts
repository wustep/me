import type { Pen, Sink } from '../engine/pen'
import { type Curve, type Point, sample } from '../engine/curve'
import { ease } from '../engine/play'
import { type Scene, world } from '../engine/scene'

const TAU = Math.PI * 2

const day = {
  table: '#eceff5',
  shade: '#b7c1d6',
  tile: '#16171d',
  tileLit: '#3c404e',
  tileEdge: '#5b6072',
  mark: '#ffffff',
  markShade: '#c5cbd9',
  groove: '#050507',
  brass: '#f4b83c',
  brassShade: '#a9701a',
  track: '#cdd5e4'
}

const night: typeof day = {
  table: '#2b3344',
  shade: '#161b28',
  tile: '#eef1f8',
  tileLit: '#ffffff',
  tileEdge: '#a5aec4',
  mark: '#1a1e2a',
  markShade: '#3b4358',
  groove: '#c3cad9',
  brass: '#f0b03a',
  brassShade: '#8a5a17',
  track: '#46516a'
}

type Colors = typeof day

/** How a piece of the run stands: its length, thickness and width. */
const TALL_BY = 158
const THICK = 17
const WIDE_BY = 86
const APART = 48

type Table = {
  run: Curve
  /** The great flat domino at the middle, by its centre. */
  big: { x: number; y: number }
  controls: readonly {
    kind: 'slider' | 'switch' | 'check'
    x: number
    y: number
  }[]
}

/** Half the length of the great domino's square halves. */
const HALF = 172

const WIDE: Table = {
  run: [
    [-1240, 30],
    [-1040, 30],
    [-900, -60],
    [-790, -160],
    [-690, -250],
    [-600, -350],
    [-410, -350],
    [-120, -350],
    [150, -350],
    [330, -350],
    [530, -350],
    [630, -230],
    [630, -40],
    [630, 176],
    [530, 306],
    [330, 306],
    [220, 306],
    [110, 306],
    [40, 306],
    [-52, 306],
    [-104, 268],
    [-104, 192]
  ],
  big: { x: 0, y: -46 },
  controls: [
    { kind: 'slider', x: -606, y: 34 },
    { kind: 'switch', x: -684, y: 142 },
    { kind: 'check', x: -528, y: 142 }
  ]
}

const TALL: Table = {
  run: [
    [-700, 358],
    [-560, 358],
    [-480, 354],
    [-400, 318],
    [-314, 274],
    [-268, 218],
    [-268, 108],
    [-268, -22],
    [-268, -182],
    [-268, -322],
    [-268, -436],
    [-180, -500],
    [0, -500],
    [180, -500],
    [268, -436],
    [268, -322],
    [268, -122],
    [268, 38],
    [268, 168],
    [268, 294],
    [224, 350],
    [124, 350],
    [56, 350],
    [0, 350],
    [-44, 336]
  ],
  big: { x: 0, y: -80 },
  controls: []
}

type Piece = {
  x: number
  y: number
  dir: number
  pips: readonly [number, number]
}

/** Stand the pieces along the run, evenly spaced. */
function lay(run: Curve): Piece[] {
  // From the end back, so that the last piece always stands in its place.
  const points = sample(run, 60).toReversed()
  const pieces: Piece[] = []
  let need = 0
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    while (long > 0 && need <= long) {
      const f = need / long
      const n = pieces.length
      pieces.push({
        x: a[0] + (b[0] - a[0]) * f,
        y: a[1] + (b[1] - a[1]) * f,
        dir: Math.atan2(a[1] - b[1], a[0] - b[0]),
        pips: [(n * 5 + 3) % 7, (n * 3 + (n >> 2)) % 7]
      })
      need += APART
    }
    need -= long
  }
  return pieces.toReversed()
}

const laid = { wide: lay(WIDE.run), tall: lay(TALL.run) }

const SPOTS: readonly (readonly Point[])[] = [
  [],
  [[0, 0]],
  [
    [-1, -1],
    [1, 1]
  ],
  [
    [-1, -1],
    [0, 0],
    [1, 1]
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ],
  [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1]
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1]
  ]
]

// The run goes down, lies there, gets up again, and stands a while.
const CYCLE = 17
const DOWN = 5.6
const UP_AT = 9.6
const UP = 3.4
const LEAN = 1.29
// A hand's goes faster: seconds to the next piece, down and up.
const QUICK = 0.052
const QUICK_UP = 0.024
/** How long a run that a hand knocked over stays down. */
const LIE = 2.6

const smooth = (f: number) => {
  const x = Math.min(1, Math.max(0, f))
  return x * x * (3 - 2 * x)
}

/** Something that spreads along the run from one piece, a while to each. */
type Wave = { from: number; at: number; each: number; flicked?: true }
/** Once down and up again. Falls only go one way, and getting up goes both. */
type Show = { falls: Wave[]; ups: Wave[]; until: number }

const byItself = (n: number, at: number): Show => ({
  falls: [{ from: 0, at, each: DOWN / n }],
  ups: [{ from: n, at: at + UP_AT, each: UP / n }],
  until: at + CYCLE
})

/** How far a piece has tipped, 0 to 1. */
function tipped({ falls, ups }: Show, i: number, t: number) {
  let down = 0
  for (const { from, at, each, flicked } of falls) {
    const since = t - at - (i - from) * each
    if (i < from || since <= 0) continue
    // One that's flicked is off at once.
    const f = since / 0.42 + (flicked && i === from ? 0.32 : 0)
    down = Math.max(down, Math.min(1, f * f))
  }
  if (down === 0) return 0
  let up = 0
  for (const { from, at, each } of ups) {
    up = Math.max(up, smooth((t - at - Math.abs(i - from) * each) / 0.5))
  }
  return down * (1 - up)
}

/** What a hand has done to the run, and what that has done to the controls. */
type Run = {
  /** The last is the one that's on. Those before are still getting up. */
  shows: Show[]
  /** Pieces it has only brushed, and how much. */
  brushed: Map<number, number>
  /** How far the switch and the check have gone over. */
  on?: [number, number]
}

const freshRun = (n: number, t: number): Run => ({
  shows: [byItself(n, t - (((t % CYCLE) + CYCLE) % CYCLE))],
  brushed: new Map()
})

/** How far every piece has tipped, by itself or by hand. */
function tips(s: Scene, run: Run, pieces: readonly Piece[]): number[] {
  const { t, dt, hand } = s
  const n = pieces.length
  const { shows, brushed } = run
  let show = shows.at(-1)!
  while (t >= show.until) {
    show = byItself(n, show.until)
    shows.push(show)
  }
  const tip = (i: number) =>
    Math.max(...shows.map((show) => tipped(show, i, t)))
  const nearest = (x: number, y: number) => {
    const far = ({ x: px, y: py }: Piece) => Math.hypot(px - x, py - y)
    return pieces.reduce((k, at, i) => (far(at) < far(pieces[k]!) ? i : k), 0)
  }

  const press = s.pressed('run')
  if (press) {
    const from = nearest(press.x, press.y)
    if (tip(from) < 0.5) {
      const isRising = show.ups.some(({ at }) => at <= t)
      if (isRising) {
        show = { falls: [], ups: [], until: 0 }
        shows.push(show)
      }
      // It gets up once it has all gone down, and so has what was coming.
      const down = Math.max(
        t + (n - from) * QUICK,
        ...show.falls.map((fall) => fall.at + (from - fall.from) * fall.each)
      )
      show.falls.push({ from, at: t, each: QUICK, flicked: true })
      show.ups = [{ from: n, at: down + LIE, each: UP / n }]
      show.until = down + LIE + CYCLE - UP_AT
    } else {
      // What shows of a piece that's down is the far end of it.
      const up = { from: Math.max(0, from - 2), at: t, each: QUICK_UP }
      for (const { ups } of shows) ups.push(up)
      show.until = t + n * QUICK_UP + LIE
    }
  }
  run.shows = shows.filter(
    (one) => one === show || pieces.some((_, i) => tipped(one, i, t) > 0)
  )

  const isOver = hand.on > 0.02 && hand.over === 'run'
  const over = isOver ? nearest(hand.x, hand.y) : -1
  if (isOver && !brushed.has(over)) brushed.set(over, 0)
  for (const [i, was] of brushed) {
    const now = ease(was, i === over ? 1 : 0, i === over ? 26 : 7, dt)
    if (now < 0.01 && i !== over) brushed.delete(i)
    else brushed.set(i, now)
  }
  return pieces.map((_, i) => {
    const f = tip(i)
    // It leans the way it would go.
    return f + (brushed.get(i) ?? 0) * (f < 0.5 ? 0.09 : -0.07)
  })
}

const LIGHT: Point = [0.5, 0.56]

/** The shadow a tipped piece throws, wound one way so that they all merge. */
function shadow(p: Sink, { x, y, dir }: Piece, angle: number) {
  const [cx, cy] = [Math.cos(dir), Math.sin(dir)]
  const out = Math.sin(angle) * TALL_BY
  const high = Math.cos(angle) * TALL_BY
  const half = WIDE_BY / 2
  const base = -THICK / 2
  const ground: Point[] = [
    [x + cx * base - cy * half, y + cy * base + cx * half],
    [x + cx * base + cy * half, y + cy * base - cx * half]
  ]
  const shift: Point = [
    cx * (out + THICK) + LIGHT[0] * high,
    cy * (out + THICK) + LIGHT[1] * high
  ]
  const [a, b] = ground as [Point, Point]
  const turn = (b[0] - a[0]) * shift[1] - (b[1] - a[1]) * shift[0]
  const [from, to] = turn > 0 ? [a, b] : [b, a]
  p.moveTo(...from)
  p.lineTo(...to)
  p.lineTo(to[0] + shift[0], to[1] + shift[1])
  p.lineTo(from[0] + shift[0], from[1] + shift[1])
  p.closePath()
}

function piece(
  pen: Pen,
  c: Colors,
  { x, y, dir, pips }: Piece,
  angle: number,
  fine: boolean
) {
  const out = Math.sin(angle) * TALL_BY
  const end = Math.max(3, Math.cos(angle) * THICK)
  const half = WIDE_BY / 2
  pen.put({ x, y, rot: dir }, () => {
    const back = -THICK / 2
    if (out > 2) {
      pen.box(back - 2, -half - 2, out + 2, WIDE_BY + 4, c.tileEdge, 5)
      pen.box(back, -half, out, WIDE_BY, c.tile, 4)
      if (fine) {
        const long = out / TALL_BY
        pen.box(
          back + out / 2 - 1.4 * long,
          -half + 9,
          2.8 * long,
          WIDE_BY - 18,
          c.tileEdge
        )
        pen.fill((p) => {
          for (const [h, n] of pips.entries()) {
            for (const [u, v] of SPOTS[n]!) {
              const px = back + (TALL_BY * (0.25 + h * 0.5) + u * 22) * long
              p.moveTo(px + 8.4 * long, v * 23)
              p.ellipse(px, v * 23, 8.4 * long, 8.4, 0, 0, TAU)
            }
          }
        }, c.mark)
      }
    }
    pen.box(
      back + out,
      -half,
      end,
      WIDE_BY,
      angle > 0.7 ? c.tileEdge : c.tileLit,
      3
    )
  })
}

/** The great domino: six on one end, and on the other a single pip. */
function great(pen: Pen, c: Colors, upright: boolean) {
  const w = HALF * (upright ? 2 : 4)
  const h = HALF * (upright ? 4 : 2)
  const [l, t] = [-w / 2, -h / 2]
  pen.box(l + 18, t + 22, w, h, c.shade, 40)
  pen.box(l, t, w, h, c.tileEdge, 40)
  pen.box(l, t, w - 6, h - 6, c.tile, 38)
  pen.line(
    (p) => {
      p.moveTo(l + 24, -t - 48)
      p.lineTo(l + 24, t + 44)
      p.quadraticCurveTo(l + 24, t + 24, l + 44, t + 24)
      p.lineTo(-l - 48, t + 24)
    },
    c.tileLit,
    5
  )
  const groove = (d: number, thick: number, color: string) =>
    upright
      ? pen.box(l + 30, d, w - 60, thick, color, thick / 2)
      : pen.box(d, t + 30, thick, h - 60, color, thick / 2)
  groove(-3, 6, c.groove)
  groove(3, 2.4, c.tileLit)
  pen.circle(2, 3, 17, c.groove)
  pen.circle(0, 0, 15, c.brassShade)
  pen.circle(-1.5, -1.5, 12.5, c.brass)
  for (const [u, v] of SPOTS[6]!) {
    const x = upright ? u * 80 : -HALF + v * 92
    const y = upright ? -HALF + v * 92 : u * 80
    pen.circle(x, y, 32, c.markShade)
    pen.circle(x + 2.5, y + 3, 28.5, c.mark)
  }
}

function control(
  pen: Pen,
  c: Colors,
  kind: 'slider' | 'switch' | 'check',
  f: number
) {
  if (kind === 'slider') {
    pen.box(-150 + 5, -8 + 6, 300, 17, c.shade, 9)
    pen.box(-150, -8, 300, 17, c.track, 9)
    pen.box(-150, -8, 40 + 240 * f, 17, c.tile, 9)
    const x = -120 + 240 * f
    pen.circle(x + 12, 14, 27, c.shade)
    pen.circle(x, 0, 27, c.tile)
    pen.circle(x, 0, 21, c.mark)
  } else if (kind === 'switch') {
    const on = smooth(f)
    const x = -26 + 52 * on
    pen.box(-58 + 9, -32 + 11, 116, 64, c.shade, 32)
    pen.box(-58, -32, 116, 64, c.track, 32)
    // It fills from under the knob.
    pen.clip('M-26 -32h52a32 32 0 0 1 0 64h-52a32 32 0 0 1 0 -64Z', () => {
      if (on > 0) pen.circle(x, 0, 92 * on, c.tile)
    })
    pen.circle(x, 0, 25, on > 0.3 ? c.mark : c.tile)
  } else {
    const on = smooth(f)
    pen.box(-32 + 9, -32 + 11, 64, 64, c.shade, 15)
    pen.box(-32, -32, 64, 64, c.tile, 15)
    if (on < 0.98) pen.box(-26, -26, 52, 52, c.table, 10)
    if (on > 0.02) {
      pen.line(
        (p) => {
          p.moveTo(-15, 1)
          p.lineTo(-4, 13)
          p.lineTo(16, -12)
        },
        on < 0.98 ? c.tile : c.mark,
        9 * on
      )
    }
  }
}

export const domino = world({
  id: 'dom-ino',
  ground: { day: '#eceff5', night: '#2b3344' },
  ink: {
    top: { day: '#16171d', night: '#f3f5fb' },
    foot: { day: '#16171d', night: '#f3f5fb' }
  },
  portal: (tall) => {
    const { big } = tall ? TALL : WIDE
    const r = 92
    return tall
      ? { x: big.x, y: big.y + HALF, rx: r, ry: r }
      : { x: big.x + HALF, y: big.y, rx: r, ry: r }
  },
  spots: (tall) =>
    tall ? [] : [{ to: 'shadcn-physics', x: -776, y: -10, w: 340, h: 204 }],
  toys: (tall) => {
    const [from, ...rest] = (tall ? TALL : WIDE).run
    return [{ name: 'run', d: `M${from}C${rest.join(' ')}`, line: 112 }]
  },
  palette: { day, night },
  draw(s, c) {
    const { pen } = s
    const table = s.tall ? TALL : WIDE
    const pieces = laid[s.tall ? 'tall' : 'wide']
    const n = pieces.length
    pen.box(-3000, -3000, 6000, 6000, c.table)

    const run = s.keep(() => freshRun(n, s.t))
    const tip = tips(s, run, pieces)
    const angles = tip.map((f, i) => f * (i === n - 1 ? 1.46 : LEAN))
    const { x, y } = table.big
    // The controls go by how much of the run is down, or a hand that's on them.
    const hot = s.hot('shadcn-physics')
    const down = tip.reduce((sum, one) => sum + one, 0) / n
    const f = Math.min(1, down + (1 - down) * hot)
    const goal = [f > 0.62 ? 1 : 0, f > 0.94 ? 1 : 0] as const
    const [was, had] = run.on ?? goal
    run.on = [ease(was, goal[0], 13, s.dt), ease(had, goal[1], 13, s.dt)]
    const shows = { slider: f, switch: run.on[0], check: run.on[1] }
    for (const { kind, x, y } of table.controls) {
      pen.put({ x, y, s: 1 + hot * 0.05 }, () =>
        control(pen, c, kind, shows[kind])
      )
    }
    pen.fill((p) => {
      for (const [i, at] of pieces.entries()) shadow(p, at, angles[i]!)
    }, c.shade)
    pen.put({ x, y }, () => great(pen, c, s.tall))

    const { x: px, y: py } = domino.portal(s.tall)
    pen.circle(px, py, 104, c.mark)
    s.next()

    // Each leans on the one after it, so the last is the lowest.
    const fine = s.px > 0.12
    for (let i = n - 1; i >= 0; i--) {
      const at = pieces[i]!
      if (!s.sees(at.x, at.y, TALL_BY + 20)) continue
      piece(pen, c, at, angles[i]!, fine)
    }
  }
})
