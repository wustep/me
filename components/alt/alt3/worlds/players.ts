import type { Pen, Sink } from '../engine/pen'

/**
 * The band from Jamming, cut out of flat paper. As in the app, each player is
 * drawn on one shared figure 240 wide: centred on x = 120, feet at y = 246.
 */

export type BandColors = {
  line: string
  white: string
  blush: string
  bear: string
  bearShade: string
  bearBelly: string
  frog: string
  frogShade: string
  frogBelly: string
  fox: string
  foxShade: string
  foxDark: string
  owl: string
  owlShade: string
  owlBelly: string
  lacquer: string
  lacquerLit: string
  gold: string
  goldShade: string
  wood: string
  woodShade: string
  drum: string
  drumShade: string
  steel: string
  flame: string
}

/** Stand a figure with its feet at (x, y), squashed a little by the beat. */
export function stand(
  pen: Pen,
  { x, y, s, dip = 0 }: { x: number; y: number; s: number; dip?: number },
  draw: () => void
) {
  pen.put({ x, y, sx: s * (1 + dip * 0.5), sy: s * (1 - dip) }, () =>
    pen.put({ x: -120, y: -246 }, draw)
  )
}

/** Turn something about a point on the figure. */
function turn(pen: Pen, x: number, y: number, rot: number, draw: () => void) {
  pen.put({ x, y, rot }, () => pen.put({ x: -x, y: -y }, draw))
}

/** How a head is held: tipped to one side, lifted, and lost in the music. */
export type Mood = { nod: number; lift?: number; joy?: boolean }

const head = (pen: Pen, { nod, lift = 0 }: Mood, draw: () => void) =>
  turn(pen, 120, 158, nod, () => pen.put({ y: -lift }, draw))

/** A rounded form, lit from the upper left. */
function ball(
  pen: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  main: string,
  shade: string
) {
  pen.oval(x, y, rx, ry, shade)
  pen.oval(x - rx * 0.065, y - ry * 0.065, rx * 0.93, ry * 0.93, main)
}

/** Open eyes, but for a blink every few seconds, or when they're smiling. */
function eyes(
  pen: Pen,
  c: BandColors,
  t: number,
  xs: readonly number[],
  y: number,
  r: number,
  joy = false
) {
  const shut = (t + (xs[0] ?? 0)) % 4.3 < 0.12
  for (const x of xs) {
    if (joy) {
      pen.line(
        (p) => {
          p.moveTo(x - r * 1.1, y + r * 0.5)
          p.quadraticCurveTo(x, y - r * 1.2, x + r * 1.1, y + r * 0.5)
        },
        c.line,
        3.2
      )
    } else if (shut) {
      pen.line(
        (p) => {
          p.moveTo(x - r, y)
          p.quadraticCurveTo(x, y + r * 0.9, x + r, y)
        },
        c.line,
        2.6
      )
    } else {
      pen.oval(x, y, r, r * 1.12, c.line)
      pen.circle(x - r * 0.32, y - r * 0.4, r * 0.36, c.white)
    }
  }
}

function cheeks(pen: Pen, c: BandColors, l: number, r: number, y: number) {
  pen.oval(l, y, 9, 5.5, c.blush)
  pen.oval(r, y, 9, 5.5, c.blush)
}

type Joint = readonly [x: number, y: number]

function arm(
  pen: Pen,
  [from, elbow, hand]: readonly [Joint, Joint, Joint],
  color: string,
  paw: string,
  width = 17
) {
  pen.line(
    (p) => {
      p.moveTo(...from)
      p.quadraticCurveTo(...elbow, ...hand)
    },
    color,
    width
  )
  pen.circle(hand[0], hand[1], width * 0.58, paw)
}

function body(
  pen: Pen,
  main: string,
  shade: string,
  belly: string,
  feet: string
) {
  pen.oval(101, 240, 15, 8, feet)
  pen.oval(139, 240, 15, 8, feet)
  ball(pen, 120, 199, 45, 44, main, shade)
  pen.oval(119, 205, 27, 29, belly)
}

/**
 * Bruno, on piano. `press` is how far each paw is down, 0 to 1, or up in the
 * air, below 0; `reach` is how far along the keys they've gone.
 */
export function bruno(
  pen: Pen,
  c: BandColors,
  t: number,
  mood: Mood,
  press: readonly [number, number],
  reach: readonly [number, number] = [0, 0]
) {
  // The propped-open lid behind him.
  const lid =
    'M26 192C30 164 58 142 104 122C146 104 190 88 216 84C230 82 234 96 230 112L224 192Z'
  pen.line('M203 190L221 92', c.goldShade, 4)
  pen.fill(lid, c.lacquer)
  pen.fill(
    'M38 186C44 164 68 148 108 130C148 112 190 98 214 95C220 95 221 102 219 112L213 186Z',
    c.lacquerLit
  )
  pen.line(
    'M70 184L86 146M92 184L106 137M160 184L170 112M182 184L191 106',
    c.gold,
    1.5
  )

  ball(pen, 120, 199, 45, 44, c.bear, c.bearShade)
  pen.oval(119, 196, 26, 27, c.bearBelly)
  head(pen, mood, () => {
    for (const x of [79, 161]) {
      ball(pen, x, 68, 18, 17, c.bear, c.bearShade)
      pen.circle(x, 70, 9.5, c.bearBelly)
    }
    ball(pen, 120, 110, 55, 49, c.bear, c.bearShade)
    cheeks(pen, c, 84, 156, 125)
    pen.oval(120, 129, 22, 16, c.bearBelly)
    pen.oval(120, 120.5, 7.6, 5.4, c.line)
    pen.line('M109 131Q115 138 120 131Q125 138 131 131', c.line, 2.6)
    eyes(pen, c, t, [100, 140], 104, 5.6, mood.joy)
  })

  // The keyboard faces us, so that we can see him play.
  const [l, r] = press
  pen.box(12, 186, 216, 13, c.lacquerLit, 4)
  pen.box(12, 196, 216, 40, c.lacquer, 3)
  pen.box(20, 234, 13, 12, c.lacquer, 2)
  pen.box(207, 234, 13, 12, c.lacquer, 2)
  pen.box(24, 197, 192, 17, c.white)
  pen.box(24, 195, 192, 2.6, c.drum)
  pen.line(
    (p) => {
      for (let i = 1; i < 18; i++) {
        p.moveTo(24 + i * 10.667, 199)
        p.lineTo(24 + i * 10.667, 214)
      }
    },
    c.lacquer,
    1,
    'butt'
  )
  for (let i = 0; i < 18; i++) {
    if (i % 7 !== 2 && i % 7 !== 6)
      pen.box(24 + i * 10.667 + 7.4, 197, 6.4, 9.6, c.lacquer)
  }
  pen.line('M78 224q7-6 14 0t14 0M134 224q7-6 14 0t14 0', c.gold, 1.8)
  arm(
    pen,
    [
      [86, 172],
      [58 + reach[0] * 0.7, 178 + Math.min(0, l) * 4],
      [72 + reach[0], 194 + l * 5]
    ],
    c.bearShade,
    c.bear
  )
  arm(
    pen,
    [
      [154, 172],
      [184 + reach[1] * 0.7, 176 + Math.min(0, r) * 4],
      [166 + reach[1], 194 + r * 5]
    ],
    c.bearShade,
    c.bear
  )
}

/** A sheet of music and a candle, on the ends of Bruno's piano. */
export function pianoTop(pen: Pen, c: BandColors, flicker: number) {
  pen.put({ x: 47, y: 187, rot: -0.12 }, () => {
    pen.box(-19, -31, 38, 31, c.white, 1.5)
    pen.line(
      'M-14 -24H14M-14 -21H14M-14 -18H14M-14 -11H14M-14 -8H14M-14 -5H14',
      c.lacquerLit,
      0.9
    )
    pen.circle(-7, -18.5, 2, c.lacquer)
    pen.circle(2, -21.5, 2, c.lacquer)
    pen.circle(8, -7.5, 2, c.lacquer)
    pen.line('M-5.2 -18.5V-27M3.8 -21.5V-29M9.8 -7.5V-16', c.lacquer, 1.2)
  })
  pen.oval(200, 185.5, 11, 3.4, c.goldShade)
  pen.box(196.5, 168, 7, 17, c.white, 1.5)
  pen.put({ x: 200, y: 167, sx: 1, sy: flicker }, () => {
    pen.fill('M0 -14C6 -7 5 -1 0 0C-5 -1 -6 -7 0 -14Z', c.flame)
    pen.fill('M0 -7C2.6 -4 2 -1 0 0C-2 -1 -2.6 -4 0 -7Z', c.white)
  })
}

const BASS =
  'M0 -60C-10 -60 -15 -56 -19 -48C-25 -38 -28 -26 -24 -16C-21 -8 -21 0 -24 6C-40 14 -43 40 -37 50C-31 60 -15 62 0 62C15 62 31 60 37 50C43 40 40 14 24 6C21 0 21 -8 24 -16C28 -26 25 -38 19 -48C15 -56 10 -60 0 -60Z'

/**
 * Lily, on upright bass. `pluck` swings her hand across the strings, and
 * `twirl` spins the bass on its pin, from 0 all the way round to 1.
 */
export function lily(
  pen: Pen,
  c: BandColors,
  t: number,
  mood: Mood,
  pluck: number,
  twirl = 0
) {
  body(pen, c.frog, c.frogShade, c.frogBelly, c.frogShade)
  head(pen, mood, () => {
    ball(pen, 90, 78, 21, 20, c.frog, c.frogShade)
    ball(pen, 150, 78, 21, 20, c.frog, c.frogShade)
    ball(pen, 120, 117, 60, 42, c.frog, c.frogShade)
    pen.oval(90, 84, 19, 14, c.frog)
    pen.oval(149, 84, 18, 14, c.frog)
    pen.circle(90, 77, 12.5, c.white)
    pen.circle(150, 77, 12.5, c.white)
    eyes(pen, c, t, [91, 149], 78, 6.6, mood.joy)
    cheeks(pen, c, 80, 160, 125)
    pen.line('M98 126Q120 141 142 126', c.line, 2.8)
    pen.circle(115, 107, 1.5, c.frogShade)
    pen.circle(125, 107, 1.5, c.frogShade)
  })
  arm(
    pen,
    [
      [148, 172],
      [188, 168],
      [170, 122]
    ],
    c.frogShade,
    c.frog,
    14
  )
  // Side on it's as thick as it is deep, and then its back comes by.
  const face = Math.cos(twirl * Math.PI * 2)
  const wide = Math.max(0.3, Math.abs(face))
  pen.put({ x: 150, y: 184, rot: 0.13, sx: 1.06 * wide, sy: 1.06 }, () => {
    pen.line('M0 60V60.1', c.steel, 4)
    pen.fill(BASS, c.woodShade)
    if (wide > 0.3) {
      pen.put({ x: -2, y: -2, s: 0.93 }, () => pen.fill(BASS, c.wood))
    }
    pen.box(-4.6, -128, 9.2, 96, c.woodShade, 2)
    if (face <= 0.3) {
      pen.circle(0, -133, 6.6, c.wood)
      if (face < -0.3) pen.box(-1, -52, 2, 106, c.woodShade)
      return
    }
    pen.fill('M-4 -118H4L5 -8H-5Z', c.line)
    pen.fill('M-5 38H5L3.6 55H-3.6Z', c.line)
    pen.circle(0, -133, 6.6, c.wood)
    pen.circle(0, -133, 2.4, c.woodShade)
    pen.line(
      'M-13 0q-5 8 0 15q4 8 0 15M13 0q5 8 0 15q-4 8 0 15',
      c.woodShade,
      2.4
    )
    pen.line('M-12 30H12', c.white, 3)
    const hum = Math.sin(t * 70) * 0.9 * Math.max(0, 1 - pluck * 2)
    pen.line(
      (p) => {
        for (const x of [-3, -1, 1, 3]) {
          p.moveTo(x * 0.8, -118)
          p.quadraticCurveTo(x + hum, -20, x * 1.2, 30)
          p.lineTo(x * 0.8, 42)
        }
      },
      c.white,
      0.8
    )
    pen.line('M-6 -116H-12M-6 -122H-12M6 -116H12M6 -122H12', c.steel, 2.6)
  })
  // Over the neck, and at the strings, unless it's spinning.
  pen.circle(170, 121, 8.4, c.frog)
  const away = Math.sin(twirl * Math.PI) * 36
  arm(
    pen,
    [
      [91, 172],
      [74 - away * 0.6, 206 - away * 0.5],
      [141 - pluck * 13 - away * 1.5, 197 - pluck * 6 - away * 0.6]
    ],
    c.frogShade,
    c.frog,
    14
  )
}

const TAIL =
  'M96 230C62 240 26 218 32 180C36 156 56 146 66 154C62 176 72 204 102 212Z'

/**
 * Rusty, behind the bell of a trumpet pointed at us, which the world draws:
 * it holds the next one. `puff` fills his cheeks.
 */
export function rusty(
  pen: Pen,
  c: BandColors,
  t: number,
  sway: number,
  puff: number,
  joy = false
) {
  turn(pen, 98, 222, -sway * 1.6, () => {
    pen.fill(TAIL, c.foxShade)
    pen.fill(
      'M96 226C66 232 34 214 38 180C42 160 56 152 63 157C60 178 70 202 100 210Z',
      c.fox
    )
    pen.fill(
      'M32 180C36 156 56 146 66 154C62 164 61 172 62 180C54 173 48 184 42 178C38 184 35 184 32 180Z',
      c.white
    )
  })
  body(pen, c.fox, c.foxShade, c.white, c.foxDark)
  turn(pen, 120, 210, sway * 0.5, () => {
    pen.fill('M68 96L73 36L110 70Z', c.fox)
    pen.fill('M172 96L167 36L130 70Z', c.foxShade)
    // A hair past the ears, so that no orange shows around them.
    pen.fill('M72.8 35.2L70.4 62.1L90.4 51.5Z', c.foxDark)
    pen.fill('M167.2 35.2L169.6 62.1L149.6 51.5Z', c.foxDark)
    ball(pen, 120, 110, 55, 47, c.fox, c.foxShade)
    pen.fill(
      'M66.500 113Q88 160 120 153Q152 160 173.5 113Q148 128 120 121Q92 128 66.5 113Z',
      c.white
    )
    cheeks(pen, c, 82, 158, 121)
    const r = 8.5 + puff * 3
    for (const x of [103, 137]) pen.circle(x, 137, r, c.white)
    pen.oval(97, 139, 4.5, 3.2, c.blush)
    pen.oval(143, 139, 4.5, 3.2, c.blush)
    pen.oval(120, 125, 7, 5, c.line)
    eyes(pen, c, t, [100, 140], 104, 5.8, joy)
  })
}

/** Rusty's arms, reaching round to hold the bell. */
export function rustyArms(pen: Pen, c: BandColors, bell: number) {
  arm(
    pen,
    [
      [88, 172],
      [56, 178],
      [120 - bell - 1, 196]
    ],
    c.foxShade,
    c.foxDark,
    16
  )
  arm(
    pen,
    [
      [152, 172],
      [184, 178],
      [120 + bell + 1, 196]
    ],
    c.foxShade,
    c.foxDark,
    16
  )
}

/** Fingers over the rim, drawn once the bell is in place. */
export function rustyPaws(pen: Pen, c: BandColors, bell: number) {
  for (const side of [-1, 1]) {
    for (const [dx, dy] of [
      [2, -9],
      [-1.5, -1],
      [-1, 7]
    ] as const) {
      pen.oval(
        120 + side * (bell - 1 + dx * -1),
        194 + dy,
        8.5,
        4.6,
        c.foxDark,
        side * -0.1
      )
    }
  }
}

function drum(
  pen: Pen,
  c: BandColors,
  x: number,
  y: number,
  rx: number,
  ry: number,
  h: number
) {
  const shell = (p: Sink) => {
    p.moveTo(x - rx, y)
    p.lineTo(x - rx, y + h)
    p.ellipse(x, y + h, rx, ry, 0, Math.PI, 0, true)
    p.lineTo(x + rx, y)
    p.closePath()
  }
  pen.fill(shell, c.drum)
  pen.fill((p) => {
    p.moveTo(x + rx * 0.45, y)
    p.lineTo(x + rx * 0.45, y + h + ry * 0.88)
    p.ellipse(x, y + h, rx, ry, 0, 1.1, 0, true)
    p.lineTo(x + rx, y)
    p.closePath()
  }, c.drumShade)
  pen.oval(x, y, rx + 1, ry + 0.8, c.steel)
  pen.oval(x, y - 0.6, rx - 1.2, ry - 0.9, c.white)
}

function cymbal(
  pen: Pen,
  c: BandColors,
  x: number,
  y: number,
  rx: number,
  tilt: number
) {
  pen.put({ x, y, rot: tilt }, () => {
    pen.oval(0, 0, rx, rx * 0.2, c.goldShade)
    pen.oval(-rx * 0.04, -0.9, rx * 0.95, rx * 0.17, c.gold)
    pen.oval(0, -rx * 0.09, rx * 0.2, rx * 0.12, c.goldShade)
    pen.line(
      (p) => {
        p.moveTo(0, -rx * 0.14)
        p.lineTo(0, -rx * 0.14 - 5)
      },
      c.steel,
      2.4
    )
  })
}

/**
 * Hoot, on drums. `hits` are how lately each stick came down, 1 to 0, and
 * `crash` how hard the cymbals are swinging.
 */
export function hoot(
  pen: Pen,
  c: BandColors,
  t: number,
  mood: Mood,
  hits: readonly [number, number],
  crash = 0
) {
  const [l, r] = hits
  const ring = Math.sin(t * 24) * 0.3 * crash
  pen.line(
    'M54 100L30 238M30 226L16 248M30 226L44 248M198 136L216 238M216 226L204 248M216 226L230 248',
    c.steel,
    2.4
  )
  cymbal(pen, c, 54, 98, 29, -0.16 + Math.sin(t * 9) * 0.05 * l + ring)
  cymbal(pen, c, 199, 134, 33, 0.1 + Math.sin(t * 8) * 0.05 * r - ring)

  ball(pen, 120, 199, 45, 44, c.owl, c.owlShade)
  pen.oval(119, 196, 28, 30, c.owlBelly)
  head(pen, mood, () => {
    pen.fill('M67 100L64 48L102 72Z', c.owl)
    pen.fill('M173 100L176 48L138 72Z', c.owlShade)
    ball(pen, 120, 110, 55, 50, c.owl, c.owlShade)
    pen.circle(98, 106, 20, c.white)
    pen.circle(142, 106, 20, c.white)
    eyes(pen, c, t, [100, 140], 106, 8.4, mood.joy)
    pen.fill('M111 116H129L120 134Z', c.gold)
    pen.fill(
      'M120 46l4.600 9.5 10.4 1.4-7.5 7.3 1.8 10.3-9.3-4.9-9.3 4.9 1.8-10.3-7.5-7.3 10.4-1.400Z',
      c.gold
    )
  })

  pen.line('M46 152V238M46 228L34 248M46 228L58 248', c.steel, 2.4)
  pen.oval(46, 155, 23, 4.6, c.goldShade)
  cymbal(pen, c, 46, 150 + l, 23, 0)
  pen.line(
    'M190 226L186 248M222 226L228 248M138 206L132 248M166 206L172 248',
    c.steel,
    2.4
  )
  drum(pen, c, 206, 206, 22, 6, 22)
  // The bass drum, head on.
  pen.circle(120, 213, 36, c.drumShade)
  pen.circle(119, 212.5, 34, c.drum)
  pen.circle(120, 213, 29, c.white)
  pen.put({ x: 120, y: 214, s: 1 }, () =>
    pen.fill(
      'M0 -17l4.600 9.5 10.4 1.4-7.5 7.3 1.8 10.3-9.3-4.9-9.3 4.9 1.8-10.3-7.5-7.3 10.4-1.400Z',
      c.owl
    )
  )
  drum(pen, c, 100, 160, 21, 5.6, 16)
  drum(pen, c, 156, 182, 22, 5.8, 10)

  // Wings, and the sticks in them.
  const left: Joint = [66, 164 - (1 - l) * 12]
  const right: Joint = [168, 172 - (1 - r) * 14]
  pen.line(
    (p) => {
      p.moveTo(...left)
      p.lineTo(40, 148 - (1 - l) * 24)
      p.moveTo(...right)
      p.lineTo(150 - (1 - r) * 6, 180 - (1 - r) * 32)
    },
    c.wood,
    3.6
  )
  arm(pen, [[88, 172], [66, 190], left], c.owlShade, c.owl, 16)
  arm(pen, [[152, 172], [178, 196], right], c.owlShade, c.owl, 16)
}
