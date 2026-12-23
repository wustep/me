import type { Pen } from '../engine/pen'
import { ease } from '../engine/play'
import { outline, type Scene, world } from '../engine/scene'
import {
  type BandColors,
  bruno,
  hoot,
  lily,
  type Mood,
  pianoTop,
  rusty,
  rustyArms,
  rustyPaws,
  stand
} from './players'

const day = {
  wall: '#138489',
  wallLit: '#35a8a3',
  wallShade: '#0d6a74',
  curtain: '#f97f92',
  curtainLit: '#ffa1a8',
  curtainShade: '#cf4d70',
  /** Behind the page's links, so not so dark. */
  valanceShade: '#ec6b84',
  floor: '#f6bd86',
  floorLit: '#ffdcaa',
  floorShade: '#d08a58',
  riser: '#5b2a5e',
  front: '#37183f',
  frontShade: '#26102d',
  lamp: '#ffc83f',
  lampShade: '#dd9420',
  bulb: '#fff7dc',
  note: '#fff1cf',
  line: '#2a1430',
  white: '#fff8ea',
  blush: '#f58a86',
  bear: '#c67c46',
  bearShade: '#99562d',
  bearBelly: '#f4d3a3',
  frog: '#86d060',
  frogShade: '#54a544',
  frogBelly: '#eef5b6',
  fox: '#ff8b3d',
  foxShade: '#dc5a24',
  foxDark: '#5c2620',
  owl: '#9484ea',
  owlShade: '#6a58c4',
  owlBelly: '#ded6ff',
  lacquer: '#2c1a3c',
  lacquerLit: '#4a3160',
  gold: '#ffc83f',
  goldShade: '#d68f1c',
  wood: '#b85f27',
  woodShade: '#873d17',
  drum: '#e8463f',
  drumShade: '#b52b36',
  steel: '#cfd3e2',
  flame: '#ffb32e'
}

const night: typeof day = {
  wall: '#0c3947',
  wallLit: '#1f6a70',
  wallShade: '#072733',
  curtain: '#8f2f55',
  curtainLit: '#b34268',
  curtainShade: '#5f1a3f',
  valanceShade: '#74254a',
  floor: '#8a4f3d',
  floorLit: '#e0a066',
  floorShade: '#56292e',
  riser: '#3a1a46',
  front: '#1d0c28',
  frontShade: '#12071a',
  lamp: '#ffc83f',
  lampShade: '#d08a1d',
  bulb: '#fffbe6',
  note: '#ffe9a8',
  line: '#1d0d24',
  white: '#fbeed8',
  blush: '#e0696f',
  bear: '#b96f3f',
  bearShade: '#7c4229',
  bearBelly: '#ebc594',
  frog: '#74bf57',
  frogShade: '#3b8240',
  frogBelly: '#dfe8a4',
  fox: '#f67f35',
  foxShade: '#b6441f',
  foxDark: '#46191a',
  owl: '#8374d8',
  owlShade: '#5041a0',
  owlBelly: '#cfc6f5',
  lacquer: '#190d26',
  lacquerLit: '#3d2a55',
  gold: '#ffc23a',
  goldShade: '#b9761a',
  wood: '#a4511f',
  woodShade: '#6a2c13',
  drum: '#d63d3a',
  drumShade: '#8f2030',
  steel: '#aeb4c8',
  flame: '#ffb32e'
}

type Colors = typeof day & BandColors

type Spot = { x: number; y: number; s: number }

type Stage = {
  /** Where the wall meets the floor, and the floor its edge. */
  back: number
  edge: number
  fox: Spot
  bear: Spot
  frog: Spot
  owl: Spot
  /** Steps for the back row to stand on. */
  risers: readonly { x: number; w: number; y: number; deep: number }[]
  lamps: readonly { x: number; y: number; foot: number; w: number }[]
  /** The curtain's inner edge at the top, at the tie and at the floor. */
  drape: readonly [top: number, tie: number, foot: number, tieY: number]
  /** The hem along the top: how low, how wide its folds are, and how deep. */
  valance: { y: number; w: number; dip: number }
}

const WIDE: Stage = {
  back: 176,
  edge: 262,
  fox: { x: 0, y: 236, s: 2.42 },
  bear: { x: -452, y: 226, s: 2.16 },
  frog: { x: 556, y: 230, s: 2.06 },
  owl: { x: 282, y: 128, s: 1.62 },
  risers: [{ x: 96, w: 372, y: 126, deep: 14 }],
  lamps: [
    { x: -470, y: -314, foot: 214, w: 330 },
    { x: 0, y: -306, foot: 236, w: 250 },
    { x: 510, y: -314, foot: 214, w: 330 }
  ],
  drape: [628, 744, 694, 36],
  valance: { y: -389, w: 200, dip: 0.8 }
}

const TALL: Stage = {
  back: 276,
  edge: 430,
  fox: { x: 0, y: 404, s: 2.52 },
  bear: { x: -152, y: 0, s: 1.58 },
  frog: { x: 218, y: 8, s: 1.6 },
  owl: { x: 66, y: -296, s: 1.22 },
  risers: [
    { x: -86, w: 304, y: -296, deep: 16 },
    { x: -420, w: 840, y: 16, deep: 58 }
  ],
  lamps: [
    { x: -196, y: -466, foot: 16, w: 230 },
    { x: 66, y: -560, foot: -296, w: 170 },
    { x: 236, y: -450, foot: 16, w: 210 }
  ],
  drape: [262, 338, 322, 6],
  valance: { y: -566, w: 150, dip: 1 }
}

const TAU = Math.PI * 2
const BELL = 47

const PLAYERS = ['owl', 'bear', 'frog', 'fox'] as const
type Player = (typeof PLAYERS)[number]

/** Each figure's outline, from between its feet. */
const FIGURES: Record<Player, string> = {
  owl: outline.oval(0, -138, 64, 64) + outline.box(-98, -98, 206, 98),
  bear: outline.oval(0, -138, 64, 62) + outline.box(-110, -82, 220, 82),
  frog:
    outline.oval(0, -134, 64, 60) +
    outline.box(-48, -90, 124, 90) +
    outline.box(14, -208, 44, 124),
  fox: outline.oval(0, -146, 62, 68) + outline.box(-92, -100, 184, 100)
}

/** How long a player goes on for once it's been touched, in seconds. */
const SOLO = 2.4

type Note = {
  x: number
  y: number
  /** Which way it goes, and how big it gets. */
  dx: number
  dy: number
  s: number
  kind: number
  age: number
}

type Band = {
  /** How much each is playing up. */
  solo: Record<Player, number>
  /** When each last sent a note up. */
  sent: Record<Player, number>
  notes: Note[]
}

/** Whoever is touched takes a solo. */
function solos(s: Scene, stage: Stage, beat: number): Band {
  const { dt, t } = s
  const none = { owl: 0, bear: 0, frog: 0, fox: 0 }
  const band = s.keep<Band>(() => ({
    solo: { ...none },
    sent: { ...none },
    notes: []
  }))
  const send = (player: Player, i: number, age = 0) => {
    const { x, y, s: size } = stage[player]
    // Up from behind a head, or past either side of the fox's, which is where
    // the bell is.
    const side = i % 2 ? 1 : -1
    const a = -Math.PI / 2 + (((i * 5) % 7) / 6 - 0.5) * 1.7
    const [fromX, fromY, dx, dy] =
      player === 'fox'
        ? [side * 58, -88 - (i % 3) * 14, side * 30, -42]
        : [
            Math.cos(a) * 74,
            Math.sin(a) * 74 - 128,
            Math.cos(a) * 62,
            Math.sin(a) * 62 - 16
          ]
    band.notes.push({
      x: x + fromX * size,
      y: y + fromY * size,
      dx: dx * size,
      dy: dy * size,
      s: size * 0.36,
      kind: i % 3,
      age
    })
  }
  for (const player of PLAYERS) {
    const since = t - (s.press(player)?.at ?? -1e3)
    const isOn = s.hot(player) > 0.5 || since < SOLO
    band.solo[player] = ease(band.solo[player], isOn ? 1 : 0, isOn ? 12 : 5, dt)
    if (s.pressed(player))
      for (let i = 0; i < 5; i++) send(player, i, -i * 0.05)
    // Then one on every half of the beat.
    const now = Math.floor(beat * 2)
    if (isOn && dt > 0 && band.sent[player] !== now) send(player, now)
    band.sent[player] = now
  }
  for (const note of band.notes) note.age += dt
  band.notes = band.notes.filter(({ age }) => age < 1.2).slice(-28)
  return band
}

function lamp(pen: Pen, c: Colors, x: number, y: number) {
  pen.line(
    (p) => {
      p.moveTo(x, y - 1200)
      p.lineTo(x, y - 40)
    },
    c.line,
    5
  )
  pen.circle(x, y - 1, 15, c.bulb)
  pen.put({ x, y }, () => {
    pen.fill(
      'M-58 0C-56 -30 -28 -44 -13 -46V-58H13V-46C28 -44 56 -30 58 0Z',
      c.lamp
    )
    pen.fill(
      'M58 0C56 -30 28 -44 13 -46V-58H4V-46C16 -40 30 -24 32 0Z',
      c.lampShade
    )
  })
}

const NOTES = [
  'M0 0C-9 -5 -16 2 -13 8C-9 15 3 12 4 3V-34C10 -30 16 -25 15 -14C22 -26 14 -36 4 -46H0Z',
  'M0 0C-9 -5 -16 2 -13 8C-9 15 3 12 4 3V-46H0Z',
  'M0 0C-9 -5 -16 2 -13 8C-9 15 3 12 4 3V-34L30 -40V-10C21 -14 15 -7 18 -2C22 5 34 2 34 -7V-52L0 -44Z'
]

/** One side's curtain, for x to the left; the other is its mirror. */
function drape(pen: Pen, c: Colors, stage: Stage, top: number, floor: number) {
  const [a, b, d, y] = stage.drape
  const fold = (inset: number, color: string) =>
    pen.fill((p) => {
      p.moveTo(-1500, top)
      p.lineTo(-a - inset * 1.5, top)
      p.bezierCurveTo(
        -a - inset * 1.5,
        y - 190,
        -b - inset * 0.5,
        y - 90,
        -b - inset * 0.42,
        y
      )
      p.bezierCurveTo(
        -b - inset * 0.5,
        y + 60,
        -d - inset,
        floor - 100,
        -d - inset * 1.1,
        floor
      )
      p.lineTo(-1500, floor)
      p.closePath()
    }, color)
  const colors = [
    c.curtainShade,
    c.curtain,
    c.curtainLit,
    c.curtain,
    c.curtainShade,
    c.curtain,
    c.curtainLit,
    c.curtain,
    c.curtainShade,
    c.curtain
  ]
  const insets = [0, 10, 26, 50, 72, 88, 112, 140, 170, 186]
  for (const [i, inset] of insets.entries()) fold(inset, colors[i]!)
  pen.fill((p) => {
    p.moveTo(-b - 206, y - 4)
    p.quadraticCurveTo(-b - 90, y - 22, -b + 8, y - 16)
    p.quadraticCurveTo(-b + 16, y + 2, -b + 6, y + 20)
    p.quadraticCurveTo(-b - 90, y + 14, -b - 206, y + 30)
    p.closePath()
  }, c.lamp)
  // Beyond the gathers it hangs straight.
  const hem = b + 200
  pen.box(-2600, top, 2600 - hem, floor - top, c.curtain)
  pen.box(-hem - 18, top, 18, floor - top, c.curtainShade)
  for (let x = hem + 40; x < 1500; x += 96) {
    pen.box(-x - 26, top, 26, floor - top, c.curtainLit)
    pen.box(-x - 62, top, 20, floor - top, c.curtainShade)
  }
}

export const jamming = world({
  id: 'jamming',
  ground: { day: '#138489', night: '#0c3947' },
  edge: { day: '#f97f92', night: '#8f2f55' },
  ink: {
    top: { day: '#37183f', night: '#ffe6d6' },
    foot: { day: '#fff1dc', night: '#ffe9d2' }
  },
  portal: (tall) => {
    const { fox } = tall ? TALL : WIDE
    const r = (BELL - 5.5) * fox.s
    return { x: fox.x, y: fox.y - 58 * fox.s, rx: r, ry: r }
  },
  toys: (tall) => {
    const stage = tall ? TALL : WIDE
    return PLAYERS.map((name) => ({ name, at: stage[name], d: FIGURES[name] }))
  },
  palette: { day, night },
  draw(s, c) {
    const { pen, t } = s
    const stage = s.tall ? TALL : WIDE
    const beat = t * 1.9
    const swing = Math.sin(beat * Math.PI)
    const dip = (0.5 - 0.5 * Math.cos(beat * Math.PI * 2)) * 0.022

    const { bear, frog, fox } = stage
    const { solo, notes } = solos(s, stage, beat)
    const since = (player: Player) => t - (s.press(player)?.at ?? -1e3)
    /** Twice as fast as everyone else, and with their whole body. */
    const quick = Math.sin(beat * TAU)
    const mix = (player: Player, calm: number, wild: number) =>
      calm + (wild - calm) * solo[player]
    const mood = (player: Player, calm: number): Mood => ({
      nod: mix(player, calm, quick * 0.15),
      lift: solo[player] * (3 + Math.abs(quick) * 6),
      joy: solo[player] > 0.4
    })
    /** Up, then sharply down, twice a beat. */
    const strike = (offset: number) =>
      Math.max(0, Math.sin((beat * 2 + offset) * TAU))

    s.at(-0.1, () => {
      pen.box(-2200, -2000, 4400, 2000 + stage.back + 40, c.wall)
      for (const { x, y, foot, w } of stage.lamps) {
        pen.fill((p) => {
          p.moveTo(x - 40, y)
          p.lineTo(x + 40, y)
          p.lineTo(x + w * 0.62, Math.max(foot, stage.back + 40))
          p.lineTo(x - w * 0.62, Math.max(foot, stage.back + 40))
          p.closePath()
        }, c.wallLit)
      }
    })

    pen.box(-2200, stage.back, 4400, stage.edge - stage.back + 700, c.floor)
    pen.box(-2200, stage.back, 4400, 7, c.floorShade)
    for (const { x, w, y, deep } of stage.risers) {
      s.at(-0.03, () => {
        pen.box(x, y - deep, w, deep + 8, c.floor)
        pen.box(x, y - 2, w, 10, c.floorLit)
        pen.box(x, y + 6, w, stage.back - y + 4, c.riser)
        pen.box(x + w - 26, y + 6, 26, stage.back - y + 4, c.front)
      })
    }

    // Tunes going up into the lights, behind whoever's in front of them.
    for (let i = 0; i < 5; i++) {
      const life = (t * 0.16 + i / 5) % 1
      const side = i % 2 ? 1 : -1
      const from = [bear, frog, fox, bear, frog][i]!
      const x =
        from.x + side * from.s * (52 + i * 6) + Math.sin(life * 9 + i) * 16
      const y = from.y - from.s * (196 + life * 90)
      const size = Math.sin(Math.min(1, life * 1.25) * Math.PI) * from.s * 0.42
      if (size > 0.24) {
        pen.put(
          { x, y, s: size - 0.12, rot: Math.sin(life * 7 + i) * 0.2 },
          () => pen.fill(NOTES[i % 3]!, c.note)
        )
      }
    }

    // And what a solo sends up.
    for (const { x, y, dx, dy, s: size, kind, age } of notes) {
      if (age < 0) continue
      const f = age / 1.2
      const out = 1 - (1 - f) ** 2
      const grown = Math.min(1, f * 7) * Math.min(1, (1 - f) * 2.6) * size
      pen.put(
        {
          x: x + dx * out,
          y: y + dy * out,
          s: grown,
          rot: Math.sin(f * 5 + kind * 2) * 0.28
        },
        () => pen.fill(NOTES[kind]!, c.note)
      )
    }

    s.at(-0.03, () => {
      const l = Math.max(0, 1 - ((beat * 2) % 1) * 1.6)
      const r = Math.max(0, 1 - ((beat + 0.5) % 1) * 1.8)
      const crash = Math.max(
        solo.owl * 0.35,
        Math.exp(-since('owl') * 2.4) * (since('owl') < SOLO ? 1 : 0)
      )
      stand(pen, { ...stage.owl, dip }, () =>
        hoot(
          pen,
          c,
          t,
          mood('owl', swing * 0.05),
          [
            mix('owl', l, 1 - strike(0) * 2),
            mix('owl', r, 1 - strike(0.5) * 2)
          ],
          crash
        )
      )
    })

    const pool = (x: number, y: number, rx: number, ry: number) => {
      pen.oval(x, y, rx, ry, c.floorLit)
    }
    if (!s.tall) {
      pool(bear.x - 6, bear.y - 4, 262 + solo.bear * 14, 30 + solo.bear * 4)
      pool(frog.x, frog.y - 6, 190 + solo.frog * 14, 28 + solo.frog * 4)
    }
    pool(fox.x, fox.y - 6, s.tall ? 270 : 232, s.tall ? 40 : 30)
    const shadow = (at: Spot, w: number) =>
      pen.oval(at.x + w * 0.16, at.y + 1, w, 13, c.floorShade)

    shadow(bear, 236)
    stand(pen, bear, () => {
      const press = (n: number) =>
        Math.max(0, Math.sin(beat * Math.PI * n) > 0.2 ? 1 : 0)
      // Hands high, and all along the keys.
      const run = Math.sin(beat * Math.PI) * 22 * solo.bear
      const slide = Math.sin(Math.min(1, since('bear') / 0.6) * Math.PI) * 26
      bruno(
        pen,
        c,
        t,
        mood('bear', -swing * 0.045),
        [
          mix('bear', press(1), 1 - strike(0) * 6),
          mix('bear', press(2), 1 - strike(0.5) * 6)
        ],
        [run - slide, run + slide]
      )
      pianoTop(pen, c, 1 + Math.sin(t * 13) * 0.09 + Math.sin(t * 7.3) * 0.07)
    })
    shadow(frog, 120)
    const twirl = Math.min(1, since('frog') / 0.66)
    const plucked = Math.min(1, (beat % 1) * 1.7)
    stand(pen, { ...frog, dip }, () =>
      lily(
        pen,
        c,
        t,
        mood('frog', swing * 0.05),
        mix('frog', plucked, Math.min(1.5, ((beat * 2) % 1) * 2)),
        twirl * twirl * (3 - 2 * twirl)
      )
    )

    shadow(fox, 132)
    const puff = Math.max(0, Math.sin(beat * Math.PI * 0.5))
    // The bell swells with a note, but not with someone falling into it.
    const blast = Math.exp(-since('fox') * 3.4) * (since('fox') < SOLO ? 1 : 0)
    const swell =
      1 + (blast * 0.075 + solo.fox * Math.abs(quick) * 0.022) * s.rest
    const bell = BELL * swell
    stand(pen, fox, () => {
      rusty(
        pen,
        c,
        t,
        mix('fox', swing * 0.05, quick * 0.13),
        mix('fox', puff, 1.1 + Math.abs(quick) * 0.7) + blast * 0.5,
        solo.fox > 0.4
      )
      rustyArms(pen, c, bell)
      // The trumpet, bell on.
      pen.box(113, 139, 14, 14, c.steel, 3)
      pen.circle(121.5, 189.5, bell, c.goldShade)
      pen.circle(120, 188, bell, c.gold)
      pen.circle(119, 187, bell - 2.4, c.bulb)
      pen.circle(120, 188, bell - 3.2, c.goldShade)
    })
    s.next(swell)
    // A little in front, so that they let you by.
    s.at(0.035, () => stand(pen, fox, () => rustyPaws(pen, c, bell)))

    s.at(0.06, () => {
      for (const { x, y } of stage.lamps) lamp(pen, c, x, y)
    })

    s.at(0.18, () => {
      drape(pen, c, stage, -2000, stage.edge + 400)
      pen.put({ sx: -1, sy: 1 }, () =>
        drape(pen, c, stage, -2000, stage.edge + 400)
      )
    })
    // The edge of the stage, and the footlights along it.
    s.at(0.2, () => {
      pen.box(-2400, stage.edge - 4, 4800, 12, c.floorLit)
      pen.box(-2400, stage.edge + 8, 4800, 2400, c.front)
      pen.box(-2400, stage.edge + 8, 4800, 14, c.frontShade)
      for (let i = -14; i <= 14; i++) {
        const x = i * 92 + 46
        if (!s.sees(x, stage.edge, 40)) continue
        pen.put({ x, y: stage.edge + 2 }, () => {
          pen.fill('M-23 0A23 23 0 0 1 23 0Z', c.bulb)
          pen.fill('M-23 0A23 23 0 0 1 23 0L16 0A16 16 0 0 0 -16 0Z', c.lamp)
          pen.box(-27, -1, 54, 9, c.lampShade, 3)
        })
      }
    })

    s.at(0.24, () => {
      const { y, w, dip } = stage.valance
      const top = y - 1500
      // Where a fold's edge is, by how far below the middle of the hem.
      const hem = (down: number) => y + down * dip
      for (let i = -8; i <= 8; i++) {
        const x = i * w
        if (!s.sees(x, y - 300, 420)) continue
        pen.fill((p) => {
          p.moveTo(x - w / 2, top)
          p.lineTo(x - w / 2, hem(-28))
          p.quadraticCurveTo(x, hem(44), x + w / 2, hem(-28))
          p.lineTo(x + w / 2, top)
          p.closePath()
        }, c.curtain)
        pen.fill((p) => {
          p.moveTo(x + w * 0.26, top)
          p.lineTo(x + w * 0.26, hem(-3))
          p.quadraticCurveTo(x + w * 0.4, hem(-13), x + w / 2, hem(-28))
          p.lineTo(x + w / 2, top)
          p.closePath()
        }, c.valanceShade)
        pen.fill((p) => {
          p.moveTo(x - w / 2, top)
          p.lineTo(x - w / 2, hem(-28))
          p.quadraticCurveTo(x - w * 0.43, hem(-19), x - w * 0.36, hem(-13))
          p.lineTo(x - w * 0.36, top)
          p.closePath()
        }, c.curtainLit)
      }
      pen.line(
        (p) => {
          p.moveTo(-8.5 * w, hem(-28))
          for (let x = -8 * w; x <= 8 * w; x += w) {
            p.quadraticCurveTo(x, hem(44), x + w / 2, hem(-28))
          }
        },
        c.lamp,
        9
      )
    })
  }
})
