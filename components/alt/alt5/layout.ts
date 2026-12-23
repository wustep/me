import { type ExperimentId, experiments, posts } from '../content'
import { range } from './geometry'

/**
 * Where everything sits, twice over: across the page on a wide screen, and up
 * it on a narrow one. Time is counted in beats, 0 to 88.
 *
 * The order and the years are real. How much room a year gets is rubato:
 * years take the space of what happened in them.
 */

export const BEATS = 88

/**
 * The size the wide sheet is drawn at. Heights, widths and type are in these
 * units; what is left between the margins is cut into 88 places, one to a
 * beat or nearly (see ACROSS), which take up any slack at other sizes.
 */
export const REFERENCE = { width: 1440, height: 900 }

/** Units from the left edge to beat 0, and from the last barline to the right. */
export const MARGIN = 24

/**
 * When the score lies across the page; otherwise it stands up. The
 * stylesheet has the same query.
 */
export const WIDE_QUERY = '(min-width: 1024px) and (min-aspect-ratio: 9/10)'

/** The beat each year begins on. */
export const YEARS: readonly (readonly [year: number, beat: number])[] = [
  [2014, 0],
  [2015, 3],
  [2016, 6],
  [2017, 9.7],
  [2018, 12.25],
  [2019, 14.8],
  [2020, 17.75],
  [2021, 23.25],
  [2022, 26],
  [2023, 30.2],
  [2024, 32.9],
  [2025, 37.5],
  [2026, 46.4]
]

// ---- The strings -----------------------------------------------------------

/** Beats it takes to sweep the strings, from the first to the last chord. */
export const SWEEP = 2

/**
 * When each of the nineteen is swept, in beats from their strike: quicker and
 * quicker. The playhead is the hand that does it, so it crosses each one as it
 * sounds and comes down on the last barline with the last chord.
 */
export const STRUM: readonly number[] = range(19).map(
  (i, _, strings) => SWEEP * (1 - (1 - i / strings.length) ** 1.7)
)

/** The strings' feet, first to last, and the barline they are strung to. */
export const FAN = {
  /** Places across the wide sheet. */
  across: { foot: 76.4, bar: 86.5 },
  /** Heights on the upright one. */
  up: { foot: 250, bar: 66 }
}

// ----------------------------------------------------------------------------

export type Place = {
  /** The beat it is struck on. */
  at: number
  /** Units from the strike to the drawing's left edge. */
  dx?: number
  /** Height of the drawing's middle, or 'floor' to stand over the held notes. */
  y: number | 'floor'
  scale?: number
  /** The name's corner, in units from the drawing's top left. */
  label: readonly [x: number, y: number]
  /** Its box covers its neighbours, so only its painted shapes are pressed. */
  open?: true
  /** The name's right edge is what `label` places. */
  flush?: true
  /** Its lines go on to the margin, however wide the sheet is. */
  runs?: true
  /**
   * Whether its name takes two lines lying down: only where the window is
   * small and type is large beside the drawings, or always.
   */
  wraps?: 'small' | 'always'
  /**
   * On the upright sheet, which is 390 units wide: the drawing's top left,
   * its scale, its name from there, and how far down it the playhead is when
   * it is struck. `drift` is its share of any width left over, 0 to 1.
   */
  up: {
    x: number
    y: number
    scale: number
    label: readonly [x: number, y: number]
    strike: number
    drift: number
  }
}

export const PLACES: Record<ExperimentId, Place> = {
  'starry-sequencer': {
    at: 9.4,
    dx: -142.5,
    y: 470,
    scale: 0.95,
    label: [6, 292],
    up: {
      x: 72,
      y: 5000,
      scale: 1.04,
      label: [0, 318],
      strike: 156,
      drift: 0.5
    }
  },
  tbdbitl: {
    at: 9.5,
    y: 'floor',
    scale: 0.7845,
    label: [140, 58],
    up: {
      x: 112,
      y: 4830,
      scale: 1.36,
      label: [0, 132],
      strike: 124,
      drift: 0.2
    }
  },
  'midi-visualizer': {
    at: 22,
    y: 440,
    scale: 1.08,
    label: [-14, 219],
    wraps: 'always',
    up: {
      x: 112,
      y: 4220,
      scale: 1.2,
      label: [132, 214],
      strike: 228,
      drift: 0.7
    }
  },
  'shadcn-physics': {
    at: 40.25,
    dx: -120,
    y: 'floor',
    scale: 0.98,
    label: [70, 32],
    flush: true,
    up: {
      x: 124,
      y: 3112,
      scale: 1.2,
      label: [-52, 26],
      strike: 160,
      drift: 0.6
    }
  },
  'spot-it': {
    at: 45,
    dx: -42,
    y: 356,
    scale: 0.9,
    label: [0, 129],
    up: { x: 130, y: 2780, scale: 1.2, label: [-58, 2], strike: 150, drift: 1 }
  },
  bookshelf: {
    at: 45.5,
    dx: -28,
    y: 506,
    scale: 0.94,
    label: [0, 127],
    up: {
      x: 112,
      y: 2608,
      scale: 1.12,
      label: [172, 122],
      strike: 140,
      drift: 0.25
    }
  },
  'dom-ino': {
    at: 49,
    dx: -112,
    y: 78,
    scale: 0.8,
    label: [0, 75],
    up: {
      x: 72,
      y: 2302,
      scale: 1.28,
      label: [0, 114],
      strike: 104,
      drift: 0.8
    }
  },
  prompting: {
    at: 51.5,
    dx: -66,
    y: 'floor',
    scale: 0.8,
    label: [0, -22],
    up: {
      x: 72,
      y: 2186,
      scale: 1.06,
      label: [176, 62],
      strike: 78,
      drift: 0.1
    }
  },
  'lenses-illustrations': {
    at: 53,
    y: 520,
    label: [0, 91],
    up: { x: 72, y: 2062, scale: 1.12, label: [160, 0], strike: 90, drift: 0.6 }
  },
  lenses: {
    at: 55,
    dx: 3,
    y: 354,
    scale: 0.92,
    label: [0, 188],
    open: true,
    up: { x: 72, y: 1784, scale: 1.04, label: [0, 226], strike: 214, drift: 0 }
  },
  stagebench: {
    at: 57,
    dx: -6,
    y: 'floor',
    scale: 0.94,
    label: [0, 104],
    up: {
      x: 72,
      y: 1606,
      scale: 1.16,
      label: [0, 124],
      strike: 146,
      drift: 0.8
    }
  },
  splashpanic: {
    at: 61,
    dx: -106,
    y: 62,
    scale: 0.8,
    label: [18, 204],
    open: true,
    up: {
      x: 112,
      y: 1302,
      scale: 1.12,
      label: [-40, 256],
      strike: 180,
      drift: 0.7
    }
  },
  maths: {
    at: 64,
    y: 216,
    scale: 0.9,
    label: [-8, 16],
    flush: true,
    up: { x: 72, y: 1220, scale: 1.2, label: [246, 20], strike: 56, drift: 0 }
  },
  jev: {
    at: 68,
    y: 'floor',
    scale: 0.88,
    label: [143, 6],
    wraps: 'small',
    up: { x: 72, y: 1056, scale: 1.06, label: [174, 0], strike: 84, drift: 0.8 }
  },
  contraptions: {
    at: 69.5,
    y: 511,
    scale: 0.84,
    label: [0, 134],
    up: {
      x: 72,
      y: 886,
      scale: 0.92,
      label: [146, 30],
      strike: 132,
      drift: 0.15
    }
  },
  'ko-ii': {
    at: 71,
    dx: -40,
    y: 72,
    scale: 0.78,
    label: [0, 115],
    up: { x: 250, y: 694, scale: 1, label: [0, 146], strike: 130, drift: 1 }
  },
  nordstage4: {
    at: 73,
    dx: 2,
    y: 362,
    scale: 0.92,
    label: [142, 96],
    wraps: 'small',
    up: { x: 72, y: 656, scale: 1.02, label: [0, 146], strike: 124, drift: 0.1 }
  },
  things: {
    at: 75,
    dx: 13,
    y: 62,
    scale: 0.98,
    label: [0, 96],
    runs: true,
    up: { x: 72, y: 496, scale: 1.14, label: [0, 112], strike: 100, drift: 0 }
  },
  jamming: {
    at: 77,
    dx: -7,
    y: 202,
    label: [221, 142],
    flush: true,
    runs: true,
    up: { x: 72, y: 268, scale: 1.36, label: [0, 190], strike: 168, drift: 0 }
  },
  instruments: {
    at: 79,
    // The top of the barline, which its name is set in.
    y: 320,
    label: [0, 0],
    open: true,
    up: { x: 57, y: 32, scale: 1, label: [14, 8], strike: 218, drift: 0 }
  }
}

/**
 * The posts: the beat each one falls on and its pitch, from the tune. Height
 * on the sheet is height in the music.
 */
export const POSTS: readonly (readonly [
  href: string,
  at: number,
  midi: number
])[] = [
  ['/greenbears', 2, 66],
  ['/chorus', 13, 71],
  ['/wustep-me-ghost', 15, 66],
  ['/books-podcasts', 15.5, 69],
  ['/rapid-prototyping-highlighty', 16, 71],
  ['/highlighty', 19, 69],
  ['/on-play', 21, 66],
  ['/fb-profiles', 28, 50],
  ['/so-long-meta', 28.5, 52],
  ['/welcome', 29, 54],
  ['/wustep-me', 29.5, 57],
  ['/thrash', 30, 55],
  ['/tech-recs', 31, 57],
  ['/vulnerability', 31.5, 59],
  ['/cs-knowledge-graph', 32, 62],
  ['/notion', 33, 61],
  ['/foraging', 33.5, 64],
  ['/debugging', 34, 62],
  ['/advice-students', 35, 66],
  ['/headspace', 35.5, 64],
  ['/experimentation-sins', 36, 67],
  ['/bomberman', 37, 69],
  ['/jan-25', 38, 71],
  ['/shadbook', 39, 69],
  ['/april-25', 40, 73],
  ['/on-music-improvisation', 42, 78],
  ['/philosophy', 43.5, 81],
  ['/oct-25', 44, 78],
  ['/spot-it', 47, 83],
  ['/headspace-ii', 47.5, 86],
  ['/dashboards', 48, 85],
  ['/aug-26', 66, 88]
]

/** Height on the wide sheet of a pitch: a semitone is 11.4 units. */
export const pitchY = (midi: number) => 690 - (midi - 40) * 11.4

/** The same on the upright one, where low is left, as on a keyboard. */
export const pitchX = (midi: number) => 118 + (midi - 50) * 1.7

/**
 * Where the middle of each post's row is on the upright sheet, newest first.
 * Rows are a finger's height apart even on the narrowest phones.
 */
const POST_ROWS: readonly (readonly [y: number, hrefs: readonly string[]])[] = [
  [1182, ['/aug-26']],
  [2472, ['/dashboards', '/headspace-ii', '/spot-it']],
  [2982, ['/oct-25', '/philosophy', '/on-music-improvisation']],
  [3316, ['/april-25', '/shadbook', '/jan-25']],
  [
    3460,
    [
      '/bomberman',
      '/experimentation-sins',
      '/headspace',
      '/advice-students',
      '/debugging',
      '/foraging',
      '/notion'
    ]
  ],
  [3796, ['/cs-knowledge-graph', '/vulnerability', '/tech-recs']],
  [
    3940,
    ['/thrash', '/wustep-me', '/welcome', '/so-long-meta', '/fb-profiles']
  ],
  [4492, ['/on-play', '/highlighty']],
  [
    4588,
    ['/rapid-prototyping-highlighty', '/books-podcasts', '/wustep-me-ghost']
  ],
  [4732, ['/chorus']],
  [5406, ['/greenbears']]
]

const ROW = 48

const POST_Y = new Map(
  POST_ROWS.flatMap(([y, hrefs]) =>
    hrefs.map((href, i) => [href, y + i * ROW] as const)
  )
)

/** The upright height of each year's name, beside the first thing in it. */
export const YEAR_Y: Record<number, number> = {
  2026: 14,
  2025: 2620,
  2024: 3460,
  2023: 3796,
  2022: 3940,
  2021: 4180,
  2020: 4232,
  2019: 4588,
  2018: 4732,
  2017: 4780,
  2016: 4842,
  2015: 5358,
  2014: 5406
}

/** How tall the upright sheet is, in its own units. */
export const UPRIGHT_HEIGHT = 5480

// ---- The list --------------------------------------------------------------

export type Entry =
  | { kind: 'mark'; id: ExperimentId; at: number }
  | { kind: 'post'; id: string; at: number; midi: number; y: number }

const ENTRIES: readonly Entry[] = [
  ...experiments.map(
    ({ id }): Entry => ({ kind: 'mark', id, at: PLACES[id].at })
  ),
  ...POSTS.map(
    ([id, at, midi]): Entry => ({
      kind: 'post',
      id,
      at,
      midi,
      y: POST_Y.get(id)!
    })
  )
].toSorted((a, b) => b.at - a.at)

/** Everything on the sheet by year, newest first, as the site lists things. */
export const SHEET = YEARS.toReversed().map(([year, start], i, years) => {
  const end = years[i - 1]?.[1] ?? Infinity
  return {
    year,
    start,
    entries: ENTRIES.filter(({ at }) => at >= start && at < end)
  }
})

/** Posts by href, for their titles and dates. */
export const postsByHref = new Map(posts.map((post) => [post.href, post]))

// ---- The two journeys ------------------------------------------------------

type Point = readonly [beat: number, place: number]

/** A way across the sheet: where each beat is, and which beat is where. */
function journey(points: readonly Point[]) {
  const read = (value: number, from: 0 | 1, to: 0 | 1) => {
    const forward = points.at(-1)![from] > points[0]![from]
    const next = points.findIndex((point) =>
      forward ? point[from] >= value : point[from] <= value
    )
    if (next <= 0) return (next === 0 ? points[0]! : points.at(-1)!)[to]
    const a = points[next - 1]!
    const b = points[next]!
    return a[to] + ((b[to] - a[to]) * (value - a[from])) / (b[from] - a[from])
  }
  return {
    placeOf: (beat: number) => read(beat, 0, 1),
    beatAt: (place: number) => read(place, 1, 0)
  }
}

const STRINGS_AT = PLACES.instruments.at

/** The run over the strings, each crossed as it sounds. */
const overStrings = ({ foot, bar }: { foot: number; bar: number }): Point[] =>
  STRUM.map((at, i) => [
    STRINGS_AT + at,
    foot + ((bar - foot) * i) / STRUM.length
  ])

/**
 * Across the wide sheet, in 88ths of it. A steady walk to the strings, a run
 * over them, and then as good as still, on the edge of the barline, while the
 * last chord rings.
 */
export const ACROSS = journey([
  [0, 0],
  ...overStrings(FAN.across),
  [STRINGS_AT + SWEEP, FAN.across.bar],
  [BEATS, FAN.across.bar + 0.05]
])

/** Up the upright one, by the height of everything struck. */
export const CLIMB = journey([
  [0, UPRIGHT_HEIGHT - 20],
  ...ENTRIES.toReversed()
    .filter(({ id }) => id !== 'instruments')
    .map((entry): Point => {
      if (entry.kind === 'post') return [entry.at, entry.y]
      const { y, strike } = PLACES[entry.id].up
      return [entry.at, y + strike]
    }),
  ...overStrings(FAN.up),
  [STRINGS_AT + SWEEP, FAN.up.bar],
  [BEATS, FAN.up.bar - 0.5]
])

// ---- The held notes --------------------------------------------------------

type Band = { top: number; height: number; left: number; width: number }

/**
 * The jobs, oldest first, low on the wide sheet and at the left of the
 * upright one: when each is held, and the band or bands it is drawn as.
 * Higher notes are higher up, or further right.
 */
export const JOBS: readonly {
  /** What music.ts calls the notes it holds. */
  id: 'Ohio State' | 'Facebook' | 'Notion' | 'Tech Lead Manager'
  from: number
  to: number
  /** `top` and `height` lying down, `left` and `width` standing up. */
  bands: readonly Band[]
}[] = [
  {
    id: 'Ohio State',
    from: 5,
    to: 17,
    bands: [{ top: 786, height: 66, left: 0, width: 40 }]
  },
  {
    id: 'Facebook',
    from: 17,
    to: 29,
    bands: [{ top: 774, height: 66, left: 9, width: 40 }]
  },
  {
    id: 'Notion',
    from: 29,
    to: 41,
    bands: [{ top: 762, height: 66, left: 18, width: 40 }]
  },
  {
    // The new role: one held note opens into five, low to high.
    id: 'Tech Lead Manager',
    from: 41,
    to: 91,
    bands: [
      { top: 821, height: 32, left: 0, width: 17 },
      { top: 793, height: 19, left: 22, width: 10 },
      { top: 771, height: 13, left: 37, width: 6.5 },
      { top: 754, height: 8, left: 48, width: 4 },
      { top: 740, height: 5, left: 56, width: 2.5 }
    ]
  }
]
