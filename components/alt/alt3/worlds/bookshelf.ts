import type { Pen } from '../engine/pen'
import type { Lettering } from './lettering'
import { type Spot, world } from '../engine/scene'
import { spines } from './bookTitles'

const TAU = Math.PI * 2

const day = {
  wall: '#ff7d69',
  wallLit: '#ff9079',
  back: '#d24a4c',
  backLit: '#e35d57',
  boardTop: '#ffb39d',
  board: '#ff9680',
  boardShade: '#e2604f',
  shade: '#a92f45',
  cream: '#fff0d8',
  creamShade: '#e8cda9',
  navy: '#262a5c',
  navyShade: '#181a40',
  mustard: '#fcb937',
  mustardShade: '#d98f16',
  teal: '#1c8f8d',
  tealShade: '#0f6a6d',
  pink: '#ffc3ba',
  pinkShade: '#ee9a94',
  wine: '#8f1f45',
  wineShade: '#6b1236',
  white: '#fffdf8',
  whiteShade: '#dcd6d6',
  sky: '#8fc7ea',
  skyShade: '#5f9ccb',
  scarlet: '#c8102e',
  scarletShade: '#98081f',
  linen: '#dedccd',
  linenShade: '#bcb9a6',
  ink: '#1b1720'
}

const night: typeof day = {
  wall: '#5a2038',
  wallLit: '#6d2a42',
  back: '#36101f',
  backLit: '#4a182b',
  boardTop: '#a94a57',
  board: '#7d2f45',
  boardShade: '#4e1b30',
  shade: '#1f0713',
  cream: '#e8cfae',
  creamShade: '#a8896f',
  navy: '#2b2f66',
  navyShade: '#171939',
  mustard: '#dd9a2b',
  mustardShade: '#99631a',
  teal: '#1b7577',
  tealShade: '#0d4a51',
  pink: '#d58f92',
  pinkShade: '#9c5c6b',
  wine: '#7b1c40',
  wineShade: '#480d27',
  white: '#eadfd6',
  whiteShade: '#a99ba0',
  sky: '#6796c4',
  skyShade: '#3d6390',
  scarlet: '#ad1230',
  scarletShade: '#6d0a20',
  linen: '#bdb7a8',
  linenShade: '#807a72',
  ink: '#120d15'
}

type Colors = typeof day
type Paint = readonly [
  main: keyof Colors,
  shade: keyof Colors,
  mark: keyof Colors
]

/** Something standing on a shelf, by its left edge. */
type Book = {
  w: number
  h: number
  gap?: number
  draw: (pen: Pen, c: Colors, w: number, h: number, live: Live) => void
  /** Titles that are links, by their boxes from the foot of the book. */
  links?: readonly Spot[]
  portal?: true
}

/** The time, and which link is being pointed at. */
type Live = { t: number; hot: (to: string) => number }

type Marks =
  | 'bands'
  | 'dot'
  | 'plate'
  | 'stripes'
  | 'diamond'
  | 'plain'
  | 'rings'

/** A spine: a flat colour, shaded on its right, with a mark or two. */
function spine(
  w: number,
  h: number,
  [main, shade, mark]: Paint,
  marks: Marks,
  extra: Partial<Book> = {}
): Book {
  return {
    w,
    h,
    ...extra,
    draw(pen, c, w, h) {
      pen.box(0, -h, w, h, c[main], 5)
      pen.box(w * 0.8, -h, w * 0.2, h, c[shade], 4)
      const m = w * 0.4
      if (marks === 'bands') {
        for (const y of [0.1, 0.15, 0.82, 0.87])
          pen.box(0, -h + h * y, w * 0.8, 6, c[mark])
        pen.box(m - 4, -h * 0.72, 8, h * 0.42, c[mark], 3)
      } else if (marks === 'dot') {
        pen.circle(m, -h * 0.84, w * 0.2, c[mark])
        pen.box(m - 4, -h * 0.7, 8, h * 0.48, c[mark], 3)
      } else if (marks === 'plate') {
        pen.box(w * 0.1, -h * 0.86, w * 0.6, h * 0.4, c[mark], 3)
        pen.box(m - 3, -h * 0.8, 6, h * 0.28, c[main], 2)
        pen.box(w * 0.1, -h * 0.14, w * 0.6, 7, c[mark])
      } else if (marks === 'stripes') {
        for (let i = 0; i < 6; i++)
          pen.box(0, -h * 0.9 + i * 17, w * 0.8, 9, c[mark])
        pen.box(m - 4, -h * 0.5, 8, h * 0.32, c[mark], 3)
      } else if (marks === 'diamond') {
        pen.fill(
          `M${m} ${-h * 0.92}l${w * 0.24} ${w * 0.32}l${-w * 0.24} ${w * 0.32}l${-w * 0.24} ${-w * 0.32}Z`,
          c[mark]
        )
        pen.box(m - 4, -h * 0.68, 8, h * 0.46, c[mark], 3)
        pen.box(0, -h * 0.1, w * 0.8, 6, c[mark])
      } else if (marks === 'rings') {
        for (const y of [0.16, 0.5, 0.84]) {
          pen.line((p) => p.arc(m, -h * y, w * 0.19, 0, TAU), c[mark], 6)
        }
      }
    }
  }
}

/** A spine with its title on it, reading downwards. */
function titled(
  w: number,
  h: number,
  [main, shade, mark]: Paint,
  title: Lettering,
  to: Spot['to'],
  over?: (pen: Pen, c: Colors, w: number, h: number) => void
): Book {
  return {
    w,
    h,
    links: [{ to, x: 0, y: -h, w, h }],
    draw(pen, c, w, h, { hot }) {
      // Pointed at, it's drawn up a little out of the row.
      pen.put({ y: -28 * hot(to) }, () => {
        pen.box(0, -h, w, h, c[main], 5)
        pen.box(w * 0.86, -h, w * 0.14, h, c[shade], 4)
        over?.(pen, c, w, h)
        const s = (h * 0.74) / title.width
        // Centred on the capitals, which are 337 of the 500 units.
        const x = w * 0.43 - 168 * s
        pen.put({ x, y: -h * 0.87, s, rot: Math.PI / 2 }, () =>
          pen.fill(title.d, c[mark])
        )
      })
    }
  }
}

type Lying = {
  t: number
  w: number
  x: number
  paint: Paint
  title: Lettering
  to: Spot['to']
}

/** Books lying on their sides, the bottom one first. */
function pile(w: number, books: readonly Lying[]): Book {
  let top = 0
  const links: Spot[] = []
  // Listed from the top one down, to be read in that order.
  for (const { to, x, w, t } of books) {
    top -= t
    links.unshift({ to, x, y: top, w, h: t })
  }
  return {
    w,
    h: -top,
    links,
    draw(pen, c, _w, _h, { hot }) {
      let y = 0
      for (const { t, w, x, paint, title, to } of books) {
        const [main, shade, mark] = paint
        const out = x + 16 * hot(to)
        pen.box(out, y - t, w, t - 1, c[main], 5)
        pen.box(out, y - t * 0.2, w, t * 0.2 - 1, c[shade], 4)
        const s = (w * 0.86) / title.width
        const from = { x: out + w * 0.07, y: y - t * 0.55 + 168 * s, s }
        pen.put(from, () => pen.fill(title.d, c[mark]))
        y -= t
      }
    }
  }
}

/** A pale linen cover with one black ring. The way down is inside it. */
const creative: Book = {
  w: 268,
  h: 374,
  portal: true,
  draw(pen, c, w, h) {
    pen.box(0, -h, w, h, c.linen, 6)
    pen.box(0, -h, 13, h, c.linenShade, 5)
    pen.box(18, -h, 3, h, c.linenShade)
    for (const [i, long] of [34, 50, 26, 42].entries())
      pen.box(w - 24 - long, -h + 22 + i * 13, long, 6, c.ink, 1)
    pen.box(w - 30, -52, 6, 34, c.ink, 1)
    pen.box(w - 42, -44, 6, 26, c.ink, 1)
  }
}

/** The one with the pot whose handle and spout are on the same side. */
const everyday: Book = {
  w: 226,
  h: 326,
  draw(pen, c, w, h) {
    pen.box(0, -h, w, h, c.mustard, 5)
    pen.box(0, -h, w, 26, c.ink, 5)
    pen.box(0, -h + 12, w, 14, c.ink)
    pen.box(0, -h, 11, h, c.mustardShade, 5)
    for (const [i, long] of [60, 96, 78].entries())
      pen.box(w - 18 - long, -h + 46 + i * 21, long, 9, c.ink, 2)
    const pot =
      'M44 -10C36 -40 52 -96 62 -150L118 -150C128 -96 146 -40 138 -10Q136 -2 126 -2H56Q46 -2 44 -10Z'
    pen.line(
      'M124 -104C180 -118 196 -62 168 -40C158 -32 146 -30 136 -32',
      c.scarletShade,
      15
    )
    pen.fill(
      'M116 -132C140 -146 140 -176 152 -196L170 -190C164 -164 164 -132 128 -108Z',
      c.scarletShade
    )
    pen.fill(pot, c.scarlet)
    pen.clip(pot, () =>
      pen.fill('M104 -160C108 -100 122 -40 110 0H150V-160Z', c.scarletShade)
    )
    pen.fill('M58 -150C60 -176 120 -176 122 -150Z', c.scarlet)
    pen.fill('M98 -169C112 -166 121 -160 122 -150H104Z', c.scarletShade)
    pen.circle(90, -178, 9, c.scarlet)
    pen.line('M70 -128C62 -96 56 -66 58 -40', c.pink, 7)
  }
}

/** A coil of wire, walking off the edge. */
const systems: Book = {
  w: 232,
  h: 330,
  draw(pen, c, w, h, { t }) {
    pen.box(0, -h, w, h, c.white, 5)
    pen.box(0, -h, 10, h, c.whiteShade, 5)
    pen.box(56, -h + 26, 128, 11, c.ink, 2)
    pen.box(80, -h + 50, 80, 7, c.whiteShade, 2)
    const hues = [
      '#d5232e',
      '#e2472a',
      '#ee7526',
      '#f6a321',
      '#f3c62b',
      '#c9cb3b',
      '#8fbe4b',
      '#4fae5d',
      '#2b9d7b',
      '#2590a0',
      '#2f79b4'
    ]
    pen.clip(`M10 ${-h}H${w}V0H10Z`, () => {
      for (const [i, hue] of hues.entries()) {
        const f = i / (hues.length - 1)
        const sway = Math.sin(t * 2.2 - f * 1.4)
        const x = 56 + i * 11.4 + Math.sin(f * Math.PI) * sway * 7
        const y = -96 - Math.sin(f * 2.5 + 0.35) * (74 + sway * 5)
        pen.line(
          (p) => p.ellipse(x, y, 58, 26, -1.1 + i * 0.16, 0, TAU),
          hue,
          7.5
        )
      }
    })
  }
}

/** A drum major's plume and a grey band across the spine. */
const marching = (pen: Pen, c: Colors, w: number, h: number) => {
  pen.box(0, -h * 0.095, w * 0.86, h * 0.05, c.linenShade)
  pen.box(0, -h * 0.955, w * 0.86, h * 0.05, c.linenShade)
}
const squared = (pen: Pen, c: Colors, w: number, h: number) => {
  // A notebook, ruled in squares.
  pen.line(
    (p) => {
      for (let y = 14; y < h; y += 15) {
        p.moveTo(0, -y)
        p.lineTo(w * 0.86, -y)
      }
      for (let x = 12; x < w * 0.86; x += 15) {
        p.moveTo(x, -h)
        p.lineTo(x, 0)
      }
    },
    c.sky,
    1.6,
    'butt'
  )
  pen.box(w * 0.12, -h * 0.9, w * 0.62, h * 0.8, c.white, 3)
}
const staves = (pen: Pen, c: Colors, w: number, h: number) => {
  for (const x of [0.08, 0.74]) pen.box(w * x, -h, 2.4, h, c.mustardShade)
}

const prompting = titled(
  74,
  356,
  ['teal', 'tealShade', 'cream'],
  spines.prompting,
  'prompting'
)
const maths = titled(
  84,
  312,
  ['white', 'whiteShade', 'navy'],
  spines.maths,
  'maths',
  squared
)
const jev = titled(
  72,
  338,
  ['cream', 'creamShade', 'wine'],
  spines.jev,
  'jev',
  staves
)
const tbdbitl = titled(
  80,
  366,
  ['scarlet', 'scarletShade', 'white'],
  spines.tbdbitl,
  'tbdbitl',
  marching
)

const writing: readonly Lying[] = [
  {
    t: 58,
    w: 330,
    x: 0,
    paint: ['navy', 'navyShade', 'mustard'],
    title: spines.thrash,
    to: '/thrash'
  },
  {
    t: 54,
    w: 306,
    x: 12,
    paint: ['cream', 'creamShade', 'navy'],
    title: spines.graphs,
    to: '/cs-knowledge-graph'
  },
  {
    t: 56,
    w: 318,
    x: 2,
    paint: ['teal', 'tealShade', 'white'],
    title: spines.advice,
    to: '/advice-students'
  }
]
const musing: readonly Lying[] = [
  {
    t: 56,
    w: 322,
    x: 0,
    paint: ['mustard', 'mustardShade', 'wine'],
    title: spines.philosophy,
    to: '/philosophy'
  },
  {
    t: 58,
    w: 300,
    x: 14,
    paint: ['wine', 'wineShade', 'pink'],
    title: spines.headspace,
    to: '/headspace'
  },
  {
    t: 54,
    w: 312,
    x: 4,
    paint: ['white', 'whiteShade', 'scarlet'],
    title: spines.foraging,
    to: '/foraging'
  }
]

/**
 * What stands on a board, and the underside of the one above. The highest is
 * below the words along the top of the page.
 */
type Shelf = { y: number; x: number; top: number; books: readonly Book[] }

const at = (gap: number, book: Book): Book => ({ ...book, gap })

/** The same book in a smaller edition. */
const cut = (h: number, book: Book): Book => ({
  ...book,
  h,
  links: book.links?.map((link) => ({ ...link, y: -h, h }))
})

/** Thick enough on a phone for a thumb to pick one. */
const thick = (books: readonly Lying[]) =>
  books.map((book) => ({ ...book, t: Math.round(book.t * 1.46) }))

/** Nine more spines, for the ends of a shelf that only a bigger view sees. */
function row(n: number, least = 270): Book[] {
  const paints: readonly Paint[] = [
    ['teal', 'tealShade', 'cream'],
    ['cream', 'creamShade', 'scarlet'],
    ['mustard', 'mustardShade', 'navy'],
    ['wine', 'wineShade', 'pink'],
    ['sky', 'skyShade', 'navy'],
    ['navy', 'navyShade', 'mustard'],
    ['pink', 'pinkShade', 'wine'],
    ['scarlet', 'scarletShade', 'white'],
    ['white', 'whiteShade', 'teal']
  ]
  const marks: readonly Marks[] = [
    'bands',
    'plate',
    'dot',
    'stripes',
    'diamond',
    'rings'
  ]
  return paints.map((_, i) =>
    spine(
      42 + ((i * 7 + n * 5) % 5) * 5,
      least + ((i * 5 + n * 3) % 7) * 8,
      paints[(i * 2 + n * 4) % 9]!,
      marks[(i * 5 + n) % 6]!
    )
  )
}

const WIDE: readonly Shelf[] = [
  {
    y: 14,
    x: -868,
    top: -390,
    books: [
      spine(58, 330, ['navy', 'navyShade', 'mustard'], 'bands'),
      spine(44, 296, ['pink', 'pinkShade', 'wine'], 'dot'),
      prompting,
      spine(52, 340, ['mustard', 'mustardShade', 'navy'], 'diamond'),
      maths,
      at(10, everyday),
      at(10, spine(46, 318, ['wine', 'wineShade', 'pink'], 'stripes')),
      spine(56, 350, ['sky', 'skyShade', 'navy'], 'plate'),
      at(14, creative),
      at(14, spine(50, 344, ['teal', 'tealShade', 'mustard'], 'rings')),
      tbdbitl,
      spine(42, 300, ['cream', 'creamShade', 'scarlet'], 'bands'),
      jev,
      spine(60, 326, ['navy', 'navyShade', 'sky'], 'dot'),
      at(10, systems),
      at(10, spine(54, 350, ['mustard', 'mustardShade', 'wine'], 'plate')),
      spine(46, 306, ['pink', 'pinkShade', 'teal'], 'diamond'),
      spine(64, 338, ['wine', 'wineShade', 'mustard'], 'bands')
    ]
  },
  {
    y: 252,
    x: -880,
    top: 42,
    books: [
      spine(56, 184, ['wine', 'wineShade', 'pink'], 'bands'),
      spine(48, 172, ['mustard', 'mustardShade', 'wine'], 'dot'),
      spine(40, 176, ['sky', 'skyShade', 'white'], 'bands'),
      spine(52, 190, ['scarlet', 'scarletShade', 'cream'], 'plate'),
      spine(38, 168, ['cream', 'creamShade', 'teal'], 'dot'),
      at(26, pile(330, writing)),
      at(34, spine(48, 188, ['mustard', 'mustardShade', 'navy'], 'stripes')),
      spine(36, 172, ['navy', 'navyShade', 'pink'], 'bands'),
      spine(54, 192, ['pink', 'pinkShade', 'scarlet'], 'rings'),
      at(70, pile(322, musing)),
      at(28, spine(44, 184, ['teal', 'tealShade', 'cream'], 'plate')),
      spine(56, 172, ['white', 'whiteShade', 'navy'], 'diamond'),
      spine(40, 190, ['wine', 'wineShade', 'mustard'], 'dot'),
      spine(50, 178, ['navy', 'navyShade', 'mustard'], 'bands'),
      spine(46, 188, ['sky', 'skyShade', 'wine'], 'plate'),
      spine(58, 170, ['scarlet', 'scarletShade', 'white'], 'rings'),
      spine(42, 186, ['cream', 'creamShade', 'navy'], 'stripes'),
      spine(52, 176, ['teal', 'tealShade', 'mustard'], 'diamond'),
      spine(48, 190, ['pink', 'pinkShade', 'wine'], 'bands')
    ]
  }
]

const TALL: readonly Shelf[] = [
  {
    y: -250,
    x: -872,
    top: -573,
    books: [
      ...row(0, 256),
      spine(58, 290, ['navy', 'navyShade', 'mustard'], 'bands'),
      cut(306, prompting),
      spine(46, 262, ['pink', 'pinkShade', 'wine'], 'dot'),
      at(8, cut(302, everyday)),
      at(8, cut(274, maths)),
      spine(54, 296, ['mustard', 'mustardShade', 'navy'], 'diamond'),
      cut(312, tbdbitl),
      spine(48, 276, ['teal', 'tealShade', 'cream'], 'plate'),
      spine(60, 294, ['wine', 'wineShade', 'pink'], 'stripes'),
      ...row(1, 256)
    ]
  },
  {
    y: 126,
    x: -864,
    top: -218,
    books: [
      ...row(2),
      spine(64, 310, ['wine', 'wineShade', 'mustard'], 'bands'),
      spine(46, 284, ['sky', 'skyShade', 'navy'], 'plate'),
      cut(308, jev),
      spine(52, 320, ['teal', 'tealShade', 'mustard'], 'rings'),
      at(12, cut(330, creative)),
      at(12, spine(50, 300, ['navy', 'navyShade', 'sky'], 'dot')),
      spine(60, 322, ['cream', 'creamShade', 'scarlet'], 'bands'),
      spine(44, 280, ['mustard', 'mustardShade', 'wine'], 'plate'),
      spine(62, 314, ['pink', 'pinkShade', 'teal'], 'diamond'),
      spine(62, 302, ['navy', 'navyShade', 'mustard'], 'bands'),
      ...row(3)
    ]
  },
  {
    y: 416,
    x: -330,
    top: 156,
    books: [at(0, pile(330, thick(writing))), at(16, pile(322, thick(musing)))]
  }
]

const shelvesOf = (tall: boolean) => (tall ? TALL : WIDE)

type Placed = { book: Book; x: number; y: number }

/** Work along each shelf, left to right. */
function place(shelves: readonly Shelf[]): Placed[] {
  return shelves.flatMap(({ x, y, books }) => {
    let from = x
    return books.map((book) => {
      from += book.gap ?? 3
      const placed = { book, x: from, y }
      from += book.w
      return placed
    })
  })
}

const placed = { wide: place(WIDE), tall: place(TALL) }

const RING = 104

export const bookshelf = world({
  id: 'bookshelf',
  ground: { day: '#ff7d69', night: '#5a2038' },
  ink: {
    top: { day: '#3a0f22', night: '#ffe3cf' },
    foot: { day: '#3a0f22', night: '#ffe3cf' }
  },
  portal: (tall) => {
    const cover = placed[tall ? 'tall' : 'wide'].find((p) => p.book.portal)!
    return {
      x: cover.x + cover.book.w / 2 + 6,
      y: cover.y - cover.book.h * 0.47,
      rx: RING - 9,
      ry: RING - 9
    }
  },
  spots: (tall) =>
    placed[tall ? 'tall' : 'wide'].flatMap(({ book, x, y }) =>
      (book.links ?? []).map((at) => ({ ...at, x: x + at.x, y: y + at.y }))
    ),
  palette: { day, night },
  draw(s, c) {
    const { pen } = s
    const shelves = shelvesOf(s.tall)
    const books = placed[s.tall ? 'tall' : 'wide']
    pen.box(-1900, -1700, 3800, 3400, c.wall)

    const drop = 52
    for (const { y, top } of shelves) {
      s.at(-0.05, () => {
        pen.box(-1900, top, 3800, y - top + 8, c.back)
        // Light gets in as far as the shelf above lets it.
        pen.box(
          -1900,
          top + drop * 1.5,
          3800,
          y - top - drop * 1.5 + 8,
          c.backLit
        )
      })
      for (const { book, x, y: foot } of books) {
        if (foot !== y || !s.sees(x + book.w / 2, foot - book.h / 2, book.h))
          continue
        s.at(-0.05, () => {
          // What a book keeps off the back of the shelf.
          pen.box(x + 22, foot - book.h + 26, book.w, book.h, c.back)
        })
      }
      for (const { book, x, y: foot } of books) {
        if (foot !== y || !s.sees(x + book.w / 2, foot - book.h / 2, book.h))
          continue
        pen.put({ x, y: foot }, () => book.draw(pen, c, book.w, book.h, s))
      }
    }

    const cover = books.find((p) => p.book.portal)!
    const x = cover.x + cover.book.w / 2 + 6
    const y = cover.y - cover.book.h * 0.47
    pen.circle(x, y, RING, c.ink)
    s.next()

    // Boards last, so the shade under each one falls across the books.
    for (const shelf of shelves) {
      const front = 27
      pen.box(-1900, shelf.y - 3, 3800, 8, c.boardTop)
      pen.box(-1900, shelf.y + 5, 3800, front, c.board)
      const isLast = shelf === shelves.at(-1)
      if (isLast) pen.box(-1900, shelf.y + 5 + front, 3800, 10, c.boardShade)
    }
    const first = shelves[0]!
    pen.box(-1900, first.top - 30, 3800, 8, c.boardTop)
    pen.box(-1900, first.top - 22, 3800, 24, c.board)
  }
})
