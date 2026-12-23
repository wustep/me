import type { Pen, Place, Sink } from '../engine/pen'
import { ease, Spring } from '../engine/play'
import { outline, type Scene, world } from '../engine/scene'

const TAU = Math.PI * 2

// By day the card is a full moon. By night it's an eclipse.
const day = {
  card: '#ffcf33',
  crater: '#fcc01f',
  craterEdge: '#f0a90f',
  shade: '#f9b81a',
  navy: '#1f2a6d',
  navyLit: '#3a4aa0',
  spot: '#1f2a6d',
  white: '#fffaf0',
  whiteShade: '#d9d6ea',
  red: '#ea4335',
  redShade: '#b82232',
  redLit: '#ff7c66',
  orange: '#f7842a',
  orangeShade: '#d05e13',
  green: '#1d9f7c',
  greenShade: '#0f7560',
  greenLit: '#58c79f',
  lid: '#f9b81a',
  lash: '#1f2a6d'
}

const night: typeof day = {
  card: '#1c1f45',
  crater: '#23275a',
  craterEdge: '#161938',
  shade: '#15183a',
  navy: '#7f93ee',
  navyLit: '#a9b8fb',
  spot: '#1c1f45',
  white: '#fdf3dc',
  whiteShade: '#b9b1cf',
  red: '#f0564a',
  redShade: '#ad2a44',
  redLit: '#ff9280',
  orange: '#ff9743',
  orangeShade: '#cb6224',
  green: '#37b492',
  greenShade: '#1f7a6d',
  greenLit: '#7fdcb8',
  lid: '#15183a',
  lash: '#fdc94a'
}

type Colors = typeof day

const APPLE =
  'M0 -50C-22 -78 -86 -76 -97 -16C-106 38 -62 102 -30 102C-14 102 -10 94 0 94C10 94 14 102 30 102C62 102 106 38 97 -16C86 -76 22 -78 0 -50Z'

function apple(pen: Pen, c: Colors) {
  pen.line('M0 -48C2 -76 10 -92 24 -104', c.navy, 13)
  pen.fill('M12 -72C20 -112 60 -122 92 -112C84 -76 50 -62 12 -72Z', c.green)
  pen.fill('M12 -72C40 -84 62 -96 92 -112C84 -76 50 -62 12 -72Z', c.greenShade)
  pen.fill(APPLE, c.redShade)
  pen.clip(APPLE, () => {
    pen.put({ x: -22, y: -14 }, () => pen.fill(APPLE, c.red))
    pen.oval(-56, -22, 15, 30, c.redLit, 0.42)
  })
}

function carrot(pen: Pen, c: Colors) {
  pen.fill(
    'M-6 -66C-46 -84 -62 -124 -54 -158C-28 -146 -8 -118 -2 -84C-10 -128 0 -162 22 -182C40 -150 36 -112 16 -78C34 -106 58 -118 84 -114C78 -84 46 -62 14 -60Z',
    c.green
  )
  pen.fill(
    'M8 -64C22 -100 30 -140 22 -182C40 -150 36 -112 16 -78C34 -106 58 -118 84 -114C78 -84 46 -62 14 -60Z',
    c.greenShade
  )
  const root =
    'M-42 -58C-20 -82 34 -80 52 -52C68 -22 22 92 2 146C-5 160 -14 158 -19 144C-40 74 -72 -26 -42 -58Z'
  pen.fill(root, c.orange)
  pen.clip(root, () => {
    pen.fill('M24 -84C36 -30 14 70 -14 160L70 160L80 -84Z', c.orangeShade)
    pen.line(
      'M-60 -26C-44 -18 -34 -18 -22 -24M54 -6C36 4 26 4 12 -2M-52 22C-40 28 -30 28 -20 22M34 48C22 56 14 56 4 50M-34 74C-26 80 -20 80 -12 74',
      c.orangeShade,
      8
    )
  })
}

function cactus(pen: Pen, c: Colors) {
  const arms = 'M0 70V-108M-2 26H-62V-44M2 -4H64V-74'
  pen.line(arms, c.greenShade, 62)
  pen.put({ x: -7, y: -5 }, () => pen.line(arms, c.green, 46))
  pen.line(
    'M-12 60V-112M8 60V-104M-66 14V-46M58 -18V-76',
    c.greenLit,
    5,
    'round',
    { on: 13, off: 17 }
  )
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2
    pen.circle(Math.cos(a) * 14 + 2, -146 + Math.sin(a) * 14, 12, c.red)
  }
  pen.circle(2, -146, 8, c.orange)
  pen.fill('M-58 62H58L46 134Q44 142 36 142H-36Q-44 142 -46 134Z', c.orange)
  pen.fill('M18 62H58L46 134Q44 142 36 142H10Z', c.orangeShade)
  pen.box(-66, 48, 132, 26, c.orange, 6)
  pen.box(22, 48, 44, 26, c.orangeShade, 6)
}

function anchor(pen: Pen, c: Colors) {
  const flukes =
    'M-10 -84H10V84C46 80 74 58 84 30L62 40L98 -20L124 44L104 36C94 86 54 122 0 128C-54 122 -94 86 -104 36L-124 44L-98 -20L-62 40L-84 30C-74 58 -46 80 -10 84Z'
  pen.line((p) => p.arc(0, -110, 24, 0, TAU), c.navy, 17)
  pen.fill(flukes, c.navy)
  pen.fill(
    'M-10 -84H-2V126C-54 122 -94 86 -104 36L-124 44L-98 -20L-62 40L-84 30C-74 58 -46 80 -10 84Z',
    c.navyLit
  )
  pen.box(-62, -72, 124, 22, c.navy, 11)
  pen.box(-62, -72, 62, 22, c.navyLit, 11)
  pen.line(
    'M22 -112C64 -96 52 -40 0 -28C-56 -14 -50 34 4 40C44 46 46 86 14 92',
    c.red,
    13
  )
  pen.line(
    'M22 -112C64 -96 52 -40 0 -28C-56 -14 -50 34 4 40C44 46 46 86 14 92',
    c.white,
    4,
    'butt',
    { on: 7, off: 13 }
  )
}

function ladybug(pen: Pen, c: Colors) {
  pen.line(
    'M-70 -34L-108 -58M-84 8L-126 10M-72 50L-106 82M70 -34L108 -58M84 8L126 10M72 50L106 82',
    c.navy,
    11
  )
  pen.line(
    'M-20 -92C-26 -116 -40 -126 -56 -128M20 -92C26 -116 40 -126 56 -128',
    c.navy,
    9
  )
  pen.circle(0, -66, 42, c.navy)
  pen.oval(-19, -80, 9, 11, c.white, 0.3)
  pen.oval(19, -80, 9, 11, c.white, -0.3)
  const shell =
    'M0 -72C54 -72 88 -34 88 14C88 64 50 100 0 100C-50 100 -88 64 -88 14C-88 -34 -54 -72 0 -72Z'
  pen.fill(shell, c.red)
  pen.clip(shell, () => {
    pen.fill('M20 -90C64 -30 50 60 -4 110H100V-90Z', c.redShade)
    pen.fill('M-60 -74C-30 -44 30 -44 60 -74Z', c.navy)
    for (const [x, y, r] of [
      [-46, -14, 15],
      [46, -14, 15],
      [-34, 40, 18],
      [34, 40, 18],
      [-60, 62, 11],
      [60, 62, 11]
    ] as const) {
      pen.circle(x, y, r, c.spot)
    }
    pen.oval(-58, -34, 8, 16, c.redLit, 0.6)
  })
  pen.line('M0 -52V98', c.spot, 9, 'butt')
}

function lips(pen: Pen, c: Colors) {
  const mouth =
    'M-122 -4C-88 -30 -54 -62 -28 -62C-13 -62 -6 -52 0 -47C6 -52 13 -62 28 -62C54 -62 88 -30 122 -4C92 50 44 76 0 76C-44 76 -92 50 -122 -4Z'
  pen.fill(mouth, c.red)
  pen.clip(mouth, () => {
    pen.fill('M-122 -4C-70 44 60 52 122 -4V90H-122Z', c.redShade)
    pen.fill('M-122 -4C-80 58 40 72 96 34C60 76 -60 84 -122 -4Z', c.red)
  })
  pen.fill(
    'M-88 -3C-46 -20 -16 -22 0 -15C16 -22 46 -20 88 -3C54 24 24 32 0 32C-24 32 -54 24 -88 -3Z',
    c.spot
  )
  pen.fill(
    'M-62 -11C-34 -19 -14 -20 0 -14C14 -20 34 -19 62 -11C40 6 18 9 0 9C-18 9 -40 6 -62 -11Z',
    c.white
  )
  pen.line('M-56 50C-36 60 -16 63 2 62', c.redLit, 9)
}

function candle(s: Scene, c: Colors) {
  const { pen, t } = s
  const flick = Math.sin(t * 9) * 0.05 + Math.sin(t * 5.3) * 0.05
  pen.oval(0, 92, 88, 22, c.greenShade)
  pen.oval(-4, 84, 86, 21, c.green)
  pen.line((p) => p.arc(88, 78, 22, -2.2, 2), c.greenShade, 12)
  pen.box(-33, -58, 66, 142, c.white, 7)
  pen.box(8, -58, 25, 142, c.whiteShade, 7)
  pen.fill(
    'M-33 -52C-33 -66 33 -66 33 -52V-30C33 -14 20 -14 20 -30C20 -44 4 -44 4 -24V-4C4 10 -12 10 -12 -4V-26C-12 -40 -33 -40 -33 -24Z',
    c.whiteShade
  )
  pen.fill(
    'M-33 -52C-33 -66 18 -68 14 -52C8 -44 0 -44 0 -24V-6C0 4 -10 4 -10 -6V-26C-10 -42 -33 -42 -33 -26Z',
    c.white
  )
  pen.line('M0 -60V-82', c.navy, 6)
  pen.put({ x: 0, y: -74, rot: flick, sy: 1 + flick }, () => {
    pen.fill(
      'M0 6C-30 6 -36 -24 -20 -48C-10 -64 -4 -72 0 -96C10 -72 34 -48 28 -20C24 -2 14 6 0 6Z',
      c.orange
    )
    pen.fill(
      'M0 4C-15 4 -18 -14 -10 -28C-4 -38 0 -44 2 -54C8 -40 18 -28 14 -12C12 -2 8 4 0 4Z',
      c.white
    )
  })
}

type Mark = Place & {
  name: string
  x: number
  y: number
  draw: (s: Scene, c: Colors) => void
}

type Layout = {
  eye: { x: number; y: number; r: number; s: number }
  marks: readonly Mark[]
  craters: readonly (readonly [number, number, number])[]
}

const plain = (draw: (pen: Pen, c: Colors) => void) => (s: Scene, c: Colors) =>
  draw(s.pen, c)

const WIDE: Layout = {
  eye: { x: 6, y: -62, r: 88, s: 1.36 },
  marks: [
    {
      name: 'ladybug',
      x: -402,
      y: -262,
      s: 1.02,
      rot: -0.24,
      draw: plain(ladybug)
    },
    { name: 'carrot', x: -480, y: 72, s: 0.98, rot: 0.86, draw: plain(carrot) },
    { name: 'apple', x: 372, y: -286, s: 0.76, rot: 0.16, draw: plain(apple) },
    { name: 'cactus', x: 468, y: 42, s: 1.12, rot: 0.2, draw: plain(cactus) },
    { name: 'lips', x: 176, y: 292, s: 1.02, rot: -0.12, draw: plain(lips) },
    { name: 'candle', x: -746, y: -190, s: 0.94, rot: -0.12, draw: candle },
    { name: 'anchor', x: 742, y: -206, s: 1, rot: 0.4, draw: plain(anchor) }
  ],
  craters: [
    [-620, -420, 190],
    [-252, 190, 92],
    [120, -420, 90],
    [660, 160, 240],
    [-120, -330, 56],
    [330, 420, 110],
    [-700, 180, 84],
    [240, 130, 48],
    [1040, -380, 200]
  ]
}

const TALL: Layout = {
  eye: { x: -4, y: -178, r: 100, s: 1.52 },
  marks: [
    {
      name: 'ladybug',
      x: -200,
      y: -468,
      s: 0.92,
      rot: -0.22,
      draw: plain(ladybug)
    },
    { name: 'apple', x: 184, y: -472, s: 0.82, rot: 0.2, draw: plain(apple) },
    { name: 'carrot', x: -206, y: 128, s: 0.96, rot: 0.6, draw: plain(carrot) },
    { name: 'cactus', x: 212, y: 100, s: 0.94, rot: 0.16, draw: plain(cactus) },
    { name: 'lips', x: 6, y: 312, s: 0.84, rot: -0.14, draw: plain(lips) },
    { name: 'candle', x: -256, y: 346, s: 0.6, rot: -0.2, draw: candle },
    { name: 'anchor', x: 268, y: 352, s: 0.58, rot: 0.42, draw: plain(anchor) }
  ],
  craters: [
    [-280, -330, 110],
    [250, -640, 130],
    [40, -360, 44],
    [40, 170, 76],
    [320, -20, 84],
    [-372, 330, 146],
    [372, 356, 92],
    [-60, -660, 58]
  ]
}

/** The eye between its lids, at the size and place it's drawn. */
const lids =
  (x = 0, y = 0, s = 1) =>
  (p: Pick<Sink, 'moveTo' | 'bezierCurveTo' | 'closePath'>) => {
    const curve = (...c: [number, number, number, number, number, number]) =>
      p.bezierCurveTo(
        x + c[0] * s,
        y + c[1] * s,
        x + c[2] * s,
        y + c[3] * s,
        x + c[4] * s,
        y + c[5] * s
      )
    p.moveTo(x - 150 * s, y + 6 * s)
    curve(-104, -66, -52, -98, 4, -98)
    curve(62, -98, 110, -62, 150, 6)
    curve(108, 68, 56, 92, 0, 92)
    curve(-58, 92, -108, 66, -150, 6)
    p.closePath()
  }
const EYE = lids()

/** How far the eye can turn to the side, and up or down. */
const TURN = { x: 58, y: 25 }
/** A pointer this far off turns it half of that. */
const FAR = 170
/**
 * How far from the middle of the eye a pointer is on the very edge of the iris,
 * which has come some of the way to meet it.
 */
function meets(r: number, turn: number) {
  const b = FAR - turn - r
  return (Math.sqrt(b * b + 4 * FAR * r) - b) / 2
}
/** A blink, in seconds. */
const BLINK = 0.26

type Mind = {
  x: number
  y: number
  marks: Map<string, { spring: Spring; was: number }>
}

export const spotit = world({
  id: 'spot-it',
  ground: { day: '#ffcf33', night: '#1c1f45' },
  ink: {
    top: { day: '#1f2a6d', night: '#fdf3dc' },
    foot: { day: '#1f2a6d', night: '#fdf3dc' }
  },
  portal: (tall) => {
    const { x, y, r } = (tall ? TALL : WIDE).eye
    return { x, y, rx: r, ry: r }
  },
  door: (tall) => {
    const { x, y, r } = (tall ? TALL : WIDE).eye
    return { x, y, rx: meets(r, TURN.x), ry: meets(r, TURN.y) }
  },
  toys: (tall) => {
    const l = tall ? TALL : WIDE
    return [
      ...l.marks.map(({ name, x, y, s = 1 }) => ({
        name,
        d: outline.oval(x, y, 118 * s, 132 * s)
      })),
      {
        name: 'eye',
        d: outline.oval(l.eye.x, l.eye.y, 158 * l.eye.s, 108 * l.eye.s)
      }
    ]
  },
  palette: { day, night },
  draw(s, c) {
    const { pen, t, dt, hand } = s
    const l = s.tall ? TALL : WIDE
    const mind = s.keep<Mind>(() => ({ x: 0, y: 0, marks: new Map() }))
    pen.box(-1900, -1700, 3800, 3400, c.card)
    // The moon's own marks, under the printed ones.
    pen.fill(
      'M1300 -1300V1300H-1300V900C-300 1000 900 700 1000 -200C1020 -600 900 -1000 700 -1300Z',
      c.shade
    )
    for (const [x, y, r] of l.craters) {
      if (!s.sees(x, y, r)) continue
      pen.circle(x, y, r, c.craterEdge)
      pen.clip(
        (p) => p.arc(x, y, r, 0, TAU),
        () => pen.circle(x + r * 0.09, y + r * 0.1, r * 0.98, c.crater)
      )
    }

    // One symbol at a time gives a nod, in no particular order. One that's
    // found gives a better one.
    const turn = t * 0.55
    const count = l.marks.length
    for (const [i, mark] of l.marks.entries()) {
      if (!s.sees(mark.x, mark.y, 200)) continue
      const since = (((turn - ((i * 3) % count)) % count) + count) % count
      const nod = since < 1 ? Math.sin(since * Math.PI) ** 2 : 0
      let own = mind.marks.get(mark.name)
      if (!own) {
        own = { spring: new Spring(190, 7), was: 0 }
        mind.marks.set(mark.name, own)
      }
      const found = s.hot(mark.name)
      if (found > 0.1 && own.was <= 0.1) own.spring.speed += 1.5
      if (s.pressed(mark.name)) own.spring.speed += 3.4
      own.was = found
      const swing = own.spring.step(0, dt)
      pen.put(
        {
          x: mark.x,
          y: mark.y,
          s:
            (mark.s ?? 1) *
            (1 + nod * 0.05 + found * 0.07 + Math.abs(swing) * 0.3),
          rot: (mark.rot ?? 0) + Math.sin(since * TAU * 2) * nod * 0.07 + swing
        },
        () => mark.draw(s, c)
      )
    }

    // It looks wherever you do, but it's looking straight at you by the time
    // you fall in.
    const { x, y, r, s: size } = l.eye
    const far = Math.hypot(hand.x - x, hand.y - y) || 1
    const pull = hand.on / (far + FAR)
    mind.x = ease(mind.x, (hand.x - x) * pull * TURN.x, 15, dt)
    mind.y = ease(mind.y, (hand.y - y) * pull * TURN.y, 15, dt)
    const stray = { x: mind.x * s.rest, y: mind.y * s.rest }
    const isTurned = Math.abs(stray.x) + Math.abs(stray.y) > 0.05
    /** Within the lids, which only an eye that has turned can touch. */
    const within = (draw: () => void) =>
      isTurned ? pen.clip(lids(x, y, size), draw) : draw()

    pen.put({ x, y, s: size }, () => {
      pen.line(
        'M-128 -34L-164 -68M-88 -72L-110 -116M-34 -96L-42 -144M26 -98L36 -146M82 -78L106 -120M124 -40L160 -72',
        c.lash,
        13
      )
      pen.fill(
        'M-164 8C-116 -84 -56 -118 4 -118C70 -118 122 -78 164 8C112 -48 60 -76 4 -76C-54 -76 -110 -50 -164 8Z',
        c.lash
      )
      pen.fill(EYE, c.white)
      pen.clip(EYE, () => {
        // The lid's shadow, and the corner.
        pen.fill(
          'M-160 6C-104 -66 -52 -98 4 -98C62 -98 110 -62 160 6L150 20C104 -44 56 -70 4 -70C-54 -70 -104 -46 -150 20Z',
          c.whiteShade
        )
        pen.circle(-138, 8, 13, c.redLit)
      })
    })
    within(() => {
      pen.circle(x + stray.x, y + stray.y, r * 1.07, c.lash)
      s.next(1, stray)
    })
    const open = Math.min(1, s.fall * 5)
    pen.oval(
      x + stray.x * 0.86 - r * 0.42,
      y + stray.y * 0.86 - r * 0.44,
      r * 0.2 * (1 - open),
      r * 0.26 * (1 - open),
      c.white,
      0.6
    )
    pen.put({ x, y, s: size }, () => {
      // The lids overlap the iris a little, and shut for a blink.
      const wink = (t * 0.21 + 0.35) % 1
      const poked = t - (s.press('eye')?.at ?? -1)
      const blink = Math.max(
        wink < 0.05 ? Math.sin((wink / 0.05) * Math.PI) : 0,
        poked < BLINK ? Math.sin((poked / BLINK) * Math.PI) : 0
      )
      const shut = blink * (1 - open)
      if (shut > 0.02) {
        const edge = -98 + shut * 176
        pen.clip(EYE, () => {
          pen.fill(
            `M-170 -120H170V6C110 ${edge} 62 ${edge + 6} 0 ${edge + 6}C-62 ${edge + 6} -108 ${edge} -170 6Z`,
            c.lid
          )
          pen.line(
            `M-170 6C-108 ${edge} -62 ${edge + 6} 0 ${edge + 6}C62 ${edge + 6} 110 ${edge} 170 6`,
            c.lash,
            12
          )
        })
      }
      pen.line('M-150 8C-108 68 -58 92 0 92C56 92 108 68 150 8', c.lash, 7)
    })
  }
})
