import type { Pen } from '../engine/pen'
import { ease, Spring } from '../engine/play'
import { outline, type Scene, world } from '../engine/scene'

const TAU = Math.PI * 2

// The app's own colours by day, and its blueprint theme by night.
const day = {
  sky: '#cfe7f0',
  far: '#b9dae7',
  floor: '#a5cfe0',
  ink: '#1c1f26',
  paper: '#fbfdfd',
  yellow: '#fdb714',
  yellowShade: '#e39400',
  red: '#ee3b56',
  redShade: '#c2203f',
  green: '#0f9b4c',
  greenShade: '#07733a',
  blue: '#0b86c4',
  blueLit: '#7fcdf0',
  orange: '#f26b2e',
  orangeShade: '#c94a16'
}

const night: typeof day = {
  sky: '#0d3557',
  far: '#154469',
  floor: '#0a2a47',
  ink: '#e9f3f8',
  paper: '#1a4d75',
  yellow: '#f5bd3d',
  yellowShade: '#b98316',
  red: '#e24a5e',
  redShade: '#9c2740',
  green: '#22906b',
  greenShade: '#136249',
  blue: '#2aa0dc',
  blueLit: '#a9e2f8',
  orange: '#ff8344',
  orangeShade: '#c5521d'
}

type Colors = typeof day
type Point = { x: number; y: number }
type Span = { x1: number; y1: number; x2: number; y2: number }

const W = 9
const BALL = 30

type Layout = {
  floor: number
  portal: { x: number; y: number; rx: number; ry: number }
  exit: Point
  railA: Span
  spring: Point
  belt: Span
  railB: Span
  gears: { big: Point; small: Point }
  balloon: Point & { s: number }
  /** How far a flame lifts it, below the links. */
  lift: number
}

const WIDE: Layout = {
  floor: 268,
  portal: { x: -14, y: -98, rx: 84, ry: 112 },
  exit: { x: -636, y: -300 },
  railA: { x1: -700, y1: -196, x2: -330, y2: -168 },
  spring: { x: -156, y: 196 },
  belt: { x1: 196, y1: 206, x2: 580, y2: -116 },
  railB: { x1: 560, y1: -196, x2: 80, y2: -44 },
  gears: { big: { x: -470, y: 66 }, small: { x: -290, y: 176 } },
  balloon: { x: 236, y: -318, s: 1 },
  lift: 26
}

const TALL: Layout = {
  floor: 412,
  portal: { x: 40, y: -140, rx: 108, ry: 144 },
  exit: { x: -236, y: -508 },
  railA: { x1: -330, y1: -404, x2: 70, y2: -380 },
  spring: { x: 268, y: 334 },
  belt: { x1: 128, y1: 348, x2: -262, y2: -44 },
  railB: { x1: -262, y1: -130, x2: -76, y2: -102 },
  gears: { big: { x: -190, y: 268 }, small: { x: -28, y: 344 } },
  balloon: { x: 240, y: -486, s: 0.86 },
  lift: 56
}

const ROLLER = 24
const GRAVITY = 1500
const CLEAT = 74

type Leg = { until: number; at: (t: number) => Point & { s: number } }

/**
 * The ball's round trip: down a rail, off its end onto the spring, up the
 * belt, back down to the portal, and out of the other one. Each stretch is
 * timed so the ball arrives at the speed the next one starts with.
 */
function planBall(l: Layout) {
  const lift = BALL + W / 2
  const a = l.railA
  const s = l.spring
  const b = l.belt
  const dir = Math.sign(b.x2 - b.x1)
  const length = Math.hypot(b.x2 - b.x1, b.y2 - b.y1)
  const along = { x: (b.x2 - b.x1) / length, y: (b.y2 - b.y1) / length }
  // The belt's upper side, whichever way it leans.
  const up = { x: along.y * dir, y: -along.x * dir }
  const off = ROLLER + W / 2 + BALL
  const beltAt = (d: number) => ({
    x: b.x1 + along.x * d + up.x * off,
    y: b.y1 + along.y * d + up.y * off
  })

  const landing = { x: s.x, y: s.y - 62 - lift }
  const drop = Math.sqrt((2 * (landing.y - (a.y2 - lift))) / GRAVITY)
  const vx = (landing.x - a.x2) / drop
  const start = { x: l.exit.x, y: l.exit.y }
  const onto = {
    x: a.x1 + (a.x2 - a.x1) * 0.3,
    y: a.y1 + (a.y2 - a.y1) * 0.3 - lift
  }
  const roll = ((a.x2 - onto.x) * 1.5) / vx
  const foot = beltAt(26)
  const rise = 210
  const hopUp = Math.sqrt((2 * rise) / GRAVITY)
  const hopDown = Math.sqrt((2 * (rise + foot.y - landing.y)) / GRAVITY)
  const hop = hopUp + hopDown

  const out = 0.62
  const squash = 0.16
  const last = beltAt(length)
  const c = l.railB
  const home = { x: c.x2, y: c.y2 - lift }
  const back = 1.35
  const sink = 0.75
  const rest = out + roll + drop + squash + hop + back + sink + 0.5
  const ride = length - 26
  // A whole number of cleats a trip, so there's one behind the ball every time.
  const cleats = Math.round((rest * 290 + ride) / CLEAT)
  const speed = (cleats * CLEAT - ride) / rest

  const legs: Leg[] = []
  let clock = 0
  const leg = (
    time: number,
    at: (p: number, t: number) => Point & { s?: number }
  ) => {
    const from = clock
    clock += time
    legs.push({
      until: clock,
      at: (t) => {
        const now = Math.max(0, Math.min(time, t - from))
        return { s: 1, ...at(now / time, now) }
      }
    })
  }
  leg(out, (p) => ({
    x:
      start.x + (onto.x - start.x) * p * p * 0.9 + (onto.x - start.x) * 0.1 * p,
    y: start.y + (onto.y - start.y) * p * p,
    s: Math.min(1, 0.1 + p * 1.6)
  }))
  leg(roll, (p) => {
    const q = 0.5 * p + 0.5 * p * p
    return {
      x: onto.x + (a.x2 - onto.x) * q,
      y: onto.y + (a.y2 - lift - onto.y) * q
    }
  })
  leg(drop, (_, t) => ({
    x: a.x2 + vx * t,
    y: a.y2 - lift + (GRAVITY / 2) * t * t
  }))
  const landed = clock
  leg(squash, (p) => ({
    x: landing.x,
    y: landing.y + Math.sin(p * Math.PI) * 26
  }))
  leg(hop, (p, t) => ({
    x: landing.x + (foot.x - landing.x) * p,
    y: landing.y - rise + (GRAVITY / 2) * (t - hopUp) ** 2
  }))
  const boarded = clock
  leg(ride / speed, (p) => beltAt(26 + ride * p))
  leg(back, (p) => {
    // Over the top of the belt, then away down the rail.
    const top = { x: c.x1, y: c.y1 - lift }
    if (p < 0.16) {
      const q = p / 0.16
      return {
        x: last.x + (top.x - last.x) * q,
        y: last.y + (top.y - last.y) * q
      }
    }
    const p2 = (p - 0.16) / 0.84
    const q = 0.35 * p2 + 0.65 * p2 * p2
    return { x: top.x + (home.x - top.x) * q, y: top.y + (home.y - top.y) * q }
  })
  leg(sink, (p) => {
    const q = 1 - (1 - p) ** 2
    const turn = p * p * 5 * Math.sign(l.portal.x - home.x)
    const dx = (home.x - l.portal.x) * (1 - q)
    const dy = (home.y - l.portal.y) * (1 - q)
    return {
      x: l.portal.x + dx * Math.cos(turn) - dy * Math.sin(turn),
      y: l.portal.y + dx * Math.sin(turn) + dy * Math.cos(turn),
      s: Math.max(0, 1 - q * 1.02)
    }
  })
  leg(0.5, () => ({ ...start, s: 0 }))

  return {
    legs,
    total: clock,
    landed,
    squash,
    boarded,
    speed,
    length,
    along,
    up,
    dir
  }
}

const plans = { wide: planBall(WIDE), tall: planBall(TALL) }
type Plan = ReturnType<typeof planBall>

/** What a hand has set going. */
type Works = {
  /** When each extra ball sets out. */
  balls: number[]
  /** How awake the way out is, how it gives, and how far that has turned it. */
  awake: number
  give: Spring
  turn: number
  /** The balloon, pushed off its place, and the flame that lifts it. */
  rise: Spring
  sway: Spring
  flame: number
}

/** Cleats of the belt between one ball and the next, at the least. */
const APART = 3
/** How many cleats ahead a ball can be asked for. */
const AHEAD = 8

/**
 * Another ball, as soon as one can go. There has to be a cleat behind it when
 * it gets to the belt, and room between it and the others.
 */
function letOut(balls: number[], plan: Plan, began: number, t: number) {
  const each = CLEAT / plan.speed
  const round = Math.round(plan.total / each)
  const first = Math.ceil((t - began) / each - 0.3)
  for (let k = first; k < first + AHEAD; k++) {
    const at = began + k * each
    const own = k % round
    const isClear =
      own >= APART &&
      own <= round - APART &&
      balls.every((ball) => Math.abs(ball - at) > (APART - 0.5) * each)
    if (!isClear) continue
    balls.push(at)
    return
  }
}

function run(s: Scene, plan: Plan, began: number): Works {
  const { dt, t } = s
  const works = s.keep<Works>(() => ({
    balls: [],
    awake: 0,
    give: new Spring(260, 13),
    turn: 0,
    rise: new Spring(16, 2.6),
    sway: new Spring(22, 1.9),
    flame: 0
  }))
  if (s.pressed('exit')) {
    letOut(works.balls, plan, began, t)
    works.give.speed += 3.4
    works.awake = 1.6
  }
  works.balls = works.balls.filter((ball) => t - ball < plan.total)
  works.awake = ease(works.awake, s.hot('exit'), 4, dt)
  works.give.step(s.hot('exit') * 0.07, dt)
  works.turn += works.awake * 5 * dt

  const poke = s.pressed('balloon')
  if (poke) {
    const { x } = (s.tall ? TALL : WIDE).balloon
    works.flame = 1
    works.rise.speed += 5
    works.sway.speed += Math.max(-1, Math.min(1, (x - poke.x) / 50)) * 2.6
  }
  works.flame = Math.max(0, works.flame - dt * 1.5)
  works.rise.step(0, dt)
  works.sway.step(0, dt)
  return works
}

function gear(
  pen: Pen,
  c: Colors,
  at: Point,
  r: number,
  teeth: number,
  turn: number,
  fill: string,
  shade: string
) {
  pen.line(
    (p) => {
      for (let i = 0; i < teeth; i++) {
        const a = turn + (i / teeth) * TAU
        p.moveTo(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r)
        p.lineTo(at.x + Math.cos(a) * (r + 15), at.y + Math.sin(a) * (r + 15))
      }
    },
    c.ink,
    W + 1
  )
  pen.circle(at.x, at.y, r, shade)
  pen.clip(
    (p) => p.arc(at.x, at.y, r, 0, TAU),
    () => pen.circle(at.x - r * 0.13, at.y - r * 0.15, r * 0.98, fill)
  )
  pen.line((p) => p.arc(at.x, at.y, r, 0, TAU), c.ink, W)
  pen.line(
    (p) => {
      for (let i = 0; i < 3; i++) {
        const a = turn + (i / 3) * TAU
        p.moveTo(at.x + Math.cos(a) * r * 0.2, at.y + Math.sin(a) * r * 0.2)
        p.lineTo(at.x + Math.cos(a) * r * 0.7, at.y + Math.sin(a) * r * 0.7)
      }
    },
    c.ink,
    W
  )
  pen.circle(at.x, at.y, Math.max(11, r * 0.1), c.paper)
  pen.line(
    (p) => p.arc(at.x, at.y, Math.max(11, r * 0.1), 0, TAU),
    c.ink,
    W * 0.8
  )
}

/** Posts from a rail down to feet on the floor. */
function posts(
  pen: Pen,
  c: Colors,
  xs: readonly (readonly [number, number])[],
  floor: number
) {
  for (const [x, y] of xs) {
    pen.line(`M${x} ${y}V${floor}`, c.ink, W)
  }
}

function swirl(
  s: Scene,
  c: Colors,
  { x, y, rx, ry }: Layout['portal'],
  open: number,
  turn = 0
) {
  const { pen } = s
  // Four blades of light winding in from the rim. They draw back into it as
  // you get close, which leaves the way clear.
  const reach = 0.6 * open
  if (reach < 0.02) return
  for (let i = 0; i < 4; i++) {
    pen.fill(
      (p) => {
        const at = s.t * -1.1 - turn + (i / 4) * TAU
        const steps = 14
        for (let j = 0; j <= steps; j++) {
          const f = j / steps
          const r = 1.02 - reach * f
          const a = at + f * 1.9
          const px = x + Math.cos(a) * rx * r
          const py = y + Math.sin(a) * ry * r
          if (j) p.lineTo(px, py)
          else p.moveTo(px, py)
        }
        for (let j = steps; j >= 0; j--) {
          const f = j / steps
          const r = 1.02 - reach * f
          const a = at + f * 1.9 + 0.62 * (1 - f)
          p.lineTo(x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r)
        }
        p.closePath()
      },
      i % 2 ? c.blue : c.blueLit
    )
  }
}

function ring(
  pen: Pen,
  c: Colors,
  { x, y, rx, ry }: Layout['portal'],
  width: number
) {
  // Clear of the opening, or its edge would still be there once you're in.
  const o = width / 2 + W + 1
  pen.line(
    (p) => p.ellipse(x, y, rx + o, ry + o, 0, 0, TAU),
    c.ink,
    width + W * 2,
    'butt'
  )
  pen.line(
    (p) => p.ellipse(x, y, rx + o, ry + o, 0, 0, TAU),
    c.blue,
    width,
    'butt'
  )
  pen.line(
    (p) => p.ellipse(x, y, rx + o, ry + o, 0, Math.PI * 1.02, Math.PI * 1.62),
    c.blueLit,
    width,
    'butt'
  )
}

/** Little strokes around a portal, breathing in and out. */
function halo(
  s: Scene,
  c: Colors,
  { x, y, rx, ry }: Layout['portal'],
  out: number,
  count: number
) {
  s.pen.line(
    (p) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + TAU / count / 2
        const wave = Math.sin(s.t * 3 + i * 2.1) * 4
        p.moveTo(
          x + Math.cos(a) * (rx + out + wave),
          y + Math.sin(a) * (ry + out + wave)
        )
        p.lineTo(
          x + Math.cos(a) * (rx + out + 17 + wave),
          y + Math.sin(a) * (ry + out + 17 + wave)
        )
      }
    },
    c.ink,
    W * 0.9
  )
}

const ENVELOPE =
  'M-34 60C-60 40 -80 8 -80 -18C-80 -64 -44 -98 0 -98C44 -98 80 -64 80 -18C80 8 60 40 34 60Z'

/** The burner's flame, at its fullest. It grows from (0, 0). */
const FLAME =
  'M0 0C-13 -4 -15 -17 -7 -27C-5 -33 -2 -38 0 -46C2 -38 5 -33 7 -27C15 -17 13 -4 0 0Z'

function balloon(s: Scene, c: Colors, l: Layout, works: Works) {
  const { pen } = s
  const at = l.balloon
  const bob = Math.sin(s.t * 0.9) * 9
  const { rise, sway, flame } = works
  // Not up into the links.
  const up = Math.max(0, rise.now) * l.lift + Math.min(0, rise.now) * 16
  pen.put(
    {
      x: at.x + Math.sin(s.t * 0.45) * 7 + sway.now * 46,
      y: at.y + bob - up,
      s: at.s,
      rot: sway.speed * 0.05
    },
    () => {
      if (flame > 0) {
        // Full at once, then guttering out.
        const size = Math.min(1, flame * 2) * (0.9 + Math.sin(s.t * 40) * 0.1)
        pen.put({ y: 98, sx: size, sy: size }, () => {
          pen.fill(FLAME, c.orange)
          pen.put({ s: 0.55 }, () => pen.fill(FLAME, c.yellow))
        })
      }
      pen.line('M-34 58L-24 100M34 58L24 100', c.ink, W * 0.8)
      pen.fill(ENVELOPE, c.green)
      pen.clip(ENVELOPE, () => {
        pen.fill('M30 -98C70 -60 60 20 22 64L90 64L90 -98Z', c.greenShade)
        pen.fill(
          'M-13 -100C-40 -60 -34 20 -11 62L11 62C34 20 40 -60 13 -100Z',
          c.yellow
        )
        pen.fill(
          'M13 -100C40 -60 34 20 11 62L4 62C18 20 20 -60 2 -100Z',
          c.yellowShade
        )
      })
      pen.line(ENVELOPE, c.ink, W)
      pen.line(
        'M-13 -98C-40 -60 -34 20 -11 60M13 -98C40 -60 34 20 11 60',
        c.ink,
        W * 0.7
      )
      pen.fill(
        'M-28 100H28L22 138Q21 142 17 142H-17Q-21 142 -22 138Z',
        c.orange
      )
      pen.fill('M8 100H28L22 138Q21 142 17 142H6Z', c.orangeShade)
      pen.line(
        'M-28 100H28L22 138Q21 142 17 142H-17Q-21 142 -22 138ZM-30 100H30',
        c.ink,
        W * 0.8
      )
    }
  )
}

export const contraptions = world({
  id: 'contraptions',
  ground: { day: '#cfe7f0', night: '#0d3557' },
  ink: {
    top: { day: '#1c1f26', night: '#e9f3f8' },
    foot: { day: '#1c1f26', night: '#e9f3f8' }
  },
  portal: (tall) => (tall ? TALL : WIDE).portal,
  toys: (tall) => {
    const { exit, balloon } = tall ? TALL : WIDE
    return [
      { name: 'exit', d: outline.oval(exit.x, exit.y, 68, 82) },
      {
        name: 'balloon',
        at: balloon,
        d: outline.oval(0, -18, 92) + outline.box(-40, 50, 80, 100)
      }
    ]
  },
  palette: { day, night },
  draw(s, c) {
    const { pen, t } = s
    const l = s.tall ? TALL : WIDE
    const plan = s.tall ? plans.tall : plans.wide
    const now = ((t % plan.total) + plan.total) % plan.total
    const spin = t * 0.5
    const works = run(s, plan, t - now)
    /** How long each ball has been on its way. */
    const trips = [now, ...works.balls.map((ball) => t - ball)]

    pen.box(-1700, -1400, 3400, 2800, c.sky)

    // Bigger machinery, a long way behind.
    s.at(-0.5, () => {
      const big = s.tall
        ? ([
            [-300, -120, 250, 20],
            [330, 60, 210, 17],
            [40, -700, 190, 16]
          ] as const)
        : ([
            [-760, -60, 300, 24],
            [640, 60, 330, 26],
            [80, -420, 210, 17],
            [1220, -300, 260, 20],
            [-1300, 200, 260, 20]
          ] as const)
      for (const [x, y, r, n] of big) {
        pen.fill((p) => {
          const turn = spin * 0.18 * (n % 2 ? -1 : 1)
          for (let i = 0; i < n; i++) {
            const a = turn + (i / n) * TAU
            const w = TAU / n / 4
            p.lineTo(x + Math.cos(a - w) * r, y + Math.sin(a - w) * r)
            p.lineTo(
              x + Math.cos(a - w * 0.7) * (r + 34),
              y + Math.sin(a - w * 0.7) * (r + 34)
            )
            p.lineTo(
              x + Math.cos(a + w * 0.7) * (r + 34),
              y + Math.sin(a + w * 0.7) * (r + 34)
            )
            p.lineTo(x + Math.cos(a + w) * r, y + Math.sin(a + w) * r)
          }
          p.closePath()
        }, c.far)
        pen.circle(x, y, r * 0.62, c.sky)
        pen.circle(x, y, r * 0.24, c.far)
        for (let i = 0; i < 4; i++) {
          const a = spin * 0.18 * (n % 2 ? -1 : 1) + (i / 4) * TAU
          pen.line(
            `M${x + Math.cos(a) * r * 0.15} ${y + Math.sin(a) * r * 0.15}L${x + Math.cos(a) * r * 0.7} ${y + Math.sin(a) * r * 0.7}`,
            c.far,
            r * 0.13,
            'butt'
          )
        }
      }
    })

    s.at(-0.14, () => balloon(s, c, l, works))

    pen.box(-1700, l.floor, 3400, 1200, c.floor)

    // Behind the ball: posts, gears, belt.
    const { railA: a, railB: b, belt, spring } = l
    if (s.tall) {
      posts(pen, c, [[a.x1 + 26, a.y1 + 4]], l.floor)
      pen.line(`M${b.x1 + 10} ${b.y1}V${belt.y2 + 20}`, c.ink, W)
    } else {
      posts(
        pen,
        c,
        [
          [-690, a.y1],
          [b.x1 - 24, b.y1 + 8],
          [168, b.y1 + 122]
        ],
        l.floor
      )
    }
    const { along, up, length } = plan
    const beltPost = (d: number) =>
      `M${belt.x1 + along.x * d} ${belt.y1 + along.y * d}V${l.floor}`
    pen.line(
      `${beltPost(length * 0.3)}${beltPost(length * 0.62)}${beltPost(length * 0.95)}`,
      c.ink,
      W
    )

    const { big, small } = l.gears
    const contact = Math.atan2(small.y - big.y, small.x - big.x)
    const gap = Math.hypot(small.x - big.x, small.y - big.y) - 17
    const bigR = gap * 0.7
    const teeth = [26, 11] as const
    const smallTurn =
      contact +
      Math.PI +
      (contact - spin) * (teeth[0] / teeth[1]) -
      Math.PI / teeth[1]
    pen.line(
      `M${big.x} ${big.y}L${big.x - 74} ${l.floor}M${big.x} ${big.y}L${big.x + 74} ${l.floor}M${big.x - 100} ${l.floor}H${big.x + 100}`,
      c.ink,
      W
    )
    pen.line(
      `M${small.x} ${small.y}V${l.floor}M${small.x - 34} ${l.floor}H${small.x + 34}`,
      c.ink,
      W
    )
    gear(pen, c, small, gap * 0.3, teeth[1], smallTurn, c.yellow, c.yellowShade)
    gear(pen, c, big, bigR, teeth[0], spin, c.red, c.redShade)

    // The belt.
    const side = (d: number, o: number) =>
      `${belt.x1 + along.x * d + up.x * o} ${belt.y1 + along.y * d + up.y * o}`
    pen.line(
      `M${belt.x1} ${belt.y1}L${belt.x2} ${belt.y2}`,
      c.ink,
      ROLLER * 2 + W
    )
    pen.line(
      `M${belt.x1} ${belt.y1}L${belt.x2} ${belt.y2}`,
      c.yellow,
      ROLLER * 2 - W
    )
    pen.line(
      `M${side(0, -10.5)}L${side(length, -10.5)}`,
      c.yellowShade,
      ROLLER - 6
    )
    pen.line(
      (p) => {
        const first =
          (plan.speed * (now - plan.boarded) + 26 - BALL * 1.02) % CLEAT
        for (let d = first - CLEAT; d < length + CLEAT; d += CLEAT) {
          if (d < 0 || d > length) continue
          p.moveTo(
            belt.x1 + along.x * d + up.x * ROLLER,
            belt.y1 + along.y * d + up.y * ROLLER
          )
          p.lineTo(
            belt.x1 + along.x * d + up.x * (ROLLER + 16),
            belt.y1 + along.y * d + up.y * (ROLLER + 16)
          )
        }
      },
      c.ink,
      W * 1.5
    )
    for (const [x, y] of [
      [belt.x1, belt.y1],
      [belt.x2, belt.y2]
    ] as const) {
      const a2 = (t * plan.speed * plan.dir) / ROLLER
      pen.circle(x, y, 13, c.paper)
      pen.line((p) => p.arc(x, y, 13, 0, TAU), c.ink, W * 0.75)
      pen.line(
        `M${x - Math.cos(a2) * 12} ${y - Math.sin(a2) * 12}L${x + Math.cos(a2) * 12} ${y + Math.sin(a2) * 12}`,
        c.ink,
        W * 0.6
      )
    }

    // Rails.
    pen.line(`M${a.x1} ${a.y1}L${a.x2} ${a.y2}`, c.ink, W)
    pen.line(`M${b.x1 - plan.dir * -8} ${b.y1}L${b.x2} ${b.y2}`, c.ink, W)
    pen.line(`M-1700 ${l.floor}H1700`, c.ink, W)

    // The spring gives as a ball lands, then throws it.
    const landings = trips.map((trip) => trip - plan.landed)
    const since = Math.min(...landings.map((at) => (at < 0 ? 1e3 : at)))
    const give =
      since < plan.squash
        ? Math.sin((since / plan.squash) * Math.PI) * 26
        : -Math.exp(-(since - plan.squash) * 5) *
          Math.sin((since - plan.squash) * 30) *
          16
    const padY = spring.y - 62 + give
    pen.line(
      (p) => {
        const coils = 5
        const foot = l.floor - 6
        p.moveTo(spring.x - 22, foot)
        for (let i = 1; i <= coils; i++) {
          p.lineTo(
            spring.x + (i % 2 ? 22 : -22),
            foot + ((padY + 14 - foot) * i) / coils
          )
        }
      },
      c.ink,
      W
    )
    pen.box(spring.x - 58, padY - 1, 116, 22, c.ink, 8)
    pen.box(spring.x - 49, padY + 7, 98, 6, c.red, 3)

    // The way out, then the balls, then the way in.
    const wide = 1 + works.give.now
    const exit = { ...l.exit, rx: 40 * wide, ry: 54 * wide }
    pen.oval(exit.x, exit.y, exit.rx + 4, exit.ry + 4, c.ink)
    swirl(s, c, exit, 1.4, works.turn)
    ring(pen, c, exit, 15)

    const drawBall = (trip: number) => {
      if (trip < 0) return
      const leg = plan.legs.find((one) => trip < one.until) ?? plan.legs.at(-1)!
      const ball = leg.at(trip)
      // Going in with you, it would come at you as big as a house.
      const near =
        Math.hypot(ball.x - l.portal.x, ball.y - l.portal.y) < l.portal.ry + 40
      const r = BALL * ball.s * (near ? Math.max(0, 1 - s.fall * 2.4) : 1)
      if (r < 1) return
      pen.circle(ball.x, ball.y, r, c.orangeShade)
      pen.clip(
        (p) => p.arc(ball.x, ball.y, r, 0, TAU),
        () =>
          pen.circle(ball.x - r * 0.2, ball.y - r * 0.22, r * 0.96, c.orange)
      )
      pen.line(
        (p) => p.arc(ball.x, ball.y, r, 0, TAU),
        c.ink,
        W * Math.min(1, ball.s + 0.2)
      )
      const a2 = ball.x / BALL + ball.y / 90
      pen.circle(
        ball.x + Math.cos(a2) * r * 0.5,
        ball.y + Math.sin(a2) * r * 0.5,
        r * 0.15,
        c.ink
      )
    }

    s.next()
    pen.clip(
      (p) =>
        p.ellipse(l.portal.x, l.portal.y, l.portal.rx, l.portal.ry, 0, 0, TAU),
      () => swirl(s, c, l.portal, 1 - Math.min(1, s.fall * 2.2) ** 2)
    )
    ring(pen, c, l.portal, 26)
    halo(s, c, l.portal, 58, 14)
    for (const trip of trips) drawBall(trip)
  }
})
