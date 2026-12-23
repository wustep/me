import type { Pen, Sink } from '../engine/pen'
import { ease } from '../engine/play'
import { outline, type Scene, world } from '../engine/scene'

const TAU = Math.PI * 2

type Glyph = (pen: Pen, a: string, b: string) => void

/**
 * The deck: every lens card's own ground and accent, ordered around the
 * colour wheel, each with its idea boiled down to a mark or two.
 */
const CARDS: readonly (readonly [ground: string, accent: string, Glyph])[] = [
  // Status, dopamine, mimetics, narrative
  [
    '#a63763',
    '#f3c35f',
    (p, a) => p.fill('M-34 34V8H-12V-12H12V-32H34V34Z', a)
  ],
  [
    '#b1396c',
    '#f2c4d4',
    (p, a) => {
      for (const [x, y, r] of [
        [-28, 26, 6],
        [-10, 8, 9],
        [18, -18, 17]
      ] as const)
        p.circle(x, y, r, a)
    }
  ],
  [
    '#b1396c',
    '#f0d04d',
    (p, a, b) => {
      p.circle(18, 0, 20, a)
      p.circle(0, 0, 21.5, b)
      p.circle(-1, 0, 19, a)
      p.circle(-19, 0, 21.5, b)
      p.circle(-20, 0, 19, a)
    }
  ],
  [
    '#8a356a',
    '#f3c35f',
    (p, a) => p.line('M-36 14C-24 -30 -12 -30 0 0S24 30 36 -14', a, 9)
  ],
  // Agency, utility, communication
  ['#b83d31', '#f3c35f', (p, a) => p.line('M-32 0H28M8 -20L28 0L8 20', a, 9)],
  [
    '#a8482b',
    '#f0b85f',
    (p, a) => {
      p.box(-34, 4, 16, 28, a)
      p.box(-8, -14, 16, 46, a)
      p.box(18, -32, 16, 64, a)
    }
  ],
  [
    '#965431',
    '#f0b85f',
    (p, a) => {
      p.line((q) => q.arc(-13, 0, 21, 0, TAU), a, 8)
      p.line((q) => q.arc(13, 0, 21, 0, TAU), a, 8)
    }
  ],
  // Incentives, taste, minimalism
  ['#e5c052', '#c73b2d', (p, a) => p.fill('M0 -36L32 4H14V34H-14V4H-32Z', a)],
  [
    '#d0b77e',
    '#a63763',
    (p, a) => p.fill('M-32 0A32 32 0 0 1 32 0ZM-20 10H20V20H-20Z', a)
  ],
  ['#ead9b5', '#b83d31', (p, a) => p.circle(0, 0, 11, a)],
  // Osmosis, energy, systems, evo-psych, self-fulfilling
  [
    '#b8ce79',
    '#24704a',
    (p, a) => {
      p.box(-3, -36, 6, 72, a)
      for (const [x, y] of [
        [-24, -18],
        [-16, 6],
        [-28, 24],
        [20, -8]
      ] as const)
        p.circle(x, y, 7, a)
    }
  ],
  [
    '#526d2b',
    '#f0d04d',
    (p, a) => p.fill('M10 -38L-24 8H-2L-10 38L24 -8H2Z', a)
  ],
  [
    '#4f7130',
    '#e2ab3f',
    (p, a) => {
      p.line('M-24 22L0 -26L26 18Z', a, 6)
      for (const [x, y] of [
        [-24, 22],
        [0, -26],
        [26, 18]
      ] as const)
        p.circle(x, y, 11, a)
    }
  ],
  [
    '#24704a',
    '#bde08e',
    (p, a, b) => {
      p.fill('M-30 30C-34 -14 -8 -36 32 -34C34 4 12 32 -30 30Z', a)
      p.line('M-28 28L16 -18', b, 5)
    }
  ],
  [
    '#2c6e63',
    '#eec15c',
    (p, a) => {
      p.line((q) => q.arc(0, 0, 25, -0.4, 4.9), a, 9)
      p.fill('M18 -34L36 -6L8 -8Z', a)
    }
  ],
  // Game theory, second-order, interface, legibility, attention
  [
    '#087482',
    '#f0b85f',
    (p, a) => {
      p.box(-32, -32, 29, 29, a)
      p.box(3, 3, 29, 29, a)
      p.line('M7 -28H28V-7H7ZM-28 7H-7V28H-28Z', a, 5)
    }
  ],
  [
    '#167384',
    '#f3c35f',
    (p, a) => {
      p.box(-34, -28, 9, 58, a)
      p.put({ x: -8, y: 30, rot: 0.3 }, () => p.box(-4, -56, 9, 56, a))
      p.put({ x: 12, y: 30, rot: 0.85 }, () => p.box(-4, -50, 9, 50, a))
    }
  ],
  [
    '#176d86',
    '#f0c66c',
    (p, a) => {
      p.box(-34, -26, 40, 40, a, 4)
      p.line('M10 -12H32V28H-8V20', a, 7)
    }
  ],
  [
    '#246f9d',
    '#f0c66c',
    (p, a) => p.line('M-30 -24H30M-30 0H30M-30 24H8', a, 8)
  ],
  [
    '#24496a',
    '#e6b64e',
    (p, a) => {
      p.line((q) => q.arc(0, 0, 32, 0, TAU), a, 6)
      p.line((q) => q.arc(0, 0, 18, 0, TAU), a, 6)
      p.circle(0, 0, 7, a)
    }
  ],
  // Projection, probabilistic, constraint, expertise, primitives
  ['#344557', '#e2ab3f', (p, a) => p.fill('M-34 -6L30 -34V34L-34 6Z', a)],
  [
    '#596b81',
    '#e6b64e',
    (p, a) => p.line('M-38 28C-16 28 -14 -28 0 -28S16 28 38 28', a, 8)
  ],
  [
    '#2f333e',
    '#e2ab3f',
    (p, a) => {
      p.line('M-32 -32H32V32H-32Z', a, 7)
      p.box(-11, 7, 20, 20, a)
    }
  ],
  [
    '#2b3a67',
    '#edac55',
    (p, a) => {
      p.fill('M0 -36L34 -18L0 0L-34 -18Z', a)
      p.line('M-32 2L0 18L32 2M-32 18L0 34L32 18', a, 7)
    }
  ],
  [
    '#3e65b6',
    '#f0d04d',
    (p, a) => {
      p.circle(-18, -16, 15, a)
      p.box(4, -31, 30, 30, a)
      p.fill('M-4 6L18 36H-26Z', a)
    }
  ],
  // Headspace, identity, epistemic
  [
    '#655db0',
    '#f0c66c',
    (p, a, b) => {
      p.circle(0, 0, 33, a)
      p.circle(8, -8, 17, b)
    }
  ],
  [
    '#5146a6',
    '#f07064',
    (p, a) => {
      for (const r of [10, 21, 32])
        p.line((q) => q.arc(0, 12, r, Math.PI, TAU), a, 6)
      p.line('M-32 12V26M32 12V26M-10 12V26M10 12V26', a, 6)
    }
  ],
  [
    '#60407a',
    '#f0a86b',
    (p, a, b) => {
      p.fill('M0 -34L36 30H-36Z', a)
      p.circle(0, 10, 10, b)
    }
  ]
]

const day = {
  iris: '#6f5fd9',
  fibre: '#6150c9',
  fibreDeep: '#5341b6',
  under: '#33257f',
  gold: '#ffc850',
  goldShade: '#ee9f35',
  pupil: '#150f2b',
  glint: '#ffffff'
}

const night: typeof day = {
  iris: '#2f2478',
  fibre: '#281e69',
  fibreDeep: '#20175a',
  under: '#120b36',
  gold: '#e2a43c',
  goldShade: '#a96422',
  pupil: '#090616',
  glint: '#e9e2ff'
}

type Colors = typeof day
type Layout = {
  x: number
  y: number
  r: number
  s: number
  /** How far the darkest fibres go. */
  deep: number
}

const WIDE: Layout = { x: 54, y: -34, r: 96, s: 1.1, deep: 960 }
const TALL: Layout = { x: 0, y: -112, r: 92, s: 0.86, deep: 790 }

const W = 112
const H = 168

function card(pen: Pen, c: Colors, i: number) {
  const [ground, accent, glyph] = CARDS[i]!
  pen.box(-W / 2 + 7, -H / 2 + 9, W, H, c.under, 13)
  pen.box(-W / 2, -H / 2, W, H, ground, 13)
  // In the corner that the next card leaves showing.
  pen.put({ x: -24, y: -42, s: 0.7 }, () => glyph(pen, accent, ground))
}

type Wheel = {
  /** How far a hand has turned it, and how fast it's going, in radians. */
  turn: number
  speed: number
  /** How much the cards are thrown outwards by that. */
  flare: number
  /** Where around it the hand last was. */
  last?: number
}

/** The ring of cards turns under a hand, and runs on when it's let go. */
function wheelUnder(s: Scene, l: Layout): Wheel {
  const { hand, dt, t } = s
  const wheel = s.keep<Wheel>(() => ({ turn: 0, speed: 0, flare: 0 }))
  const press = s.press('wheel')
  if (s.pressed('wheel')) wheel.speed += 2.8

  if (hand.on > 0.5 && hand.over === 'wheel' && dt > 0) {
    const angle = Math.atan2(hand.y - l.y, hand.x - l.x)
    let moved = angle - (wheel.last ?? angle)
    if (moved > Math.PI) moved -= TAU
    if (moved < -Math.PI) moved += TAU
    const rate = Math.max(-14, Math.min(14, moved / dt))
    // Held, it goes where the hand goes. Brushed, it's dragged along a little,
    // and a hand that's only resting there doesn't stop it.
    const isHeld = hand.down && t - (press?.at ?? 0) > 0.14
    const grip = isHeld ? 50 : Math.min(8, Math.abs(rate) * 4)
    wheel.speed = ease(wheel.speed, rate, grip, dt)
    wheel.last = angle
  } else wheel.last = undefined

  wheel.speed = ease(wheel.speed, 0, 0.9, dt)
  wheel.turn += wheel.speed * dt
  const thrown = Math.min(1, Math.abs(wheel.speed) / 4.5)
  wheel.flare = ease(wheel.flare, thrown, 8, dt)
  return wheel
}

function rosette(s: Scene, c: Colors, l: Layout) {
  const { pen, t } = s
  const { turn, flare } = wheelUnder(s, l)
  const f = Math.min(1, s.fall * 1.5)
  const open = f * f * (3 - 2 * f)
  const spin = t * 0.035 + turn
  const reach = 252 + open * 60 + flare * 24
  const tilt = 0.36 + Math.sin(t * 0.5) * 0.02 + open * 0.75 + flare * 0.4
  const n = CARDS.length
  // Every card lies over the one before it, all the way round. Painted from
  // two starting points, each half of the ring hides the other's join. The
  // halves meet between two pixels, or the cut would show as a hairline.
  const cut = (s.snap(l.x) - l.x) / l.s
  for (const half of [0, 1]) {
    const side = half ? -2000 : 2000
    pen.clip(
      (p) => {
        p.moveTo(cut, -2000)
        p.lineTo(side, -2000)
        p.lineTo(side, 2000)
        p.lineTo(cut, 2000)
        p.closePath()
      },
      () => {
        // Begin on the far side of the half being painted.
        const from = Math.round((((half ? 0 : Math.PI) - spin) / TAU) * n)
        for (let j = 0; j < n; j++) {
          const i = (((from + j) % n) + n) % n
          const a = (i / n) * TAU + spin
          pen.put(
            {
              x: Math.cos(a) * reach,
              y: Math.sin(a) * reach,
              rot: a + Math.PI / 2 + tilt
            },
            () => card(pen, c, i)
          )
        }
      }
    )
  }
}

export const lenses = world({
  id: 'lenses',
  ground: { day: '#6f5fd9', night: '#2f2478' },
  ink: {
    top: { day: '#ffffff', night: '#f1ecff' },
    foot: { day: '#ffffff', night: '#f1ecff' }
  },
  portal: (tall) => {
    const { x, y, r } = tall ? TALL : WIDE
    return { x, y, rx: r, ry: r }
  },
  toys: (tall) => {
    const { x, y, s } = tall ? TALL : WIDE
    return [{ name: 'wheel', d: outline.oval(x, y, 344 * s) }]
  },
  palette: { day, night },
  draw(s, c) {
    const { pen } = s
    const l = s.tall ? TALL : WIDE
    pen.box(-1900, -1700, 3800, 3400, c.iris)

    s.at(-0.04, () => {
      // Fibres, some right across the iris and some that give out.
      const fibres = 88
      const wedge = (p: Sink, i: number, long: number, wide: number) => {
        const a = (i / fibres) * TAU
        const w = (TAU / fibres) * wide
        p.moveTo(l.x, l.y)
        p.lineTo(l.x + Math.cos(a - w) * long, l.y + Math.sin(a - w) * long)
        p.quadraticCurveTo(
          l.x + Math.cos(a) * long * 1.16,
          l.y + Math.sin(a) * long * 1.16,
          l.x + Math.cos(a + w) * long,
          l.y + Math.sin(a + w) * long
        )
        p.closePath()
      }
      pen.fill((p) => {
        for (let i = 0; i < fibres; i += 2) wedge(p, i, 2000, 0.5)
      }, c.fibre)
      pen.fill((p) => {
        for (let i = 1; i < fibres; i += 4) {
          // None behind the title.
          if (s.tall ? i === 21 : i === 33 || i === 37) continue
          wedge(p, i, l.deep * (0.62 + 0.2 * Math.sin(i * 7.3)), 0.34)
        }
      }, c.fibreDeep)
    })

    pen.put({ x: l.x, y: l.y, s: l.s }, () => rosette(s, c, l))

    // Gold around the pupil, like a marigold.
    const petals = 32
    const flare = (r: number, out: number, color: string, turn: number) =>
      pen.fill((p) => {
        for (let i = 0; i < petals; i++) {
          const a = (i / petals) * TAU + turn
          const w = TAU / petals / 2
          const long = r + out * (1.5 + 0.4 * Math.sin(i * 2.4))
          p.lineTo(l.x + Math.cos(a - w) * r, l.y + Math.sin(a - w) * r)
          p.bezierCurveTo(
            l.x + Math.cos(a - w * 1.1) * long,
            l.y + Math.sin(a - w * 1.1) * long,
            l.x + Math.cos(a + w * 1.1) * long,
            l.y + Math.sin(a + w * 1.1) * long,
            l.x + Math.cos(a + w) * r,
            l.y + Math.sin(a + w) * r
          )
        }
        p.closePath()
      }, color)
    pen.circle(l.x + 5, l.y + 7, l.r + 34, c.under)
    flare(l.r + 22, 26, c.goldShade, TAU / petals / 2)
    flare(l.r + 13, 24, c.gold, 0)
    pen.circle(l.x, l.y, l.r + 15, c.pupil)
    s.next()
    const near = 1 - Math.min(1, s.fall * 4)
    pen.oval(
      l.x - l.r * 0.46,
      l.y - l.r * 0.48,
      l.r * 0.19 * near,
      l.r * 0.27 * near,
      c.glint,
      0.75
    )
    pen.circle(l.x - l.r * 0.16, l.y - l.r * 0.72, l.r * 0.07 * near, c.glint)
  }
})
