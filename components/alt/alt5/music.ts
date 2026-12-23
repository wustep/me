import type { ExperimentId } from '../content'
import { range, seeded } from './geometry'
import { PLACES, POSTS, STRUM, SWEEP } from './layout'
import { CODE, DRAWBARS } from './marks/autumn'
import { FLIGHT, SPINES } from './marks/early'

/**
 * The piece. B minor and then D major, 88 beats, about 54 seconds.
 *
 * The jobs are the bass: B at Ohio State, G at Facebook, a long A at Notion
 * that wants to go somewhere, and D when the role changed, where one held
 * note becomes five moving ones. The posts are the tune, which is built from
 * one cell, two short notes and a long one, and climbs from the bottom of
 * the page to the top. The experiments are everything else, each played the
 * way it is drawn.
 */

export type Note = {
  /** The beat it is struck on. In a figure, counted from its mark's strike. */
  at: number
  midi: number
  /** How many beats the key or the pedal holds it. */
  held: number
  /** 0 to 1. */
  velocity: number
  /** The shape in the mark that answers it (`data-n`). */
  n?: number
}

// ---- Tempo -----------------------------------------------------------------

/**
 * Beats a minute, by beat, straight lines between. It starts slowly, moves on
 * once 2026 begins, and broadens into the last chord.
 */
const TEMPO: readonly (readonly [beat: number, bpm: number])[] = [
  [0, 130],
  [2, 86],
  [9, 90],
  [29, 97],
  [38, 101],
  [40.5, 90],
  [41, 104],
  [61, 109],
  [78, 110],
  [80.5, 86],
  [81, 78],
  [90, 78]
]

const STEP = 1 / 16

/** Seconds from the start at each sixteenth of a beat. */
const CLOCK = (() => {
  const seconds = [0]
  let segment = 0
  for (let beat = 0; beat < TEMPO.at(-1)![0]; beat += STEP) {
    while (beat >= TEMPO[segment + 1]![0]) segment++
    const [from, slow] = TEMPO[segment]!
    const [to, fast] = TEMPO[segment + 1]!
    const bpm = slow + ((fast - slow) * (beat + STEP / 2 - from)) / (to - from)
    seconds.push(seconds.at(-1)! + (STEP * 60) / bpm)
  }
  return seconds
})()

/** Seconds from the start of the piece to a beat. */
export function secondsAt(beat: number) {
  const index = Math.max(0, Math.min(CLOCK.length - 1.000_001, beat / STEP))
  const low = Math.floor(index)
  return CLOCK[low]! + (CLOCK[low + 1]! - CLOCK[low]!) * (index - low)
}

/** The beat that many seconds in. */
export function beatAt(seconds: number) {
  let low = 0
  let high = CLOCK.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (CLOCK[middle]! <= seconds) low = middle
    else high = middle
  }
  const span = CLOCK[high]! - CLOCK[low]!
  const part = Math.max(0, Math.min(1, (seconds - CLOCK[low]!) / span))
  return (low + part) * STEP
}

// ---- Writing notes ---------------------------------------------------------

const LETTERS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11
}

/** 'D3 F#3 A3' as MIDI numbers. */
function pitches(names: string) {
  return names.split(' ').map((name) => {
    const [, letter, sharp, octave] = /^([A-G])(#?)(-?\d)$/.exec(name)!
    return LETTERS[letter!]! + (sharp ? 1 : 0) + 12 * (Number(octave) + 1)
  })
}

/** One note after another, `step` beats apart. */
const line = (
  at: number,
  names: string,
  step: number,
  held: number,
  velocity: number,
  n?: number
): Note[] =>
  pitches(names).map((midi, i) => ({
    at: at + i * step,
    midi,
    held,
    velocity,
    n
  }))

/** Notes together, spread a hair from the bottom up as a hand would. */
const chord = (
  at: number,
  names: string,
  held: number,
  velocity: number,
  n?: number,
  spread = 0.015
): Note[] => {
  const notes = line(at, names, spread, held, velocity * 0.88, n)
  // The top voice is the one meant to be heard.
  notes.at(-1)!.velocity = velocity
  return notes
}

// ---- The figures -----------------------------------------------------------

/**
 * The spiral: circles that close to a murmur as the playhead nears the
 * middle, then open again. [notes a beat, loudness, the notes]
 */
const SWIRL: readonly (readonly [number, number, string])[] = [
  [1, 0.2, 'B4 D5'],
  [2, 0.21, 'B4 F#4 D4 B3'],
  [3, 0.24, 'D4 F#4 A4 B4 A4 F#4'],
  [4, 0.28, 'E4 F#4 A4 F#4 E4 D4 E4 F#4'],
  [3, 0.23, 'A4 D5 A4 F#4 D4 B3'],
  [2, 0.18, 'F#3 B3 E4 D4'],
  [1, 0.14, 'B3 F#3']
]

function swirl(): Note[] {
  let at = 3 - PLACES['starry-sequencer'].at
  return SWIRL.flatMap(([rate, velocity, names]) => {
    const notes = line(at, names, 1 / rate, 2.4, velocity, 0)
    at += notes.length / rate
    return notes
  })
}

/** The band: low note, high notes, one step to a marcher. */
function march(): Note[] {
  const steps = [
    ['B2', 'D3 F#3'],
    ['F#2', 'D3 F#3'],
    ['B2', 'D3 F#3'],
    ['F#2', 'D3 F#3'],
    ['B2', 'D3 F#3'],
    ['A2', 'D3 F#3'],
    ['F#2', 'D3 F#3'],
    ['D3', 'G3 B3'],
    ['D3', 'G3 B3']
  ] as const
  return steps.flatMap(([low, high], i) => {
    // It comes by: nearer, and then further off.
    const near = 0.17 + 0.17 * Math.sin((Math.PI * (i + 0.7)) / 9)
    const at = 0.5 + i
    return [
      ...line(at, low, 0, 0.3, near * 1.15, i),
      ...chord(at + 0.5, high, 0.2, near * 0.85, i)
    ]
  })
}

/** Blocks falling faster and faster onto the first chord of the new job. */
function tumble(): Note[] {
  const blocks = [
    'A5 B5',
    'E5 F#5',
    'D5 E5',
    'A4 B4',
    'E4 F#4',
    'D4 E4',
    'A3 B3',
    'E3 F#3'
  ] as const
  const land = 0.75
  const falls = blocks.flatMap((block, i) =>
    chord(
      land * (1 - (1 - i / blocks.length) ** 1.45),
      block,
      0.3,
      0.3 + 0.028 * i,
      i,
      0
    )
  )
  return [...falls, ...chord(land, 'D3 A3 D4 F#4 D5', 3, 0.56, 8, 0.02)]
}

/** Tiles going over, each a little sooner after the last. */
function topple(): Note[] {
  const tiles = pitches('F#6 E6 D6 B5 A5 F#5 E5 D5 B4 A4 F#4')
  let at = 0
  return tiles.map((midi, i) => {
    const note = { at, midi, held: 0.5, velocity: 0.52 - 0.021 * i, n: i }
    at += 0.3 * 0.915 ** i
    return note
  })
}

/** A balloon bursting: one low knock, then drops, thick and then thin. */
function burst(): Note[] {
  const random = seeded(8)
  const drops = pitches(
    'A6 D6 D7 F#6 B5 B6 E6 D7 D6 A6 F#6 B6 E6 A6 D7 B6 F#6 A6'
  )
  let at = 0.1
  return [
    ...chord(0, 'A4 B4 D5 E5', 0.12, 0.54, 0, 0),
    ...drops.map((midi, i) => {
      const note = { at, midi, held: 0.6, velocity: 0.44 - 0.016 * i, n: i + 1 }
      at += (0.07 + 0.016 * i) * (0.7 + 0.6 * random())
      return note
    })
  ]
}

/** Counting to fifteen in binary: each row of the lattice is one pitch. */
function count(): Note[] {
  const rows = pitches('A4 B4 D5 E5')
  return CODE.flatMap((column, i) =>
    rows
      .filter((_, row) => (column >> row) & 1)
      .map((midi) => ({
        at: i / 4,
        midi,
        held: i === CODE.length - 1 ? 1.5 : 0.4,
        velocity: 0.19 + 0.006 * i,
        n: i
      }))
  )
}

/** A ball dropped on one note, keeping the same share of each bounce. */
export const BOUNCES = (() => {
  let at = 0
  let hop = 1.2
  return range(9).map((n) => {
    const bounce = { at, n }
    at += hop
    hop *= 0.76
    return bounce
  })
})()

/** Nine drawbars pulled in turn: the partials of one D, loud as they are long. */
function drawbars(): Note[] {
  return pitches('D3 A4 D4 D5 A5 D6 F#6 A6 D7').map((midi, i) => ({
    at: i * 0.075,
    midi,
    held: 2.6 - i * 0.075,
    velocity: 0.24 + (0.3 * DRAWBARS[i]![0]) / 84,
    n: i
  }))
}

/** A hand drawn across the strings, then everything at once. */
function strings(): Note[] {
  const all = pitches(
    'A2 B2 D3 E3 F#3 A3 B3 D4 E4 F#4 A4 B4 D5 E5 F#5 A5 B5 D6 E6'
  )
  return [
    ...all.map((midi, i) => ({
      at: STRUM[i]!,
      midi,
      held: SWEEP - STRUM[i]! + 0.3,
      velocity: 0.3 + 0.017 * i,
      n: i
    })),
    // Rolled, as ten fingers have to.
    ...line(SWEEP, 'D2 A2 D3 A3', 0.03, 9, 0.62, 19),
    ...line(SWEEP + 0.1, 'D4 F#4 A4 D5', 0.03, 9, 0.5, 19),
    ...line(SWEEP + 0.2, 'F#5 A5 D6 F#6', 0.035, 9, 0.64, 19),
    // The first note of the piece, once more.
    ...line(6, 'F#4', 0, 5, 0.3, 9)
  ]
}

/** What each mark plays, counted from its own strike. */
export const FIGURES: Record<ExperimentId, readonly Note[]> = {
  'starry-sequencer': swirl(),
  tbdbitl: march(),
  'midi-visualizer': FLIGHT.map(([at, up, held], n) => ({
    at,
    midi: 55 + up,
    held: held + 0.6,
    velocity: 0.34 + 0.02 * n,
    n
  })),
  'shadcn-physics': tumble(),

  // Two cards, two chords, and the one note in both.
  'spot-it': [
    ...chord(0, 'G4 B4 D5', 1, 0.42, 0),
    ...chord(0.5, 'D5 F#5 A5', 1, 0.42, 1),
    ...line(1, 'D5', 0, 1.2, 0.5, 2)
  ],

  // Read off the spines, from the A below middle C.
  bookshelf: SPINES.map(([at, up], n) => ({
    at,
    midi: 57 + up,
    held: 0.4,
    velocity: 0.31,
    n
  })),

  'dom-ino': topple(),

  // The accent, what comes back, and the cursor waiting for more.
  prompting: [
    ...chord(0, 'B2 F#3 B3', 0.2, 0.6, 0, 0),
    ...line(0.5, 'D4 F#4 A4 B4', 0.125, 0.5, 0.33, 1),
    ...line(1, 'B4 A4 F#4', 0.125, 0.5, 0.3, 2),
    ...line(1.5, 'D4 E4 A4 B4', 0.125, 0.5, 0.33, 3),
    ...line(2, 'E5 E5 E5', 0.5, 0.2, 0.24, 4)
  ],

  // One note kept, and the colour behind it changed six times.
  'lenses-illustrations': [
    'G4 B4',
    'F#4 B4',
    'E4 B4',
    'D4 B4',
    'C#4 B4',
    'B3 B4'
  ].flatMap((pair, n) => chord(n / 2, pair, 0.3, 0.35 - 0.012 * n, n, 0)),

  // Rings closing on a centre. D major is its own mirror image around E, so
  // every pair is an exact reflection.
  lenses: [
    ...chord(0, 'E3 E5', 1.4, 0.4, 0, 0),
    ...chord(1, 'F#3 D5', 1.4, 0.37, 1, 0),
    ...chord(2, 'A3 B4', 1.4, 0.34, 2, 0),
    ...chord(3, 'B3 A4', 1.4, 0.3, 3, 0),
    ...chord(4, 'C#4 G4', 1, 0.26, 4, 0),
    ...chord(4.5, 'D4 F#4', 1, 0.22, 5, 0),
    ...line(5, 'E4', 0, 1, 0.2, 6)
  ],

  // The same three notes, tried three times, each fuller than the last.
  stagebench: [
    ...line(0, 'A3', 0, 0.3, 0.36, 0),
    ...line(0.25, 'D4', 0, 0.3, 0.36, 1),
    ...line(0.5, 'E4', 0, 0.5, 0.4, 2),
    ...chord(1, 'G3 B3', 0.3, 0.4, 3, 0),
    ...chord(1.25, 'B3 E4', 0.3, 0.4, 4, 0),
    ...chord(1.5, 'D4 G4', 0.5, 0.45, 5, 0),
    ...chord(2, 'G3 B3 D4', 0.3, 0.47, 6, 0),
    ...chord(2.25, 'B3 D4 G4', 0.3, 0.48, 7, 0),
    ...chord(2.5, 'D4 E4 A4', 0.6, 0.55, 8, 0)
  ],

  splashpanic: burst(),
  maths: count(),

  // One label picked, then a turn and a close, as an old composer might.
  jev: [
    ...line(0, 'A3', 0, 0.8, 0.36, 1),
    ...line(0.25, 'E5', 0, 0.3, 0.4, 3),
    ...line(0.5, 'D5', 0, 0.3, 0.38, 4),
    ...line(0.75, 'B4', 0, 0.3, 0.38, 5),
    ...line(1, 'C#5', 0, 1.4, 0.44, 6)
  ],

  contraptions: BOUNCES.map(({ at, n }) => ({
    at,
    midi: 69,
    held: 0.35 * 0.86 ** n,
    velocity: 0.52 * 0.86 ** n,
    n
  })),

  // Kick, stab, and a pad caught off the beat.
  'ko-ii': [
    ...chord(0, 'A2 E3', 0.2, 0.56, 16, 0),
    ...chord(0.5, 'G3 C#4 E4', 0.15, 0.38, 7, 0),
    ...line(0.75, 'A2', 0, 0.15, 0.36, 11),
    ...line(1.25, 'A2', 0, 0.15, 0.44, 16),
    ...chord(1.5, 'G3 C#4 E4', 0.2, 0.44, 8, 0),
    ...line(1.75, 'E3', 0, 0.12, 0.32, 12)
  ],

  nordstage4: drawbars(),

  // Five things, one sound each.
  things: [
    ...line(0, 'F#6', 0, 1, 0.36, 0),
    ...line(0.5, 'B5 B5', 0.25, 0.12, 0.28, 1),
    ...chord(1, 'F#4 A4 D5', 1, 0.38, 2),
    ...line(1.5, 'A5', 0, 0.8, 0.34, 3),
    ...chord(1.75, 'E4 B4', 0.8, 0.3, 4)
  ],

  // The band: bass, piano, trumpet and a long bow.
  jamming: [
    ...line(0, 'G2 D3 E3 D3 A2 E3 G3 A3', 0.5, 0.42, 0.46, 3),
    ...chord(0.5, 'B3 D4 F#4', 0.2, 0.42, 1, 0),
    ...chord(1.25, 'B3 D4 F#4', 0.3, 0.44, 1, 0),
    ...chord(2.5, 'B3 D4 G4', 0.2, 0.46, 1, 0),
    ...line(0.75, 'A5 B5 D6', 0.25, 0.4, 0.5, 0),
    ...line(1.75, 'B5 A5 F#5', 0.25, 0.4, 0.5, 0),
    ...line(2.75, 'E5 A5', 0.25, 0.5, 0.52, 0),
    ...line(0, 'D4', 0, 2, 0.4, 2),
    ...line(2, 'E4', 0, 2, 0.42, 2)
  ],

  instruments: strings()
}

// ---- The tune --------------------------------------------------------------

/**
 * How long each post's note is held, and how loud, along the same list as
 * the score. Two short, one long, over and over.
 */
const TUNE: readonly (readonly [held: number, velocity: number])[] = [
  [4.5, 0.46],
  [2.4, 0.43],
  [0.7, 0.44],
  [0.7, 0.46],
  [2.9, 0.52],
  [1.9, 0.46],
  [2.4, 0.42],
  [0.7, 0.44],
  [0.7, 0.46],
  [0.7, 0.5],
  [0.7, 0.51],
  [1.2, 0.5],
  [0.7, 0.51],
  [0.7, 0.52],
  [1.2, 0.55],
  [0.7, 0.51],
  [0.7, 0.55],
  [1.2, 0.53],
  [0.7, 0.55],
  [0.7, 0.53],
  [1.2, 0.58],
  [1.2, 0.58],
  [1.2, 0.61],
  [1.2, 0.58],
  [1, 0.63],
  [1.7, 0.62],
  [0.7, 0.58],
  [2, 0.55],
  [0.7, 0.58],
  [0.7, 0.6],
  [2.4, 0.62],
  [4.5, 0.62]
]

// ---- The held notes --------------------------------------------------------

/** One bar of the moving bass: its first beat and its five voices, low up. */
const BARS: readonly (readonly [beat: number, loud: number, voices: string])[] =
  [
    [41, 0.36, 'D2 A2 D3 F#3 A3'],
    [45, 0.3, 'G2 D3 F#3 A3 B3'],
    [49, 0.31, 'B1 F#2 D3 F#3 A3'],
    [53, 0.3, 'E2 B2 E3 G3 B3'],
    [57, 0.27, 'A2 E3 G3 A3 D4'],
    [61, 0.38, 'F#2 A2 D3 A3 D4'],
    [65, 0.36, 'G2 D3 F#3 A3 B3'],
    [69, 0.41, 'A2 E3 A3 B3 C#4'],
    [73, 0.45, 'B1 F#2 D3 F#3 A3'],
    [77, 0.44, 'G2 D3 G3 B3 D4'],
    [79, 0.46, 'A1 E3 G3 B3 D4']
  ]

/** Which voice plays on each eighth: three, three and two. */
const PATTERN = [0, 2, 4, 1, 3, 4, 2, 3]

function movingBass(): Note[] {
  return BARS.flatMap(([bar, loud, voices], index) => {
    const five = pitches(voices)
    const end = BARS[index + 1]?.[0] ?? 81
    return PATTERN.flatMap((n, i) => {
      const at = bar + i / 2
      // It stands back for the lens to close and the hush before the balloon,
      // for the sampler, which brings its own bass, and for the band, which
      // has a player for it.
      const rests =
        at >= end ||
        (at > 57.5 && at < 61) ||
        (at > 71 && at < 73) ||
        (at > 77 && at < 79) ||
        at > 79
      if (rests) return []
      const accent = i === 0 ? 1.25 : i === 3 || i === 6 ? 1 : 0.8
      return [
        {
          at,
          midi: five[n]!,
          held: Math.max(0.6, end - at + 0.05),
          velocity: loud * accent,
          n
        }
      ]
    })
  })
}

/** What each job holds. The last is the five lines. */
const HELD = {
  'Ohio State': [...line(5, 'B1 F#2', 0.02, 12, 0.38)],
  Facebook: [
    ...line(17, 'G2 D3', 0.02, 12, 0.4),
    ...line(25, 'G2', 0, 4, 0.26)
  ],
  Notion: [
    ...line(29, 'A2 E3', 0.02, 4.1, 0.4),
    ...line(33, 'A2 E3 A3', 0.02, 4.1, 0.4),
    ...line(37, 'A1 A2 E3 G3', 0.02, 4, 0.46)
  ],
  'Tech Lead Manager': movingBass()
}

// ---- All of it -------------------------------------------------------------

export type Part =
  | { kind: 'mark'; id: ExperimentId }
  | { kind: 'post'; id: string }
  | { kind: 'held'; id: keyof typeof HELD }

/** A note in its place in the whole piece. */
export type Played = Note & { part: Part }

/** Every note, in the order they are struck. */
export const SCORE: readonly Played[] = [
  ...POSTS.map(([href, at, midi], i): Played => {
    const [held, velocity] = TUNE[i]!
    return { at, midi, held, velocity, part: { kind: 'post', id: href } }
  }),
  ...(Object.keys(FIGURES) as ExperimentId[]).flatMap((id) =>
    FIGURES[id].map(
      (note): Played => ({
        ...note,
        at: note.at + PLACES[id].at,
        part: { kind: 'mark', id }
      })
    )
  ),
  ...(Object.keys(HELD) as (keyof typeof HELD)[]).flatMap((id) =>
    HELD[id].map((note): Played => ({ ...note, part: { kind: 'held', id } }))
  )
].toSorted((a, b) => a.at - b.at)
