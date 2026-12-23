import type { Pen, Sink } from '../engine/pen'
import { type Curve, type Point, sample } from '../engine/curve'
import { type Scene, world } from '../engine/scene'
import { Keys } from './keys'

const TAU = Math.PI * 2

const day = {
  floor: '#cdbdf0',
  floorShade: '#a895d8',
  lacquer: '#19131f',
  lacquerLit: '#3a3047',
  sheen: '#8b7da0',
  board: '#e07c32',
  boardLit: '#ee9247',
  boardShade: '#a9511f',
  plate: '#fbbf3a',
  plateLit: '#ffe08a',
  plateShade: '#c98019',
  plateDark: '#8a4f14',
  steel: '#fff1cf',
  bridge: '#6b2f1a',
  copper: '#ffab7a',
  copperShade: '#b8401f',
  felt: '#e0413f',
  pin: '#fff6e2',
  ivory: '#fff8ea',
  ivoryShade: '#d8c8b4',
  bar: '#12bd9f',
  barLit: '#8ff5da',
  barShade: '#0a8672'
}

const night: typeof day = {
  floor: '#261c4d',
  floorShade: '#170f33',
  lacquer: '#0a0711',
  lacquerLit: '#251c38',
  sheen: '#5d4f80',
  board: '#6b2f20',
  boardLit: '#803c26',
  boardShade: '#3d1716',
  plate: '#8d5918',
  plateLit: '#d69a3a',
  plateShade: '#603810',
  plateDark: '#4a2810',
  steel: '#f3dcae',
  bridge: '#30130f',
  copper: '#e8815a',
  copperShade: '#6f2417',
  felt: '#a82c34',
  pin: '#f3e2c0',
  ivory: '#f1e2c8',
  ivoryShade: '#8d7a6d',
  bar: '#1fe0ba',
  barLit: '#c2fff0',
  barShade: '#0d8a76'
}

type Colors = typeof day
type Line = { from: Point; to: Point }
type Hole = readonly [x: number, y: number, r: number]

type Piano = {
  /** The bentside, from the player's right hand round to the tail. */
  rim: Curve
  /** Where the treble strings end, on the inside of the iron plate. */
  hitch: Curve
  /** The hole in the plate that the next world shows through, and the rest. */
  portal: Hole
  holes: readonly Hole[]
  keys: { right: number; w: number; y: number; h: number }
  /** Where the strings begin, just past the tuning pins. */
  nut: number
  dampers: number
  treble: { from: number; to: number; step: number; lean: number }
  /** Bass strings fan over the others from one of these spans to the other. */
  bass: {
    n: number
    from: readonly [number, number]
    to: readonly [number, number]
    end: number
  }
  struts: readonly Line[]
  /** The tune: which string, by its x at the nut, and when, in beats. */
  tune: readonly (readonly [x: number, beat: number, length: number])[]
}

/** The whole piano, a little further up. */
function raised(p: Piano, by = 42): Piano {
  const up = (points: Curve): Curve => points.map(([x, y]) => [x, y - by])
  const hole = ([x, y, r]: Hole): Hole => [x, y - by, r]
  return {
    ...p,
    rim: up(p.rim),
    hitch: up(p.hitch),
    portal: hole(p.portal),
    holes: p.holes.map(hole),
    keys: { ...p.keys, y: p.keys.y - by },
    nut: p.nut - by,
    dampers: p.dampers - by,
    bass: { ...p.bass, end: p.bass.end - by },
    struts: p.struts.map(({ from, to }) => ({
      from: [from[0], from[1] - by],
      to: [to[0], to[1] - by]
    }))
  }
}

const WIDE: Piano = {
  rim: [
    [664, 262],
    [664, 120],
    [664, 40],
    [664, -40],
    [664, -180],
    [560, -216],
    [440, -258],
    [302, -306],
    [204, -352],
    [136, -444],
    // On up past the top of a square window, where the name is.
    [100, -492],
    [76, -560],
    [64, -640],
    [52, -720],
    [20, -790],
    [-60, -790],
    [-120, -790],
    [-900, -790],
    [-2600, -790]
  ],
  hitch: [
    [640, 0],
    [566, -64],
    [380, -44],
    [250, -92],
    [106, -146],
    [-2, -230],
    [-60, -360],
    [-71, -384],
    [-106, -396],
    [-170, -396],
    [-400, -396],
    [-900, -396],
    [-2600, -396]
  ],
  portal: [207, -227, 94],
  holes: [
    [392, -157, 52],
    [520, -124, 34],
    [56, -374, 52],
    [-26, -520, 40],
    // And no more to the left, where the name can come to lie.
    [-136, -528, 34]
  ],
  keys: { right: 616, w: 28.5, y: 140, h: 100 },
  nut: 26,
  dampers: -30,
  treble: { from: -420, to: 612, step: 17.2, lean: 0.13 },
  bass: { n: 60, from: [-1480, -446], to: [-1292, -270], end: -412 },
  struts: [
    { from: [-412, 40], to: [-450, -404] },
    { from: [-86, 40], to: [-124, -424] },
    { from: [148, 40], to: [134, -152] },
    { from: [398, 40], to: [394, -78] }
  ],
  tune: [
    [-640, 0, 1.6],
    [-300, 0.5, 0.8],
    [-232, 1, 0.8],
    [-128, 1.5, 0.8],
    [-24, 2, 0.8],
    [44, 2.5, 0.8],
    [112, 3, 1.4],
    [-560, 4, 1.6],
    [-266, 4.5, 0.7],
    [-162, 5, 0.7],
    [-58, 5.5, 0.7],
    [78, 6, 0.7],
    [216, 6.5, 0.7],
    [320, 7, 1.2],
    [-720, 8, 2.2],
    [-196, 8, 1.1],
    [10, 8.5, 1],
    [250, 9, 1],
    [-332, 9.5, 0.6],
    [-94, 10, 1.4],
    [284, 10.5, 0.7],
    [-600, 11, 0.8]
  ]
}

const TALL = raised({
  rim: [
    [330, 480],
    [330, 300],
    [330, 100],
    [330, -30],
    [330, -170],
    [292, -226],
    [258, -300],
    [226, -370],
    [224, -390],
    [212, -440],
    [191, -526],
    [110, -536],
    [-40, -536],
    [-300, -536],
    [-900, -536],
    [-2600, -536]
  ],
  hitch: [
    [308, 128],
    [280, 40],
    [150, 30],
    [74, -60],
    [-2, -150],
    [-10, -240],
    [-34, -330],
    [-57, -408],
    [-140, -424],
    [-260, -426],
    [-400, -428],
    [-900, -428],
    [-2600, -428]
  ],
  portal: [160, -196, 97],
  holes: [
    [250, -44, 34],
    [96, -390, 58],
    [-54, -480, 20],
    [-162, -484, 20],
    [-272, -484, 20]
  ],
  keys: { right: 300, w: 40, y: 320, h: 126 },
  nut: 192,
  dampers: 132,
  treble: { from: -420, to: 292, step: 17.8, lean: 0.11 },
  bass: { n: 46, from: [-1076, -196], to: [-936, -90], end: -440 },
  struts: [
    { from: [-172, 206], to: [-217, -442] },
    { from: [24, 206], to: [-8, -170] },
    { from: [186, 206], to: [178, 16] }
  ],
  tune: [
    [-300, 0, 1.6],
    [-130, 0.5, 0.8],
    [-60, 1, 0.8],
    [10, 1.5, 0.8],
    [64, 2, 0.8],
    [118, 2.5, 0.8],
    [154, 3, 1.4],
    [-260, 4, 1.6],
    [-96, 4.5, 0.7],
    [-24, 5, 0.7],
    [46, 5.5, 0.7],
    [136, 6, 0.7],
    [208, 6.5, 0.7],
    [-330, 8, 2.2],
    [-112, 8, 1.1],
    [28, 8.5, 1],
    [100, 9, 1],
    [-42, 10, 1.4],
    [172, 10.5, 0.7],
    [-240, 11, 0.8]
  ]
})

const LOOP = 12
const BEAT = 0.46

function trace(p: Sink, curve: Curve) {
  for (let i = 1; i + 2 < curve.length; i += 3) {
    p.bezierCurveTo(...curve[i]!, ...curve[i + 1]!, ...curve[i + 2]!)
  }
}

function traceBack(p: Sink, curve: Curve) {
  for (let i = curve.length - 1; i >= 3; i -= 3) {
    p.bezierCurveTo(...curve[i - 1]!, ...curve[i - 2]!, ...curve[i - 3]!)
  }
}

type Strings = { treble: Line[]; bass: Line[] }

/** Run each treble string up from the nut to wherever it meets the plate. */
function string({ hitch, nut, treble, bass }: Piano): Strings {
  const edge = sample(hitch, 24)
  const lines: Line[] = []
  for (let x = treble.from; x <= treble.to; x += treble.step) {
    // They lean more towards the bass.
    const lean =
      treble.lean * (1 - (x - treble.from) / (treble.to - treble.from)) + 0.012
    let to: Point = [x - lean * 1500, nut - 1500]
    for (let i = 1; i < edge.length; i++) {
      const [a, b] = [edge[i - 1]!, edge[i]!]
      const da = a[0] - (x - lean * (nut - a[1]))
      const db = b[0] - (x - lean * (nut - b[1]))
      if (da >= 0 && db < 0) {
        const f = da / (da - db)
        to = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
        break
      }
    }
    lines.push({ from: [x, nut], to })
  }
  const wound: Line[] = []
  for (let i = 0; i < bass.n; i++) {
    const f = i / (bass.n - 1)
    wound.push({
      from: [bass.from[0] + (bass.from[1] - bass.from[0]) * f, nut],
      to: [bass.to[0] + (bass.to[1] - bass.to[0]) * f, bass.end]
    })
  }
  return { treble: lines, bass: wound }
}

const strung = { wide: string(WIDE), tall: string(TALL) }

const at = ({ from, to }: Line, f: number): Point => [
  from[0] + (to[0] - from[0]) * f,
  from[1] + (to[1] - from[1]) * f
]

const lengthOf = ({ from, to }: Line) =>
  Math.hypot(to[0] - from[0], to[1] - from[1])

function lines(p: Sink, all: readonly Line[], dx = 0) {
  for (const { from, to } of all) {
    p.moveTo(from[0] + dx, from[1])
    p.lineTo(to[0] + dx, to[1])
  }
}

/** Which gaps between white keys, counting down from the top C, hold a black. */
const BLACK = new Set([1, 2, 3, 5, 6])
const hasBlack = (i: number) => BLACK.has(i % 7)
/** The black keys' share of a white one. */
const NARROW = 0.6
const SHORT = 0.63

/**
 * The key at a point: twice its number, counting down from the top, and one
 * more for the black one after it.
 */
function keyUnder({ right, w, y, h }: Piano['keys'], px: number, py: number) {
  if (py < y || py > y + h || px > right) return undefined
  const i = Math.floor((right - px) / w)
  if (py < y + h * SHORT) {
    // The nearest gap between two white keys.
    const n = Math.round((right - px) / w) - 1
    const from = Math.abs(right - (n + 1) * w - px)
    if (n >= 0 && hasBlack(n) && from < (w * NARROW) / 2) return n * 2 + 1
  }
  return i * 2
}

/** The middle of a key, by its number. */
const middleOf = ({ right, w }: Piano['keys'], key: number) =>
  right - (key / 2 + 0.5) * w

function keyboard(
  pen: Pen,
  c: Colors,
  { right, w, y, h }: Piano['keys'],
  depths: ReadonlyMap<number, number>
) {
  const n = Math.ceil((right + 1300) / w)
  const left = right - n * w
  pen.box(left, y, n * w, h, c.ivory)
  pen.box(left, y + h - 7, n * w, 7, c.ivoryShade)
  for (const [key, depth] of depths) {
    if (key % 2) continue
    const x = right - (key / 2 + 1) * w
    const foot = y + h - depth * 4
    const isLit = depth > 0.7
    const shade = isLit ? c.barShade : c.ivoryShade
    pen.box(x, y, w, h, c.lacquer)
    pen.box(x, y, w, foot - y, isLit ? c.bar : c.ivory)
    pen.box(x, foot - 7, w, 7, shade)
    // In the shadow of the next one along.
    pen.box(x, y, w * 0.19 * Math.min(1.2, depth), foot - y, shade)
  }
  pen.line(
    (p) => {
      for (let i = 1; i < n; i++) {
        p.moveTo(right - i * w, y)
        p.lineTo(right - i * w, y + h)
      }
    },
    c.ivoryShade,
    w * 0.075,
    'butt'
  )
  const blacks =
    (dx: number, dy: number, grow: number, only?: number) => (p: Sink) => {
      for (let i = only ?? 0; i < (only ?? n - 2) + 1; i++) {
        if (!hasBlack(i)) continue
        if (only === undefined && depths.has(i * 2 + 1)) continue
        const x = right - (i + 1) * w - (w * NARROW) / 2 + dx
        p.moveTo(x, y)
        p.lineTo(x + w * NARROW * grow, y)
        p.lineTo(x + w * NARROW * grow, y + h * SHORT + dy)
        p.lineTo(x, y + h * SHORT + dy)
        p.closePath()
      }
    }
  pen.fill(blacks(w * 0.12, 7, 1), c.ivoryShade)
  pen.fill(blacks(0, 0, 1), c.lacquer)
  pen.fill(blacks(w * 0.1, -9, 0.3), c.lacquerLit)
  for (const [key, depth] of depths) {
    if (key % 2 === 0) continue
    const i = (key - 1) / 2
    const up = 1 - Math.min(1, depth) * 0.8
    const isLit = depth > 0.7
    pen.fill(blacks(w * 0.12 * up, 7 * up, 1, i), c.ivoryShade)
    pen.fill(blacks(0, 0, 1, i), isLit ? c.barShade : c.lacquer)
    pen.fill(blacks(w * 0.1, -9 * up, 0.3, i), isLit ? c.bar : c.lacquerLit)
  }
}

/** A note played by hand. Its bar sets off up the string as it's let go. */
type Note = {
  key: number
  line: Line
  wound: boolean
  from: number
  to: number
}

type Hands = {
  keys: Keys
  notes: Note[]
  /** Strings that have been run over: when, and how loudly. */
  rung: Map<Line, { at: number; loud: number }>
  was?: Point
}

/** How fast a bar goes up a string, a second. */
const RISE = 380
/** How long a string rings by itself, in seconds. */
const RING = 1.1
/** How far to either side a plucked string sets off the others. */
const SPREAD = 62

/** The string nearest to a place along the nut. */
function stringAt(piano: Piano, { treble, bass }: Strings, x: number) {
  const wound = x < piano.treble.from
  const line = (wound ? bass : treble).reduce((a, b) =>
    Math.abs(b.from[0] - x) < Math.abs(a.from[0] - x) ? b : a
  )
  return { line, wound }
}

function listen(s: Scene, piano: Piano, strings: Strings): Hands {
  const { hand, t } = s
  const hands = s.keep<Hands>(() => ({
    keys: new Keys(),
    notes: [],
    rung: new Map()
  }))
  const { keys, notes, rung } = hands
  keys.step(s, 'piano-keys', (x, y) => keyUnder(piano.keys, x, y))
  for (const note of notes) {
    if (note.to > t && !keys.down.has(note.key)) note.to = t
  }
  for (const key of keys.down) {
    if (notes.some((note) => note.key === key && note.to > t)) continue
    const string = stringAt(piano, strings, middleOf(piano.keys, key))
    notes.push({ key, ...string, from: t, to: Infinity })
  }
  hands.notes = notes.filter((note) => t - note.to < 2.4)

  // How far a point is to the right of a string.
  const past = ({ from, to }: Line, [x, y]: Point) =>
    y < to[1] || y > from[1]
      ? undefined
      : x - from[0] - ((to[0] - from[0]) * (from[1] - y)) / (from[1] - to[1])
  const all = [...strings.bass, ...strings.treble]
  const press = s.pressed('strings')
  if (press) {
    // It goes out from there to the ones around it.
    for (const line of all) {
      const far = Math.abs(past(line, [press.x, press.y]) ?? 1e3)
      if (far > SPREAD) continue
      rung.set(line, { at: t + far * 0.004, loud: 1.15 - far / SPREAD })
    }
  }
  const isOver = hand.on > 0.02 && hand.over === 'strings'
  const now: Point | undefined = isOver ? [hand.x, hand.y] : undefined
  if (now && hands.was) {
    for (const line of all) {
      const a = past(line, hands.was)
      const b = past(line, now)
      if (a !== undefined && b !== undefined && a < 0 !== b < 0) {
        rung.set(line, { at: t, loud: 0.8 })
      }
    }
  }
  hands.was = now
  for (const [line, { at }] of rung) if (t - at > RING) rung.delete(line)
  return hands
}

export const instruments = world({
  id: 'instruments',
  ground: { day: '#cdbdf0', night: '#261c4d' },
  ink: {
    top: { day: '#19131f', night: '#ffe7b8' },
    foot: { day: '#19131f', night: '#ffe7b8' }
  },
  portal: (tall) => {
    const [x, y, r] = (tall ? TALL : WIDE).portal
    return { x, y, rx: r, ry: r }
  },
  rows: (tall) => {
    const { keys, hitch, nut } = tall ? TALL : WIDE
    const left = -1300
    const end = sample(hitch, 6).filter(([x]) => x > left)
    const top = end.at(-1)![1]
    const right = end[0]![0]
    return [
      {
        name: 'piano-keys',
        x: left,
        y: keys.y,
        w: keys.right - left,
        h: keys.h
      },
      {
        name: 'strings',
        x: left,
        y: top,
        w: right - left,
        h: nut - top,
        within: [[left, nut], [right, nut], ...end, [left, top]]
      }
    ]
  },
  palette: { day, night },
  draw(s, c) {
    const { pen, t } = s
    const piano = s.tall ? TALL : WIDE
    const strings = strung[s.tall ? 'tall' : 'wide']
    const { treble, bass } = strings
    const { rim, hitch, portal, keys, nut, dampers, struts } = piano
    const holes = [...piano.holes, portal]
    const foot = rim[0]![1]

    const inside = (p: Sink) => {
      p.moveTo(-2600, foot)
      p.lineTo(...rim[0]!)
      trace(p, rim)
      p.lineTo(-2600, -1700)
      p.closePath()
    }

    const bridge = (p: Sink) => {
      p.moveTo(hitch[0]![0] + 40, hitch[0]![1])
      p.lineTo(...hitch[0]!)
      trace(p, hitch)
    }
    const band = (p: Sink) => {
      p.moveTo(hitch[0]![0] + 60, hitch[0]![1] + 60)
      p.lineTo(...hitch[0]!)
      trace(p, hitch)
      p.lineTo(...rim.at(-1)!)
      traceBack(p, rim)
      p.closePath()
      for (const [x, y, r] of holes) {
        p.moveTo(x + r, y)
        p.arc(x, y, r, 0, TAU, true)
      }
    }

    s.at(-0.14, () => {
      pen.box(-2800, -2600, 5600, 5200, c.floor)
      pen.put({ x: 30, y: 26 }, () => pen.fill(inside, c.floorShade))
    })
    pen.fill(inside, c.lacquer)

    // The tune, in beats, and where each of its notes has got to.
    const beat = t / BEAT
    const lead = 7
    const playing = piano.tune.map(([x, from, length]) => {
      const since = (((beat - from) % LOOP) + LOOP) % LOOP
      const wait = since > length + 1.4 ? LOOP - since : -since
      return { ...stringAt(piano, strings, x), wait, length }
    })
    // It hushes for a hand on the keys.
    const { keys: hand, notes, rung } = listen(s, piano, strings)
    const calm = 1 - hand.hush
    const held = [
      ...(calm > 0.5
        ? playing.filter((n) => n.wait <= 0 && n.wait > -n.length)
        : []),
      ...notes.filter((note) => note.to > t)
    ].map((note) => note.line)

    /** A string that's sounding, as the width of its swing. */
    const blur = (line: Line, loud: number, color: string) => {
      const swing = loud * (1 + 0.25 * Math.sin(t * 60))
      if (swing < 0.3) return
      const [mx, my] = at(line, 0.5)
      pen.fill((p) => {
        p.moveTo(...line.from)
        p.quadraticCurveTo(mx - swing * 2, my, ...line.to)
        p.quadraticCurveTo(mx + swing * 2, my, ...line.from)
        p.closePath()
      }, color)
    }
    /** A note on its string, as lengths from where it's played. */
    const bar = (line: Line, from: number, to: number, isRising: boolean) => {
      const long = lengthOf(line)
      const start = Math.max(0, nut - dampers + 24 + from) / long
      const end = Math.min(0.97, (nut - dampers + 24 + to) / long)
      if (end <= start + 0.004) return
      const lit = 14 / long
      const wide = 15 * (isRising ? 1 : calm)
      const part = (a: number, b: number, color: string) =>
        pen.line(
          (p) => {
            p.moveTo(...at(line, Math.max(a, start)))
            p.lineTo(...at(line, Math.min(b, end)))
          },
          color,
          wide
        )
      part(start, end, c.bar)
      if (isRising) part(end - lit, end, c.barLit)
      else part(start, start + lit, c.barLit)
    }

    pen.clip(inside, () => {
      s.at(-0.07, () => {
        pen.fill(inside, c.board)
        pen.line(
          (p) => {
            for (let i = -14; i < 10; i++) {
              p.moveTo(i * 150 - 500, 600)
              p.lineTo(i * 150 + 700, -1700)
            }
          },
          c.boardLit,
          46,
          'butt'
        )
        // The bridge the strings press on, a little inside the plate.
        pen.put({ x: -44, y: 62 }, () => {
          pen.put({ x: 9, y: 12 }, () => pen.line(bridge, c.boardShade, 26))
          pen.line(bridge, c.bridge, 26)
        })
      })
      s.at(-0.03, () => {
        pen.put({ x: 7, y: 9 }, () =>
          pen.line((p) => lines(p, treble, 0), c.boardShade, 4, 'butt')
        )
        pen.line(
          (p) => {
            lines(p, treble, -3)
            lines(p, treble, 3)
          },
          c.steel,
          2.2,
          'butt'
        )
      })
      s.at(-0.015, () => {
        pen.put({ x: 15, y: 18 }, () =>
          pen.line((p) => lines(p, bass), c.boardShade, 8, 'butt')
        )
        pen.line((p) => lines(p, bass), c.copperShade, 9, 'butt')
        pen.line((p) => lines(p, bass, -1.6), c.copper, 4.6, 'butt')
      })

      // A string that's sounding is a blur between the two ends of its swing.
      s.at(-0.01, () => {
        for (const { line, wait, length, wound } of playing) {
          if (wait > 0) continue
          const loud =
            wait > -length ? 1 : Math.max(0, 1 - (-wait - length) / 1.4)
          blur(line, (wound ? 9 : 7) * loud * calm, wound ? c.copper : c.barLit)
        }
        for (const [line, { at, loud }] of rung) {
          const f = (t - at) / RING
          if (f > 0) blur(line, 6 * loud * (1 - f) ** 2, c.barLit)
        }
        for (const { line, to, wound } of notes) {
          const loud = Math.max(0, 1 - Math.max(0, t - to) / 0.6)
          blur(line, (wound ? 9 : 7) * loud, c.barLit)
        }
      })

      // The iron plate: a gold band round the curve, with holes cut in it.
      s.at(-0.02, () =>
        pen.put({ x: -8, y: 15 }, () => pen.fill(band, c.plateDark))
      )
      pen.fill(band, c.plate)
      pen.line(
        (p) => {
          p.moveTo(...hitch[0]!)
          trace(p, hitch)
        },
        c.plateLit,
        7
      )
      for (const [x, y, r] of holes) {
        pen.line((p) => p.arc(x + 3, y + 4, r + 15, 0, TAU), c.plateShade, 5)
        pen.line((p) => p.arc(x, y, r + 14, 0, TAU), c.plateLit, 6)
      }
      // Hitch pins.
      pen.line(
        (p) => {
          for (const [i, { to }] of [...treble, ...bass].entries()) {
            const out = 15 + (i % 2) * 11
            p.moveTo(to[0] + out * 0.55, to[1] - out * 0.85)
            p.lineTo(to[0] + out * 0.55 + 0.01, to[1] - out * 0.85)
          }
        },
        c.plateDark,
        6.5
      )
    })

    // Its struts, over the strings.
    s.at(0.015, () => {
      pen.put({ x: 14, y: 16 }, () =>
        pen.line((p) => lines(p, struts), c.boardShade, 21)
      )
      pen.line((p) => lines(p, struts), c.plateShade, 24)
      pen.line((p) => lines(p, struts, -3), c.plate, 17)
      pen.line((p) => lines(p, struts, -8), c.plateLit, 4)
    })
    pen.fill((p) => {
      p.moveTo(-2600, nut - 8)
      p.lineTo(rim[0]![0], nut - 8)
      p.lineTo(rim[0]![0], keys.y)
      p.lineTo(-2600, keys.y)
      p.closePath()
    }, c.plate)
    pen.box(-2600, nut - 8, 2600 + rim[0]![0], 6, c.plateLit)
    pen.line(
      (p) => {
        let i = 0
        for (const { from } of [...bass, ...treble]) {
          const y = nut + 14 + (i++ % 3) * 15
          p.moveTo(from[0], y)
          p.lineTo(from[0] + 0.01, y)
        }
      },
      c.plateDark,
      11
    )
    pen.line(
      (p) => {
        let i = 0
        for (const { from } of [...bass, ...treble]) {
          const y = nut + 12 + (i++ % 3) * 15
          p.moveTo(from[0] - 2, y)
          p.lineTo(from[0] - 1.99, y)
        }
      },
      c.pin,
      6.5
    )

    // Dampers, one to a note. The top notes ring too briefly to need any.
    s.at(0.02, () => {
      const damped = [
        ...bass,
        ...treble
          .slice(0, -14)
          .filter((l) => l.from[0] > piano.bass.from[1] + 9)
      ]
      const up = new Set(held)
      const block =
        (dx: number, dy: number, w: number, h: number, lifted: boolean) =>
        (p: Sink) => {
          for (const line of damped) {
            if (up.has(line) !== lifted) continue
            const f = (nut - dampers) / (nut - line.to[1])
            const [x, y] = at(line, f)
            const l = x - w / 2 + dx
            const top = y - h / 2 + dy - (lifted ? 13 : 0)
            p.moveTo(l, top)
            p.lineTo(l + w, top)
            p.lineTo(l + w, top + h)
            p.lineTo(l, top + h)
            p.closePath()
          }
        }
      pen.fill(block(5, 9, 12.6, 44, false), c.plateDark)
      pen.fill(block(0, 0, 12.6, 44, false), c.lacquer)
      pen.fill(block(-3.4, -3, 3, 32, false), c.sheen)
      pen.fill(block(0, 0, 12.6, 44, true), c.lacquerLit)
      pen.fill(block(-3.4, -3, 3, 32, true), c.barLit)
    })

    // Notes on their way down to be played, as in MIDI Visualizer. A hand's go
    // up from where they were.
    s.at(0.035, () => {
      // One beat is 62 of the string.
      for (const { line, wait, length } of playing) {
        if (wait > lead || calm < 0.05) continue
        bar(line, Math.max(0, wait * 62), (wait + length) * 62, false)
      }
      for (const { line, from, to } of notes) {
        bar(line, Math.max(0, t - to) * RISE, (t - from) * RISE, true)
      }
    })

    // The fallboard, the keys and the front of the case.
    s.at(0.03, () => {
      const right = rim[0]![0] - 4
      const top = keys.y - (s.tall ? 62 : 48)
      pen.box(-2600, top, 2600 + right, keys.y - top + 2, c.lacquer)
      pen.box(-2600, top + 9, 2600 + right - 14, 5, c.sheen)
      pen.box(-2600, keys.y - 11, 2600 + keys.right, 11, c.felt)
      pen.box(
        keys.right,
        keys.y - 11,
        right - keys.right,
        foot - keys.y + 11,
        c.lacquer
      )
      const depths = new Map(hand.depth)
      if (calm > 0.5) {
        for (const { line, wait, length } of playing) {
          if (wait > 0 || wait <= -length) continue
          const i = Math.floor((keys.right - line.from[0]) / keys.w)
          depths.set(i * 2, Math.max(1, depths.get(i * 2) ?? 0))
        }
      }
      keyboard(pen, c, keys, depths)
      pen.box(
        -2600,
        keys.y + keys.h,
        2600 + right,
        foot - keys.y - keys.h,
        c.lacquer
      )
      pen.box(-2600, keys.y + keys.h + 9, 2600 + right - 14, 5, c.sheen)
      pen.line(
        (p) => {
          p.moveTo(...rim[0]!)
          trace(p, rim)
        },
        c.lacquer,
        40,
        'butt'
      )
      pen.put({ x: 7, y: -3 }, () =>
        pen.line(
          (p) => {
            p.moveTo(rim[0]![0], rim[0]![1] - 12)
            p.lineTo(rim[0]![0], rim[0]![1] - 12)
            trace(p, rim)
          },
          c.sheen,
          5,
          'butt'
        )
      )
    })
    s.next()
  }
})
