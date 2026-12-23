import type { Pen } from '../engine/pen'
import { ease, Spring } from '../engine/play'
import { outline, type Scene, world } from '../engine/scene'

const TAU = Math.PI * 2

// The game's own colours: lawn, crates, stones, mint Pip and coral Bomba.
const day = {
  ink: '#2a2440',
  lawn: '#bfe69f',
  lawnDark: '#aeda90',
  tuft: '#6cb865',
  shadow: '#84bd74',
  crate: '#ecb56f',
  crateLit: '#f8d09a',
  crateShade: '#c78645',
  stone: '#a5b2c0',
  stoneLit: '#c0cad5',
  stoneShade: '#76838f',
  pip: '#8bebbc',
  pipShade: '#5cc897',
  pipBelly: '#effff5',
  bomba: '#ff8a65',
  bombaShade: '#e2634a',
  bombaBelly: '#ffe9d8',
  bombaEar: '#c2503a',
  mochi: '#ffb3cf',
  mochiShade: '#e988ae',
  mochiEar: '#d1527f',
  blush: '#ff9ba4',
  white: '#ffffff',
  balloon: '#4ba3ec',
  balloonShade: '#2467c4',
  water: '#4fa3e6',
  waterLit: '#82c9f6',
  waterCore: '#d3efff',
  petal: '#ffffff',
  pollen: '#ffd24d'
}

const night: typeof day = {
  ink: '#0d0a24',
  lawn: '#25695a',
  lawnDark: '#1f5c51',
  tuft: '#3f8f6d',
  shadow: '#143f3f',
  crate: '#8d6350',
  crateLit: '#ba8a68',
  crateShade: '#573b41',
  stone: '#56678a',
  stoneLit: '#7c8fb0',
  stoneShade: '#36426a',
  pip: '#5fc3a4',
  pipShade: '#37917f',
  pipBelly: '#cdf2e4',
  bomba: '#cf6a62',
  bombaShade: '#9a4457',
  bombaBelly: '#f0cbbd',
  bombaEar: '#84344a',
  mochi: '#c98bb8',
  mochiShade: '#96618f',
  mochiEar: '#8a3a6c',
  blush: '#f08a94',
  white: '#f2f6ff',
  balloon: '#3f8fdc',
  balloonShade: '#1d4a9c',
  water: '#2a6fb8',
  waterLit: '#4f9fe0',
  waterCore: '#a9d8f8',
  petal: '#cfdcf5',
  pollen: '#ffcf5a'
}

type Colors = typeof day

const INK = 11

type Block = { col: number; row: number; kind: 'crate' | 'stone' }

type Layout = {
  /** The size of a tile, in units, which sizes everything else. */
  tile: number
  /** The middle of the tile the balloon is on. */
  x: number
  y: number
  r: number
  blocks: readonly Block[]
  /** Where a balloon has just gone off, and how far it reached each way. */
  splash: {
    col: number
    row: number
    left: number
    right: number
    up: number
    down: number
  }
  /** The one in a bubble. */
  bubble: { x: number; y: number; s: number }
  tufts: readonly (readonly [number, number])[]
  daisies: readonly (readonly [number, number])[]
}

const WIDE: Layout = {
  tile: 236,
  x: -10,
  y: -40,
  r: 92,
  blocks: [
    { col: -5, row: -1, kind: 'stone' },
    { col: -4, row: -3, kind: 'crate' },
    { col: -1, row: -3, kind: 'crate' },
    { col: 0, row: -3, kind: 'stone' },
    { col: -3, row: -1, kind: 'stone' },
    { col: 3, row: -1, kind: 'crate' },
    { col: 4, row: -1, kind: 'crate' },
    { col: 6, row: -1, kind: 'stone' },
    { col: -4, row: 0, kind: 'crate' },
    { col: -3, row: 0, kind: 'crate' },
    { col: 5, row: 0, kind: 'stone' },
    { col: -5, row: 0, kind: 'stone' },
    { col: 1, row: 1, kind: 'crate' }
  ],
  splash: { col: 3, row: 1, left: 1, right: 3, up: 1, down: 0 },
  bubble: { x: -478, y: -236, s: 1.5 },
  tufts: [
    [-1.2, 1.1],
    [-3.3, 1.3],
    [0.2, -1.2],
    [2.1, -1.5],
    [2.35, 0.75],
    [0.15, 1.75],
    [-1.1, -1.5],
    [-2.2, 0.4]
  ],
  daisies: [
    [-1.62, 0.78],
    [2.2, -0.85],
    [-0.55, 1.05],
    [0.86, 0.72]
  ]
}

const TALL: Layout = {
  tile: 208,
  x: 0,
  y: -84,
  r: 90,
  blocks: [
    { col: -1, row: -2, kind: 'stone' },
    { col: 1, row: -1, kind: 'crate' },
    { col: 0, row: -2, kind: 'crate' },
    { col: 0, row: 1, kind: 'crate' },
    { col: 1, row: 1, kind: 'stone' },
    { col: -2, row: 0, kind: 'stone' },
    { col: 2, row: 0, kind: 'stone' }
  ],
  splash: { col: -1, row: 2, left: 2, right: 3, up: 0.6, down: 0 },
  bubble: { x: -102, y: -330, s: 1.32 },
  tufts: [
    [0.55, -1.35],
    [0.9, -2.3],
    [-1.32, 0.62]
  ],
  daisies: [
    [0.28, -0.98],
    [1.25, -1.9]
  ]
}

function lawn(pen: Pen, c: Colors, l: Layout) {
  pen.box(-1700, -1500, 3400, 3000, c.lawn)
  pen.fill((p) => {
    for (let row = -7; row <= 7; row++) {
      for (let col = -8; col <= 8; col++) {
        if ((row + col) % 2 === 0) continue
        const x = l.x + (col - 0.5) * l.tile
        const y = l.y + (row - 0.5) * l.tile
        p.moveTo(x, y)
        p.lineTo(x + l.tile, y)
        p.lineTo(x + l.tile, y + l.tile)
        p.lineTo(x, y + l.tile)
        p.closePath()
      }
    }
  }, c.lawnDark)
  pen.line(
    (p) => {
      for (const [col, row] of l.tufts) {
        const x = l.x + col * l.tile
        const y = l.y + row * l.tile
        for (const [dx, lean] of [
          [-15, -12],
          [0, 3],
          [15, 15]
        ] as const) {
          p.moveTo(x + dx, y + 18)
          p.lineTo(x + dx + lean, y - 20)
        }
      }
    },
    c.tuft,
    8
  )
  for (const [col, row] of l.daisies) {
    const x = l.x + col * l.tile
    const y = l.y + row * l.tile
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + col
      pen.circle(x + Math.cos(a) * 13, y + Math.sin(a) * 13, 10, c.petal)
    }
    pen.circle(x, y, 8.5, c.pollen)
  }
}

function crate(pen: Pen, c: Colors, x: number, y: number, tile: number) {
  const w = tile * 0.93
  const l = x - w / 2
  const t = y - w / 2
  pen.box(l, t, w, w, c.ink, 30)
  pen.box(l + INK, t + INK, w - INK * 2, w - INK * 2, c.crateShade, 21)
  pen.box(l + INK, t + INK, w - INK * 2, w - INK * 2 - 32, c.crate, 21)
  pen.box(l + 26, t + 26, w - 52, w - 84, c.crateShade, 9)
  const inner = { x: l + 32, y: t + 32, w: w - 64, h: w - 96 }
  pen.box(inner.x, inner.y, inner.w, inner.h, c.crate, 5)
  pen.box(inner.x, inner.y + inner.h * 0.32, inner.w, 5, c.crateShade)
  pen.box(inner.x, inner.y + inner.h * 0.66, inner.w, 5, c.crateShade)
  pen.line(
    `M${inner.x + 12} ${inner.y + inner.h - 14}L${inner.x + inner.w - 12} ${inner.y + 14}`,
    c.crateLit,
    24,
    'butt'
  )
  pen.box(l + 24, t + INK + 5, w * 0.4, 8, c.crateLit, 4)
}

function stone(pen: Pen, c: Colors, x: number, y: number, tile: number) {
  const w = tile * 0.95
  const l = x - w / 2
  const t = y - w / 2
  pen.box(l, t, w, w, c.ink, 24)
  pen.box(l + INK, t + INK, w - INK * 2, w - INK * 2, c.stoneShade, 15)
  pen.box(l + INK, t + INK, w - INK * 2, w - INK * 2 - 38, c.stone, 15)
  pen.box(l + INK + 12, t + INK + 9, w * 0.42, 10, c.stoneLit, 5)
  pen.box(l + INK + 12, t + INK + 9, 10, w * 0.24, c.stoneLit, 5)
}

function splash(s: Scene, c: Colors, l: Layout) {
  const { pen } = s
  const { col, row, left, right, up, down } = l.splash
  const x = l.x + col * l.tile
  const y = l.y + row * l.tile
  const arms = (width: number, back: number) => {
    const d =
      `M${x - left * l.tile - back} ${y}H${x + right * l.tile + back}` +
      (up || down
        ? `M${x} ${y - (up ? up * l.tile + back : 0)}V${y + (down ? down * l.tile + back : 0)}`
        : '')
    return [d, width] as const
  }
  const slosh = Math.sin(s.t * 2.2) * 4
  for (const [[d, width], color] of [
    [arms(l.tile * 0.98, 10), c.ink],
    [arms(l.tile * 0.98 - INK * 2, 10), c.water],
    [arms(l.tile * 0.62 + slosh, 0), c.waterLit],
    [arms(l.tile * 0.2 - slosh * 0.5, -6), c.waterCore]
  ] as const) {
    pen.line(d, color, width)
  }
  const drops = [
    [-1.2, -0.3, 9],
    [-0.7, 0.33, 7],
    [0.36, -0.9, 8],
    [-0.36, -0.7, 6],
    [1.3, -0.31, 9],
    [1.9, 0.3, 7],
    [0.35, 1.1, 7]
  ] as const
  for (const [dx, dy, r] of drops) {
    if (dx < -left - 0.3 || dy < -up - 0.4 || dy > down + 0.4) continue
    pen.circle(x + dx * l.tile, y + dy * l.tile + slosh, r, c.waterCore)
  }
}

const GRAVITY = 2500

/** Someone on their own two feet: they hop when they're touched. */
class Hopper {
  /** How high off the grass, and how squashed: below 0 is stretched. */
  z = 0
  squash = new Spring(460, 16)
  private speed = 0
  private wasNear = false

  get isUp() {
    return this.z > 0
  }

  hop(speed: number) {
    // Not again from up in the air, or they'd be gone.
    if (this.z > 46) return
    this.speed = speed
    this.z = Math.max(this.z, 0.01)
    this.squash.speed -= 3
  }

  /** Let go of, up in the air. */
  drop(from: number) {
    this.speed = 260
    this.z = from
  }

  step(s: Scene, name: string) {
    const { dt } = s
    const isNear = s.hot(name) > 0.1
    if (s.pressed(name)) this.hop(690)
    else if (isNear && !this.wasNear && !this.isUp) this.hop(370)
    this.wasNear = isNear
    if (this.isUp) {
      this.z += this.speed * dt - (GRAVITY / 2) * dt * dt
      this.speed -= GRAVITY * dt
      if (this.z <= 0) {
        this.z = 0
        // Harder from higher up.
        this.squash.speed += 2 + Math.abs(this.speed) * 0.011
        this.speed = 0
      }
    }
    this.squash.step(this.isUp ? -0.12 : 0, dt)
  }
}

/** How long someone let out of a bubble has, in seconds, until the next one. */
const FREE = 5
/** How long a bubble takes to burst. */
const BURST = 0.42

type Cast = {
  pip: Hopper
  bomba: Hopper
  mochi: Hopper
  /** How much of a bubble there is around Mochi, and how it wobbles. */
  skin: number
  wobble: Spring
  /** Seconds since the last one burst. */
  burst: number
  /** How much of the way it has carried her up. */
  carried: number
}

function perform(s: Scene, rise: number): Cast {
  const { dt } = s
  const cast = s.keep<Cast>(() => ({
    pip: new Hopper(),
    bomba: new Hopper(),
    mochi: new Hopper(),
    skin: 1,
    wobble: new Spring(210, 6),
    burst: 1e3,
    carried: 1
  }))
  cast.pip.step(s, 'pip')
  cast.bomba.step(s, 'bomba')
  const { mochi, wobble } = cast
  cast.burst += dt
  if (cast.skin === 0) mochi.step(s, 'mochi')
  else {
    if (s.pressed('mochi')) {
      cast.burst = 0
      cast.skin = 0
      mochi.drop(Math.max(0.01, cast.carried * rise))
      cast.carried = 0
    }
    wobble.step(s.hot('mochi') * 0.5, dt)
  }
  if (cast.burst > FREE && !mochi.isUp) {
    if (cast.skin === 0) wobble.speed = 14
    cast.skin = Math.min(1, cast.skin + dt * 2.2)
    if (cast.skin > 0.7) cast.carried = ease(cast.carried, 1, 2.4, dt)
  }
  return cast
}

const BODY =
  'M0 -34C26 -34 34 -14 34 4C34 26 20 34 0 34C-20 34 -34 26 -34 4C-34 -14 -26 -34 0 -34Z'

type Critter = {
  body: string
  shade: string
  belly: string
  /** Which way they're looking. */
  look: -1 | 0 | 1
  /** Drawn before the body: ears. */
  behind: (pen: Pen, wiggle: number) => void
}

/** One of the game's characters, in its own 100-unit box. */
function critter(
  s: Scene,
  c: Colors,
  who: Critter,
  beat: number,
  { squash: { now: squash }, isUp }: Hopper
) {
  const { pen, t } = s
  const breath = Math.sin(t * 2.1 + beat)
  const line = INK / 2.45
  const sx = 1 + breath * 0.022 + squash * 0.7
  const sy = 1 - breath * 0.03 - squash * 0.8
  pen.put({ y: 34, sx, sy }, () =>
    pen.put({ y: -34 }, () => {
      who.behind(pen, Math.sin(t * 3 + beat) * 0.03)
      for (const x of [-14, 14]) {
        pen.box(x - 9.5, 25, 19, 17, c.ink, 8)
        pen.box(x - 9.5 + line, 25, 19 - line * 2, 17 - line, who.body, 5)
      }
      pen.fill(BODY, who.shade)
      pen.clip(BODY, () => {
        pen.put({ x: -5, y: -4.5 }, () => pen.fill(BODY, who.body))
        pen.oval(who.look * 4, 14, 19, 17, who.belly)
      })
      pen.line(BODY, c.ink, line * 1.12)
      const x = who.look * 9
      pen.oval(x - 19, 0, 5, 3.2, c.blush)
      pen.oval(x + 19 - who.look * 3, 0, 5, 3.2, c.blush)
      const blink = (t * 0.27 + beat * 0.31) % 1 < 0.035
      if (isUp) {
        pen.line(
          `M${x - 15} -6Q${x - 10} -14 ${x - 5} -6M${x + 5} -6Q${x + 10} -14 ${x + 15} -6`,
          c.ink,
          3.4
        )
        pen.fill(
          `M${x - 6} 1H${x + 6}C${x + 6} 13 ${x - 6} 13 ${x - 6} 1Z`,
          c.ink
        )
        return
      }
      if (blink) {
        pen.line(`M${x - 14} -8H${x - 6}M${x + 6} -8H${x + 14}`, c.ink, 3)
      } else {
        for (const e of [-10, 10]) {
          pen.oval(x + e, -8, 4.9, 5.4, c.ink)
          pen.circle(x + e + 1.6, -10, 1.8, c.white)
        }
      }
      pen.line(
        (p) => {
          p.moveTo(
            x + Math.cos(0.15 * Math.PI) * 5,
            2 + Math.sin(0.15 * Math.PI) * 5
          )
          p.arc(x, 2, 5, 0.15 * Math.PI, 0.85 * Math.PI)
        },
        c.ink,
        3
      )
    })
  )
}

function pip(c: Colors, look: -1 | 0 | 1): Critter {
  return {
    body: c.pip,
    shade: c.pipShade,
    belly: c.pipBelly,
    look,
    behind(pen, wiggle) {
      for (const side of [-1, 1]) {
        pen.put({ x: side * 13, y: -30, rot: side * 0.16 + wiggle }, () => {
          pen.oval(0, -18, 10.4, 24, c.ink)
          pen.oval(0, -18, 6.2, 19.8, c.pip)
          pen.fill(
            'M1 -37.6A6.2 19.8 0 0 1 1 1.6A9 30 0 0 0 1 -37.6Z',
            c.pipShade
          )
          pen.oval(-0.6, -16, 3, 12.5, c.pipBelly)
        })
      }
    }
  }
}

function bomba(c: Colors, look: -1 | 0 | 1): Critter {
  return {
    body: c.bomba,
    shade: c.bombaShade,
    belly: c.bombaBelly,
    look,
    behind(pen) {
      for (const side of [-1, 1]) {
        pen.circle(side * 23, -29, 13.4, c.ink)
        pen.circle(side * 23, -29, 9.2, side < 0 ? c.bomba : c.bombaShade)
        pen.circle(side * 23, -28.4, 4.8, c.bombaEar)
      }
    }
  }
}

function mochi(c: Colors, look: -1 | 0 | 1): Critter {
  return {
    body: c.mochi,
    shade: c.mochiShade,
    belly: c.white,
    look,
    behind(pen) {
      for (const side of [-1, 1]) {
        const ear = `M${side * 6} -30L${side * 27} -50L${side * 31} -18Z`
        pen.fill(ear, side < 0 ? c.mochi : c.mochiShade)
        pen.line(ear, c.ink, 5)
        pen.fill(
          `M${side * 14} -32L${side * 24} -41L${side * 26} -26Z`,
          c.mochiEar
        )
      }
    }
  }
}

/** What's left of a bubble: its rim in pieces, on their way out. */
function burstBubble(
  pen: Pen,
  c: Colors,
  x: number,
  y: number,
  r: number,
  since: number
) {
  const f = since / BURST
  const out = 1 - (1 - f) ** 3
  const left = 1 - f
  pen.line(
    (p) => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + 0.2
        const far = r * (1 + out * (i % 2 ? 0.34 : 0.22))
        const half = 0.2 * left
        p.moveTo(x + Math.cos(a - half) * far, y + Math.sin(a - half) * far)
        p.arc(x, y, far, a - half, a + half)
      }
    },
    c.white,
    8 * left + 1
  )
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9) * TAU + 0.2
    const far = r * (0.98 + out * (i % 2 ? 0.62 : 0.44))
    pen.circle(
      x + Math.cos(a) * far,
      y + Math.sin(a) * far + f * f * 26,
      (i % 3 ? 7 : 10) * left,
      c.white
    )
  }
}

export const splashpanic = world({
  id: 'splashpanic',
  ground: { day: '#b7e097', night: '#226356' },
  ink: {
    top: { day: '#2a2440', night: '#f2f6ff' },
    foot: { day: '#2a2440', night: '#f2f6ff' }
  },
  portal: (tall) => {
    const { x, y, r } = tall ? TALL : WIDE
    return { x, y, rx: r, ry: r * 1.05 }
  },
  toys: (tall) => {
    const l = tall ? TALL : WIDE
    const { x, y, tile, bubble: b } = l
    const size = tile * 0.0106
    const stands = (side: -1 | 1) =>
      outline.oval(x + side * tile * 1.03, y - 16 * size, 43 * size, 62 * size)
    return [
      {
        name: 'mochi',
        d: outline.oval(b.x, b.y + 14 * b.s, 72 * b.s, 86 * b.s)
      },
      { name: 'pip', d: stands(-1) },
      { name: 'bomba', d: stands(1) }
    ]
  },
  palette: { day, night },
  draw(s, c) {
    const { pen, t } = s
    const l = s.tall ? TALL : WIDE
    const settle = 1 - Math.min(1, s.fall * 1.6)
    /** How high a bubble floats. */
    const rise = 43 * l.bubble.s
    const cast = perform(s, rise)

    lawn(pen, c, l)

    const shade = (x: number, y: number, rx: number, ry: number, z = 0) => {
      const far = 1 - Math.min(0.5, z / 260)
      pen.oval(
        x + rx * 0.42 + z * 0.3,
        y + ry * 0.2,
        rx * 1.12 * far,
        ry * far,
        c.shadow
      )
    }

    // Shadows first, all falling the same way across the grass.
    for (const { col, row } of l.blocks) {
      const w = l.tile * 0.93
      const x = l.x + col * l.tile - w / 2
      const y = l.y + row * l.tile - w / 2
      pen.fill(
        `M${x + 24} ${y + w - 12}L${x + 62} ${y + w + 26}H${x + w + 26}Q${x + w + 40} ${y + w + 26} ${x + w + 40} ${y + w + 12}V${y + 60}L${x + w - 10} ${y + 24}Z`,
        c.shadow
      )
    }

    splash(s, c, l)

    const drawBlock = ({ col, row, kind }: Block) => {
      const x = l.x + col * l.tile
      const y = l.y + row * l.tile
      if (!s.sees(x, y, l.tile)) return
      if (kind === 'crate') crate(pen, c, x, y, l.tile)
      else stone(pen, c, x, y, l.tile)
    }
    for (const block of l.blocks) if (block.row < 0) drawBlock(block)

    // Someone's already been caught.
    const { carried, skin, wobble, burst } = cast
    const floating = Math.sin(t * 1.1) * 8 * carried
    const b = l.bubble
    s.at(0.05, () => {
      const by = b.y + floating + (1 - carried) * rise - cast.mochi.z
      shade(b.x + 10, b.y + 92 * b.s * 0.92, 46 * b.s, 13 * b.s)
      const rot = Math.sin(t * 0.8) * 0.09 * carried
      pen.put({ x: b.x, y: by, s: b.s, rot }, () =>
        critter(s, c, mochi(c, 1), 5, cast.mochi)
      )
      if (burst < BURST) burstBubble(pen, c, b.x, b.y - 4, 68 * b.s, burst)
      if (skin === 0) return
      const r = 68 * b.s
      const give = wobble.now * 0.11
      const size = 0.7 + 0.3 * skin * (2 - skin)
      pen.put(
        { x: b.x, y: by - 4, sx: size * (1 + give), sy: size * (1 - give) },
        () => {
          pen.line((p) => p.arc(0, 0, r, 0, TAU), c.white, 8 * skin)
          pen.line((p) => p.arc(0, 0, r - 16, 3.5, 4.35), c.white, 9 * skin)
          pen.line((p) => p.arc(0, 0, r - 16, 0.5, 0.95), c.white, 7 * skin)
        }
      )
    })

    // The two who are about to be.
    const size = l.tile * 0.0106
    const near = l.tile * 1.03
    shade(l.x - near, l.y + 104, 78, 24, cast.pip.z)
    shade(l.x + near, l.y + 104, 80, 24, cast.bomba.z)
    shade(l.x, l.y + l.r * 1, l.r * 0.9, 26)
    s.at(0.03, () => {
      pen.put({ x: l.x - near, y: l.y + 6 - cast.pip.z, s: size }, () =>
        critter(s, c, pip(c, 1), 0, cast.pip)
      )
      pen.put({ x: l.x + near, y: l.y + 6 - cast.bomba.z, s: size }, () =>
        critter(s, c, bomba(c, -1), 2.4, cast.bomba)
      )
    })

    // The balloon, full of night.
    const throb = 1 + Math.sin(t * 3.4) * 0.018 * settle
    const rx = l.r * throb
    const ry = l.r * 1.05 * throb
    pen.put({ x: l.x, y: l.y - ry, rot: Math.sin(t * 1.7) * 0.05 }, () => {
      pen.box(-23, -38, 46, 42, c.ink, 13)
      pen.box(-13, -28, 26, 32, c.balloon, 6)
      pen.box(1, -28, 12, 32, c.balloonShade, 6)
    })
    pen.oval(l.x, l.y, rx + INK * 1.25, ry + INK * 1.25, c.ink)
    s.next(throb)
    if (settle > 0) {
      pen.clip(
        (p) => p.ellipse(l.x, l.y, rx, ry, 0, 0, TAU),
        () => {
          // Lit from the upper left, like everything else out here.
          pen.line(
            (p) =>
              p.arc(l.x - l.r * 0.12, l.y - l.r * 0.14, l.r * 0.99, -0.62, 2.1),
            c.balloonShade,
            l.r * 0.2 * settle,
            'butt'
          )
          pen.oval(
            l.x - l.r * 0.42,
            l.y - l.r * 0.52,
            l.r * 0.21 * settle,
            l.r * 0.11 * settle,
            c.white,
            -0.7
          )
          pen.oval(
            l.x - l.r * 0.67,
            l.y - l.r * 0.18,
            l.r * 0.075 * settle,
            l.r * 0.05 * settle,
            c.white,
            -1.2
          )
        }
      )
    }

    for (const block of l.blocks) if (block.row >= 0) drawBlock(block)

    // Fireflies, once it's dark.
    s.by('night', () => {
      for (let i = 0; i < 9; i++) {
        const x = Math.sin(i * 12.9 + t * 0.21) * (s.tall ? 320 : 720)
        // Up on the lawn, not down among the words.
        const y = Math.sin(i * 7.7 + t * 0.17) * (s.tall ? 480 : 340) - 90
        const glow = Math.max(0, Math.sin(t * 1.3 + i * 2.2))
        if (glow > 0.05) s.at(0.12, () => pen.circle(x, y, 6 * glow, c.pollen))
      }
    })
  }
})
