import type { Pen, Place, Sink } from '../engine/pen'
import { Spring } from '../engine/play'
import { type Scene, world } from '../engine/scene'
import { stephen, tagline, wu } from './lettering'
import {
  BOTTLE,
  bottle,
  CARDS,
  cards,
  HEADPHONES,
  headphones,
  KALIMBA,
  kalimba,
  lamp,
  LAMP_FOOT,
  LAMP_SHADE,
  MAC,
  mac,
  MAC_SCREEN,
  SAMPLER,
  sampler,
  watch
} from './objects'

const day = {
  wall: '#1c5641',
  lit: '#2f7c5e',
  dim: '#256a50',
  name: '#fdf1da',
  nameDim: '#dfe2c8',
  nameShade: '#b9cbb1',
  shelfTop: '#e9b878',
  shelf: '#c78a50',
  shelfShade: '#8f5a30',
  white: '#fffaf0',
  whiteShade: '#d5dccb',
  cream: '#f5e6c8',
  creamLit: '#fff6e2',
  creamShade: '#d8c49c',
  creamDeep: '#ab946b',
  brass: '#efb94c',
  brassShade: '#b57c22',
  wood: '#c2703a',
  woodLit: '#d88c52',
  woodShade: '#87451f',
  ink: '#18231e',
  inkSoft: '#3c4a44',
  silver: '#ebe8dc',
  silverShade: '#b9bcab',
  red: '#e8553a',
  leaf: '#a3ae6c',
  leafShade: '#76844a',
  leafLit: '#d3d79c'
}

const night: typeof day = {
  wall: '#0b2820',
  lit: '#3d6c3f',
  dim: '#1a4434',
  name: '#ffeabb',
  nameDim: '#c3c795',
  nameShade: '#7e9c88',
  shelfTop: '#e0a355',
  shelf: '#8b5a2f',
  shelfShade: '#3d2716',
  white: '#fff4d2',
  whiteShade: '#ffd98c',
  cream: '#ecd3a0',
  creamLit: '#ffecc2',
  creamShade: '#b0935f',
  creamDeep: '#6a5434',
  brass: '#f0b545',
  brassShade: '#94601a',
  wood: '#a45a2a',
  woodLit: '#c47a40',
  woodShade: '#5c2d14',
  ink: '#0b1411',
  inkSoft: '#26332d',
  silver: '#d6cdaf',
  silverShade: '#877f64',
  red: '#d94a30',
  leaf: '#8a9150',
  leafShade: '#566031',
  leafLit: '#b9b878'
}

type Colors = typeof day

type Thing = Place & {
  x: number
  y: number
  draw: (pen: Pen, c: Colors, now?: Date) => void
  /** Its outline, for the shadow it throws on the wall. */
  shadow: string
  /** Nearer the eye than the Mac's screen, or further. */
  height: number
}

type Layout = {
  shelf: number
  lamp: { x: number; s: number }
  mac: { x: number; s: number }
  things: Thing[]
  /** Left edge, top and scale of the painted name. */
  name: { x: number; y: number; s: number }
  /** Where the window's light starts, and its panes. */
  window: {
    x: number
    y: number
    w: number
    h: number
    across: number
    down: number
  }
  /** The twig outside it, whose shadow moves on the wall. */
  twig: Place & { x: number; y: number }
}

const WIDE: Layout = {
  shelf: 226,
  lamp: { x: 502, s: 1.08 },
  mac: { x: 258, s: 0.96 },
  name: { x: -604, y: -402, s: 0.1455 },
  window: { x: -700, y: -760, w: 392, h: 380, across: 3, down: 3 },
  twig: { x: 650, y: -404, s: 1.26, rot: 2.72 },
  things: [
    {
      x: -512,
      y: 0,
      s: 0.86,
      rot: -0.035,
      draw: kalimba,
      shadow: KALIMBA,
      height: -0.05
    },
    { x: -390, y: 6, s: 0.8, draw: bottle, shadow: BOTTLE, height: 0.03 },
    {
      x: -214,
      y: 4,
      s: 0.86,
      draw: headphones,
      shadow: HEADPHONES,
      height: 0.02
    },
    {
      x: 712,
      y: 0,
      s: 1,
      rot: 0.03,
      draw: sampler,
      shadow: SAMPLER,
      height: -0.02
    },
    { x: 14, y: 8, s: 0.74, draw: watch, shadow: '', height: 0.05 },
    { x: -738, y: 6, s: 0.92, draw: cards, shadow: CARDS, height: 0.02 },
    { x: 930, y: 6, s: 0.9, draw: bottle, shadow: BOTTLE, height: 0.02 }
  ]
}

const TALL: Layout = {
  shelf: 392,
  lamp: { x: 176, s: 1.2 },
  mac: { x: -56, s: 1.14 },
  name: { x: -306, y: -568, s: 0.1248 },
  window: { x: -470, y: -900, w: 330, h: 420, across: 3, down: 3 },
  twig: { x: -452, y: -76, s: 1.02, rot: -0.22 },
  things: [
    { x: -286, y: 6, s: 1.04, draw: bottle, shadow: BOTTLE, height: 0.03 },
    {
      x: 262,
      y: 8,
      s: 0.98,
      draw: headphones,
      shadow: HEADPHONES,
      height: 0.05
    },
    // Past the edges of a phone: only seen from the world before.
    {
      x: -470,
      y: 2,
      s: 0.98,
      rot: -0.03,
      draw: kalimba,
      shadow: KALIMBA,
      height: -0.05
    },
    {
      x: 498,
      y: 0,
      s: 1.16,
      rot: 0.03,
      draw: sampler,
      shadow: SAMPLER,
      height: -0.02
    },
    { x: -650, y: 8, s: 0.86, draw: watch, shadow: '', height: 0.05 },
    { x: 706, y: 6, s: 1.06, draw: cards, shadow: CARDS, height: 0.02 }
  ]
}

const layoutOf = (tall: boolean) => (tall ? TALL : WIDE)

const screenOf = (l: Layout) => ({
  x: l.mac.x + MAC_SCREEN.x * l.mac.s,
  y: l.shelf + MAC_SCREEN.y * l.mac.s,
  w: MAC_SCREEN.w * l.mac.s,
  h: MAC_SCREEN.h * l.mac.s,
  r: MAC_SCREEN.r * l.mac.s
})

/** Sun through a tall window: panes with upright sides and slanting sills. */
function sunlight(p: Sink, { window: { x, y, w, h, across, down } }: Layout) {
  const slant = 0.42
  const bar = 26
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      const l = x + i * (w + bar)
      const t = y + j * (h + bar) + i * (w + bar) * slant
      p.moveTo(l, t)
      p.lineTo(l + w, t + w * slant)
      p.lineTo(l + w, t + w * slant + h)
      p.lineTo(l, t + h)
      p.closePath()
    }
  }
}

/** Leaves stirring outside, for light that isn't quite still. */
function leaves(pen: Pen, l: Layout, color: string, t: number) {
  pen.put(
    { ...l.twig, rot: (l.twig.rot ?? 0) + Math.sin(t * 0.55) * 0.018 },
    () => {
      pen.line('M0 0C120 -26 260 -20 400 34', color, 7)
      for (let i = 0; i < 9; i++) {
        const f = 0.12 + i * 0.105
        const x = 400 * f
        const y = -52 * f + 86 * f * f
        const side = i % 2 ? 1 : -1
        const stir = Math.sin(t * 1.3 + i * 1.9) * 0.09
        pen.put(
          { x, y, rot: side * 0.78 + 0.14 + stir, s: 1.12 - f * 0.4 },
          () => pen.fill('M0 0C16 -30 58 -36 104 -4C62 24 20 22 0 0Z', color)
        )
      }
    }
  )
}

function lettering(pen: Pen, l: Layout, color: string) {
  const { x, y, s } = l.name
  // Capitals are 681 units tall, so this sits the first line's top at `y`.
  pen.put({ x, y: y + 681 * s, s }, () => pen.fill(stephen.d, color))
  const wide = (stephen.width / wu.width) * 1.003
  const second = y + 681 * s + 150 * s + 681 * s * wide
  pen.put({ x: x - 2, y: second, s: s * wide }, () => pen.fill(wu.d, color))
  pen.put({ x: x + 1, y: second + 398 * s, s: s * 0.418 }, () =>
    pen.fill(tagline.d, color)
  )
}

function wall(s: Scene, c: Colors, l: Layout) {
  const { pen } = s
  const lampAt = { x: l.lamp.x, y: l.shelf - 400 * l.lamp.s }

  // What each thing blocks: straight down the sun's slant by day, away from
  // the lamp by night.
  const shadows = (fromLamp: boolean) => {
    for (const thing of l.things) {
      if (!thing.shadow) continue
      const y = l.shelf + thing.y
      const dx = fromLamp ? (thing.x - lampAt.x) * 0.16 : 46
      const dy = fromLamp ? 6 : 20
      pen.put({ ...thing, x: thing.x + dx, y: y + dy }, () =>
        pen.fill(thing.shadow, c.wall)
      )
    }
    const dx = fromLamp ? (l.mac.x - lampAt.x) * 0.2 : 58
    pen.put({ x: l.mac.x + dx, y: l.shelf + 24, s: l.mac.s }, () =>
      pen.fill(MAC, c.wall)
    )
  }

  // Light first, then everything that blocks it in the colour of the wall, so
  // that no edge of the light shows through a shadow. The name goes on last.
  const r = s.tall ? 560 : 640
  const lamplight = (reach: number) => (p: Sink) =>
    p.arc(lampAt.x, lampAt.y, reach, 0, Math.PI * 2)

  pen.box(-1700, -1400, 3400, 2800, c.wall)
  s.by('day', () => {
    pen.fill((p) => sunlight(p, l), c.lit)
    leaves(pen, l, c.wall, s.t)
    shadows(false)
    pen.put({ x: l.lamp.x + 74, y: l.shelf + 34, s: l.lamp.s }, () => {
      pen.fill(LAMP_SHADE, c.wall)
      pen.box(-10, -310, 20, 320, c.wall)
    })
    // None gets under the shelf, where the title goes.
    pen.box(-1700, l.shelf, 3400, 1200, c.wall)
  })
  s.by('night', () => {
    pen.fill(lamplight(r * 1.52), c.dim)
    pen.fill(lamplight(r), c.lit)
    shadows(true)
    pen.box(-1700, l.shelf + 20, 3400, 1200, c.wall)
  })

  lettering(pen, l, c.nameShade)
  s.by('day', () =>
    pen.clip(
      (p) => sunlight(p, l),
      () => lettering(pen, l, c.name)
    )
  )
  s.by('night', () => {
    pen.clip(lamplight(r * 1.52), () => lettering(pen, l, c.nameDim))
    pen.clip(lamplight(r), () => lettering(pen, l, c.name))
  })
}

export const things = world({
  id: 'things',
  ground: { day: '#1c5641', night: '#0b2820' },
  ink: {
    top: { day: '#fdf1da', night: '#ffeabb' },
    foot: { day: '#fdf1da', night: '#ffeabb' }
  },
  portal: (tall) => screenOf(layoutOf(tall)),
  spots: (tall) => {
    const l = layoutOf(tall)
    const at = l.things.find((thing) => thing.draw === sampler)!
    const { s = 1 } = at
    return [
      {
        to: 'ko-ii',
        x: at.x - 88 * s,
        y: l.shelf - 238 * s,
        w: 176 * s,
        h: 238 * s
      }
    ]
  },
  // It's this lamp that makes it night in here, so it turns that on and off.
  toys: (tall) => {
    const { shelf, lamp } = layoutOf(tall)
    const at = { x: lamp.x, y: shelf, s: lamp.s }
    return [
      { name: 'lamp', d: LAMP_SHADE, at, still: true },
      { name: 'lamp-foot', d: LAMP_FOOT, at, still: true }
    ]
  },
  palette: { day, night },
  draw(s, c) {
    const { pen, hand } = s
    const l = layoutOf(s.tall)
    // The watch keeps real time, once there's someone to see it.
    const now = s.t > 0 ? new Date() : undefined
    const stand = (thing: Thing) => {
      const up = thing.draw === sampler ? s.hot('ko-ii') : 0
      const { rot = 0 } = thing
      s.at(thing.height, () =>
        pen.put(
          { ...thing, y: l.shelf + thing.y - up * 14, rot: rot * (1 - up) },
          () => thing.draw(pen, c, now)
        )
      )
    }

    s.at(-0.16, () => wall(s, c, l))

    s.at(0, () => {
      pen.box(-1700, l.shelf - 14, 3400, 24, c.shelfTop)
      pen.box(-1700, l.shelf + 10, 3400, 26, c.shelf)
    })
    for (const thing of l.things) if (thing.height <= 0) stand(thing)
    const lampDown = s.keep(() => new Spring(900, 46))
    lampDown.step(hand.down && hand.over?.startsWith('lamp') ? 1 : 0, s.dt)
    s.at(-0.03, () =>
      pen.put({ x: l.lamp.x, y: l.shelf, s: l.lamp.s }, () =>
        lamp(pen, c, lampDown.now)
      )
    )
    pen.put({ x: l.mac.x, y: l.shelf + 2, s: l.mac.s }, () => mac(pen, c))
    s.next()
    for (const thing of l.things) if (thing.height > 0) stand(thing)
  }
})
