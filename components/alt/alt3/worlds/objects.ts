/**
 * The real things on the shelf, drawn from their photos. Each stands on
 * (0, 0), its bottom centre, at the scale of the shelf. Light comes from the
 * upper left, so each is a lit colour with a flat shade down its right.
 */

import type { Pen } from '../engine/pen'

export type ShelfColors = {
  white: string
  whiteShade: string
  cream: string
  creamLit: string
  creamShade: string
  creamDeep: string
  brass: string
  brassShade: string
  wood: string
  woodLit: string
  woodShade: string
  ink: string
  inkSoft: string
  silver: string
  silverShade: string
  red: string
  leaf: string
  leafShade: string
  leafLit: string
}

const DOME =
  'M-170 -302C-170 -388 -150 -452 -106 -482C-82 -498 -42 -504 0 -504C42 -504 82 -498 106 -482C150 -452 170 -388 170 -302'
const SCALLOPS =
  'Q141 -286 113 -300Q85 -285 57 -300Q28 -285 0 -300Q-28 -285 -57 -300Q-85 -285 -113 -300Q-141 -286 -170 -302Z'

/**
 * IKEA AKTERSPRING: a pleated white glass dome on a twin brass stem. Its button
 * is on the base, and goes `down`.
 */
export function lamp(pen: Pen, c: ShelfColors, down = 0) {
  // Base, seen just from above.
  pen.oval(0, -10, 108, 15, c.brassShade)
  pen.oval(0, -17, 108, 14, c.brass)
  pen.box(44, -34 + down * 7, 18, 16 - down * 7, c.brassShade, 4)
  pen.box(44, -36 + down * 7, 18, 6, c.brass, 3)
  pen.box(-10, -306, 9, 292, c.brass)
  pen.box(1, -306, 9, 292, c.brassShade)
  pen.box(-10, -306, 20, 26, c.woodShade)
  pen.fill(DOME + SCALLOPS, c.white)
  // Each pleat is a fold of shade that closes towards the top.
  pen.fill(
    'M170 -302C170 -388 150 -452 106 -482C122 -440 128 -372 124 -298Q148 -288 170 -302Z',
    c.whiteShade
  )
  for (const [x, w] of [
    [-113, 15],
    [-57, 18],
    [0, 18],
    [57, 20]
  ] as const) {
    const top = x * 0.46
    pen.fill(
      `M${x - w * 0.35} -299C${x - w * 0.3 - 4} -390 ${top - 3} -450 ${top} -486C${top + 5} -450 ${x + w * 0.7} -390 ${x + w * 0.65} -299Z`,
      c.whiteShade
    )
  }
  pen.box(-40, -509, 80, 8, c.brass, 3)
}

export const LAMP_SHADE = DOME + SCALLOPS
/** The rest of it, with room around what's thin, for a hand to find. */
export const LAMP_FOOT = 'M-22 -290H22V-40H112V6H-112V-40H-22Z'

/** Wokyis M5 Retro Dock: a little classic Mac. Its screen is the way down. */
export function mac(pen: Pen, c: ShelfColors) {
  // The foot is set back; the side is turned away from the window.
  pen.fill('M-108 -26L136 -26L136 -10L112 0L-108 0Z', c.creamDeep)
  for (let i = 0; i < 9; i++) pen.box(-90 + i * 21, -15, 13, 5, c.ink, 2)
  pen.fill(
    'M108 -292Q124 -292 132 -286L146 -275Q150 -272 150 -266L150 -46Q150 -40 146 -36L132 -26Q126 -22 108 -22Z',
    c.creamDeep
  )
  const face =
    'M-109 -292L109 -292Q122 -292 122 -279L122 -35Q122 -22 109 -22L-109 -22Q-122 -22 -122 -35L-122 -279Q-122 -292 -109 -292Z'
  pen.fill(face, c.cream)
  pen.clip(face, () => {
    pen.box(-122, -292, 244, 11, c.creamLit)
    pen.box(-122, -292, 9, 270, c.creamLit)
    pen.box(108, -292, 14, 270, c.creamShade)
  })
  // The screen sits back in its surround.
  pen.box(-104, -270, 202, 160, c.creamShade, 12)
  pen.box(-98, -262, 190, 146, c.ink, 9)
  // Badge, then the row of ports.
  const stripes = [
    '#61bb46',
    '#fdb827',
    '#f5821f',
    '#e03a3e',
    '#963d97',
    '#009ddc'
  ]
  for (const [i, color] of stripes.entries())
    pen.box(-100, -92 + i * 3.6, 21, 3.7, color)
  pen.box(-62, -90, 158, 18, c.creamShade, 3)
  pen.box(-55, -86, 26, 10, c.ink, 1)
  pen.box(-21, -86, 26, 10, c.ink, 1)
  pen.box(14, -83, 40, 4, c.ink, 2)
  pen.box(62, -86, 26, 10, c.ink, 5)
  pen.box(-100, -50, 196, 3, c.creamShade)
}

export const MAC = 'M-122 -292H150V0H-122Z'
/** The centre of the Mac's screen, and its size. */
export const MAC_SCREEN = { x: -3, y: -189, w: 176, h: 132, r: 7 }

/** Nothing Headphone (1): square silver cups with a window into one. */
export function headphones(pen: Pen, c: ShelfColors) {
  const band = 'M-62 -96C-66 -176 -34 -214 4 -214C44 -214 74 -176 70 -98'
  pen.line(band, c.silver, 27, 'butt')
  pen.line('M46 -196C62 -178 72 -146 70 -98', c.silverShade, 27, 'butt')
  pen.line(
    'M-46 -100C-49 -166 -24 -197 4 -197C34 -197 57 -166 54 -100',
    c.ink,
    9,
    'butt'
  )
  // Far cup, open side towards us.
  pen.put({ x: -50, y: -56, rot: -0.16 }, () => {
    pen.box(-42, -54, 84, 108, c.silverShade, 28)
    pen.box(-26, -48, 74, 98, c.ink, 30)
    pen.box(-6, -32, 40, 66, c.inkSoft, 19)
  })
  pen.put({ x: 42, y: -57, rot: 0.1 }, () => {
    pen.box(-54, -56, 110, 112, c.silverShade, 32)
    pen.box(-56, -58, 104, 112, c.silver, 32)
    pen.circle(-4, -2, 43, c.silverShade)
    pen.circle(-5, -4, 41, c.white)
    pen.circle(5, -19, 10, c.silverShade)
    pen.circle(5, 9, 10, c.silverShade)
    pen.box(-33, -19, 13, 13, c.red)
    pen.line('M-24 16Q-12 28 6 29', c.silverShade, 3)
    pen.circle(27, -6, 2.4, c.ink)
    pen.circle(24, 4, 2.4, c.ink)
    pen.circle(-15, -28, 2.4, c.ink)
  })
  pen.box(60, -124, 17, 22, c.ink, 4)
  pen.box(-74, -122, 17, 20, c.ink, 4)
}

export const HEADPHONES =
  'M-88 0L-88 -100C-86 -190 -50 -228 4 -228C62 -228 92 -186 88 -100L104 0Z'

/** A seventeen-key kalimba in koa, longest tine in the middle. */
export function kalimba(pen: Pen, c: ShelfColors) {
  const box =
    'M-84 -210Q-96 -210 -96 -198C-96 -160 -88 -140 -88 -110C-88 -74 -98 -50 -98 -12Q-98 0 -86 0L86 0Q98 0 98 -12C98 -50 88 -74 88 -110C88 -140 96 -160 96 -198Q96 -210 84 -210Z'
  pen.fill(box, c.wood)
  pen.fill(
    'M84 -210Q96 -210 96 -198C96 -160 88 -140 88 -110C88 -74 98 -50 98 -12Q98 0 86 0L66 0C78 -30 72 -80 72 -110C72 -150 78 -180 70 -210Z',
    c.woodShade
  )
  // Koa's stripes.
  pen.line('M-80 -40C-40 -30 -20 -46 20 -34S62 -30 68 -28', c.woodLit, 5)
  pen.line('M-84 -18C-50 -10 -30 -22 0 -14S50 -12 62 -12', c.woodLit, 4)
  pen.line('M-78 -70C-66 -66 -60 -70 -48 -66', c.woodLit, 4)
  // A sun around the sound hole.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    pen.oval(Math.cos(a) * 33, -56 + Math.sin(a) * 33, 6, 3, c.woodShade, a)
  }
  pen.circle(0, -56, 25, c.ink)
  pen.box(-80, -140, 154, 7, c.woodShade, 2)
  for (let i = 0; i < 17; i++) {
    const off = Math.abs(i - 8)
    const x = -73 + i * 8.9
    const y = -72 - off * 6.2
    pen.box(x - 2.6, -200 + off * 0.8, 5.2, y + 200 - off * 0.8, c.white, 2.6)
    pen.box(x + 0.6, -160, 2, y + 160 - 6, c.silverShade)
  }
  pen.box(-84, -170, 162, 11, c.silver, 5)
  pen.box(-84, -163, 162, 4, c.silverShade, 2)
}

export const KALIMBA = 'M-94 -210H96V0H-98Z'

/** Owala FreeSip in camo, with its lid's loop. */
export function bottle(pen: Pen, c: ShelfColors) {
  const body = 'M-48 -196L48 -196L48 -16Q48 0 32 0L-32 0Q-48 0 -48 -16Z'
  pen.fill(body, c.leaf)
  pen.clip(body, () => {
    pen.fill(
      'M-48 -186C-20 -196 0 -176 -8 -158C-14 -144 -36 -150 -48 -140Z',
      c.leafShade
    )
    pen.fill(
      'M10 -178C30 -190 48 -180 48 -160C48 -140 30 -136 18 -148C6 -158 0 -170 10 -178Z',
      c.leafLit
    )
    pen.fill(
      'M-34 -126C-10 -138 14 -126 34 -118C52 -110 48 -88 28 -92C6 -96 -10 -84 -26 -92C-44 -100 -50 -118 -34 -126Z',
      c.leafLit
    )
    pen.fill(
      'M20 -78C40 -86 60 -70 50 -50C40 -32 10 -40 -4 -50C-16 -60 4 -72 20 -78Z',
      c.leafShade
    )
    pen.fill(
      'M-50 -72C-34 -76 -24 -60 -30 -46C-34 -36 -44 -36 -50 -40Z',
      c.leafLit
    )
    pen.fill(
      'M-40 -22C-20 -34 0 -20 14 -14C24 -8 10 4 -10 4L-50 4C-52 -8 -50 -16 -40 -22Z',
      c.leafShade
    )
    pen.box(30, -200, 20, 204, c.leafShade)
  })
  pen.box(-50, -206, 100, 14, c.ink, 4)
  pen.fill(
    'M-48 -204C-48 -236 -34 -250 -12 -252L20 -252C40 -248 48 -230 48 -204Z',
    c.inkSoft
  )
  pen.fill(
    'M20 -252C40 -248 48 -230 48 -204L28 -204C30 -226 28 -242 20 -252Z',
    c.ink
  )
  pen.line(
    'M-30 -248C-34 -276 -10 -282 8 -276C22 -272 26 -262 24 -250',
    c.ink,
    10
  )
  pen.box(-14, -234, 26, 24, c.red, 5)
}

export const BOTTLE =
  'M-50 0V-204C-50 -244 -36 -280 0 -282C36 -280 50 -240 50 -204V0Z'

/** Orient Bambino: a domed cream dial in gold, on brown leather. */
export function watch(pen: Pen, c: ShelfColors, now?: Date) {
  pen.fill(
    'M-24 -150L-20 -186Q-19 -192 -12 -192L12 -192Q19 -192 20 -186L24 -150Z',
    c.woodShade
  )
  pen.fill('M-24 -52L-21 -8Q-20 0 -12 0L12 0Q20 0 21 -8L24 -52Z', c.woodShade)
  pen.fill('M-24 -150L-20 -186Q-19 -192 -12 -192L-4 -192L-4 -150Z', c.wood)
  pen.fill('M-24 -52L-21 -8Q-20 0 -12 0L-4 0L-4 -52Z', c.wood)
  pen.fill(
    'M-30 -158L-18 -158L-18 -44L-30 -44ZM18 -158L30 -158L30 -44L18 -44Z',
    c.brassShade
  )
  pen.box(46, -107, 12, 12, c.brass, 3)
  pen.circle(0, -101, 51, c.brassShade)
  pen.circle(-1.5, -102, 49, c.brass)
  pen.circle(0, -101, 42, c.creamShade)
  pen.circle(1, -100, 40.5, c.creamLit)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const [x, y] = [Math.cos(a), Math.sin(a)]
    const [r, width] = i % 3 ? [34, 2.4] : [31, 3.6]
    pen.line(
      (p) => {
        p.moveTo(x * r, -101 + y * r)
        p.lineTo(x * 37.5, -101 + y * 37.5)
      },
      c.brassShade,
      width,
      'butt'
    )
  }
  // It tells the time. In a picture, watches always say ten past ten.
  const [h, m, sec] = now
    ? [now.getHours(), now.getMinutes(), now.getSeconds()]
    : [10, 9, 34]
  const hand = (turn: number, long: number, color: string, width: number) => {
    const a = (turn - 0.25) * Math.PI * 2
    pen.line(
      (p) => {
        p.moveTo(-Math.cos(a) * 6, -101 - Math.sin(a) * 6)
        p.lineTo(Math.cos(a) * long, -101 + Math.sin(a) * long)
      },
      color,
      width
    )
  }
  hand((h + m / 60) / 12, 21, c.ink, 4.6)
  hand((m + sec / 60) / 60, 31, c.ink, 3.2)
  hand(sec / 60, 33, c.red, 1.6)
  pen.circle(0, -101, 4, c.ink)
}

/** Ugmonk Analog: today's card, stood up in its walnut tray. */
export function cards(pen: Pen, c: ShelfColors) {
  pen.box(-56, -176, 118, 160, c.whiteShade, 5)
  pen.box(-62, -172, 118, 160, c.white, 5)
  pen.box(-48, -156, 52, 9, c.ink, 2)
  for (let i = 0; i < 6; i++) {
    const y = -132 + i * 17
    pen.circle(-44, y, 4.6, i < 3 ? c.ink : c.whiteShade)
    pen.box(-32, y - 2, [70, 54, 74, 62, 46, 58][i]!, 4, c.silverShade, 2)
  }
  pen.box(-84, -34, 168, 34, c.woodShade, 5)
  pen.box(-84, -34, 168, 13, c.woodLit, 5)
  pen.box(-84, -25, 150, 25, c.wood, 5)
}
export const CARDS = 'M-62 -172H62V-34H84V0H-84V-34H-62Z'

/** Teenage Engineering EP-133 K.O. II, leaning on the wall. */
export function sampler(pen: Pen, c: ShelfColors) {
  const w = 176
  const h = 238
  pen.box(-w / 2 + 6, -h, w, h, c.silverShade, 7)
  pen.box(-w / 2, -h, w - 4, h, c.silver, 7)
  // Speaker, display, knobs, then the pads.
  pen.box(-78, -228, 74, 50, c.white, 4)
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 8; x++) {
      pen.circle(-73 + x * 9.1, -220.5 + y * 8.6, 2.2, c.ink)
    }
  }
  pen.box(3, -228, 76, 50, c.ink, 4)
  for (const x of [0, 14, 28]) {
    pen.box(11 + x, -218, 4, 26, c.white)
  }
  pen.box(54, -218, 18, 6, c.red)
  pen.box(54, -208, 11, 6, c.brass)
  pen.box(11, -187, 40, 3, c.red)
  const knobs = [c.white, c.red, c.ink]
  for (const [i, color] of knobs.entries()) {
    pen.circle(-60 + i * 34, -154, 13, c.silverShade)
    pen.circle(-61 + i * 34, -156, 12, color)
    pen.line(
      `M${-61 + i * 34} -156L${-55 + i * 34} -165`,
      i ? c.white : c.ink,
      2.4
    )
  }
  pen.box(44, -168, 35, 24, c.white, 3)
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const pad = x === 3 ? (y === 0 ? c.red : c.white) : c.ink
      pen.box(-78 + x * 40, -132 + y * 31.5, 36, 27, c.silverShade, 3)
      pen.box(-78 + x * 40, -133.5 + y * 31.5, 35, 26, pad, 3)
    }
  }
}

export const SAMPLER = 'M-88 -238H94V0H-88Z'
