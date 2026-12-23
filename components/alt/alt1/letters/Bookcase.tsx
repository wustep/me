import * as React from 'react'

import type { ToyProps } from '../engine/toy'
import { move, Spring, useLoop } from '../engine/loop'
import { knock } from '../engine/sound'
import { r2 } from '../skeleton'

/**
 * E, for Bookshelf: a cabinet with three long shelves. It holds the nineteen
 * books of the real shelf, each in the colour that shelf gives it.
 */

type Book = {
  /** Which of the nineteen it is; the spine is too small to say so. */
  title: string
  color: string
  w: number
  h: number
  spine: 'bands' | 'label' | 'title' | 'rules'
  /** Degrees it leans, on the books to its left. */
  lean?: number
}

const SHELVES: { y: number; w: number; books: Book[] }[] = [
  {
    y: 88,
    w: 280,
    books: [
      {
        title: 'The Mythical Man-Month',
        color: '#14a88c',
        w: 34,
        h: 82,
        spine: 'bands'
      },
      {
        title: 'The Design of Everyday Things',
        color: '#6c5ce7',
        w: 44,
        h: 76,
        spine: 'title'
      },
      {
        title: 'Thinking in Systems',
        color: '#27a85c',
        w: 34,
        h: 86,
        spine: 'label'
      },
      {
        title: 'An Elegant Puzzle',
        color: '#3498db',
        w: 41,
        h: 72,
        spine: 'bands'
      },
      {
        title: 'The Pragmatic Programmer',
        color: '#47889b',
        w: 38,
        h: 82,
        spine: 'rules'
      },
      {
        title: 'The Courage to Be Disliked',
        color: '#e74c3c',
        w: 45,
        h: 78,
        spine: 'title'
      },
      {
        title: 'How Emotions Are Made',
        color: '#9b59b6',
        w: 36,
        h: 86,
        spine: 'label'
      }
    ]
  },
  {
    y: 308,
    w: 252,
    books: [
      {
        title: 'The Anthropocene Reviewed',
        color: '#2ec76f',
        w: 37,
        h: 80,
        spine: 'label'
      },
      {
        title: 'Make Something Wonderful',
        color: '#2c3e50',
        w: 47,
        h: 86,
        spine: 'title'
      },
      { title: 'Bird by Bird', color: '#16a085', w: 32, h: 74, spine: 'bands' },
      {
        title: 'The Molecule of More',
        color: '#ee8427',
        w: 45,
        h: 84,
        spine: 'title'
      },
      { title: 'Steve Jobs', color: '#7f8c8d', w: 40, h: 78, spine: 'rules' },
      {
        title: 'The Creative Act',
        color: '#c9d2d5',
        w: 43,
        h: 86,
        spine: 'label'
      }
    ]
  },
  {
    y: 528,
    w: 280,
    books: [
      {
        title: 'How to Know a Person',
        color: '#1e8449',
        w: 46,
        h: 78,
        spine: 'title'
      },
      {
        title: 'The Great Mental Models',
        color: '#d95a0b',
        w: 37,
        h: 86,
        spine: 'bands'
      },
      {
        title: 'A Life in Parts',
        color: '#8e44ad',
        w: 35,
        h: 76,
        spine: 'rules'
      },
      {
        title: 'Tomorrow, and Tomorrow, and Tomorrow',
        color: '#5dade2',
        w: 48,
        h: 84,
        spine: 'title'
      },
      {
        title: 'Man’s Search for Meaning',
        color: '#34495e',
        w: 34,
        h: 74,
        spine: 'bands'
      },
      {
        title: 'Same as Ever',
        color: '#2f87c8',
        w: 40,
        h: 82,
        spine: 'label',
        lean: -13
      }
    ]
  }
]

type Placed = Book & { x: number; y: number }

const PLACED: Placed[] = SHELVES.flatMap((shelf) => {
  let x = 4
  return shelf.books.map((book) => {
    const placed = { ...book, x: book.lean ? x + 17 : x, y: shelf.y }
    x += book.w
    return placed
  })
})

const LIFT = 20

/** The three that come right out for the roll call, and how far they rise. */
const CALLED = [
  [5, 60],
  [10, 74],
  [16, 74]
] as const

function Spine({ w, h, color, spine }: Book) {
  const face = w - 2.5
  return (
    <>
      <rect y={-h} width={face} height={h} rx={3} fill={color} />
      <path
        d={`M${face - 8} ${-h}H${face - 3}a3 3 0 0 1 3 3V-3a3 3 0 0 1 -3 3H${face - 8}Z`}
        fill='var(--ink)'
        opacity={0.28}
      />
      <rect x={3} y={-h} width={3.5} height={h} fill='#fff' opacity={0.34} />
      {spine === 'bands' && (
        <path
          d={`M0 ${-h + 13}H${face}V${-h + 18}H0ZM0 -18H${face}V-13H0Z`}
          fill='#fff'
          opacity={0.88}
        />
      )}
      {spine === 'label' && (
        <>
          <rect
            x={6.5}
            y={-h + 13}
            width={face - 16}
            height={26}
            rx={2}
            fill='#fff'
            opacity={0.92}
          />
          <rect
            x={6.5}
            y={-15}
            width={face - 16}
            height={4.5}
            rx={2}
            fill='#fff'
            opacity={0.5}
          />
        </>
      )}
      {spine === 'title' && (
        <>
          <rect
            x={face / 2 - 7}
            y={-h + 13}
            width={6}
            height={h - 34}
            rx={2.5}
            fill='#fff'
            opacity={0.92}
          />
          <rect
            x={face / 2 + 2}
            y={-h + 13}
            width={3.5}
            height={h - 52}
            rx={1.7}
            fill='#fff'
            opacity={0.6}
          />
        </>
      )}
      {spine === 'rules' && (
        <path
          d={`M6.500 ${-h + 14}H${face - 9}V${-h + 18}H6.500ZM6.500 ${-h + 22}H${face - 9}V${-h + 26}H6.500ZM6.500 -18H${face - 9}V-14H6.500Z`}
          fill='#fff'
          opacity={0.85}
        />
      )}
    </>
  )
}

function Door({ y }: { y: number }) {
  return (
    <>
      <rect y={y} width={100} height={120} fill='var(--case)' />
      <rect x={92} y={y} width={8} height={120} fill='var(--case-dark)' />
      <rect y={y} width={5} height={120} fill='var(--case-light)' />
      <rect
        x={14}
        y={y + 12}
        width={70}
        height={96}
        rx={4}
        fill='var(--case-dark)'
      />
      <rect
        x={17}
        y={y + 15}
        width={67}
        height={93}
        rx={3}
        fill='var(--case-light)'
      />
      <rect
        x={17}
        y={y + 15}
        width={63}
        height={89}
        rx={3}
        fill='var(--case)'
      />
      <circle cx={71} cy={y + 62} r={7} fill='var(--case-dark)' />
      <circle cx={69.5} cy={y + 59.5} r={6} fill='var(--brass)' />
      <circle cx={67.5} cy={y + 57.5} r={2} fill='var(--brass-light)' />
    </>
  )
}

export function Bookcase({ ref }: ToyProps) {
  const nodes = React.useRef<(SVGGElement | null)[]>([])
  const [s] = React.useState(() => ({
    lift: PLACED.map(() => new Spring(0, 420, 21)),
    tip: PLACED.map(() => new Spring(0, 300, 13)),
    /** Seconds until each book is flicked, while a finger runs along them. */
    due: PLACED.map(() => -1),
    out: -1,
    /** Seconds since its name was called, or -1. */
    call: -1
  }))

  const wake = useLoop((dt) => {
    let busy = false
    if (s.call >= 0) {
      s.call += dt
      busy = true
      for (const [n, [i, rise]] of CALLED.entries()) {
        const since = s.call - n * 0.09
        const out = since > 0 && since < 0.3
        s.lift[i]!.to = out ? rise : i === s.out ? LIFT : 0
        s.tip[i]!.to = out ? -19 : i === s.out ? -6 : 0
      }
      if (s.call > 0.5) s.call = -1
    }
    for (const [i, book] of PLACED.entries()) {
      if (s.due[i]! >= 0) {
        s.due[i]! -= dt
        busy = true
        if (s.due[i]! < 0) {
          s.lift[i]!.v += 430
          s.tip[i]!.v -= 105
        }
      }
      const a = s.lift[i]!.step(dt)
      const b = s.tip[i]!.step(dt)
      busy = busy || a || b
      move(
        nodes.current[i],
        `translate(${book.x} ${r2(book.y - s.lift[i]!.x)}) rotate(${r2((book.lean ?? 0) + s.tip[i]!.x)})`
      )
    }
    return busy
  })

  React.useImperativeHandle(ref, () => {
    const pull = (index: number) => {
      if (index === s.out) return
      if (s.out >= 0) {
        s.lift[s.out]!.to = 0
        s.tip[s.out]!.to = 0
      }
      s.out = index
      if (index >= 0) {
        s.lift[index]!.to = LIFT
        s.tip[index]!.to = -6
      }
      wake()
    }
    const under = (at: { x: number; y: number }) => {
      const shelf = at.y < 150 ? 88 : at.y < 370 ? 308 : 528
      let best = -1
      for (const [i, book] of PLACED.entries())
        if (book.y === shelf && at.x >= book.x) best = i
      return best < 0 ? PLACED.findIndex((book) => book.y === shelf) : best
    }
    /** A finger run along the spines, spreading from one book to the rest. */
    const run = (from: number, pace: number, loud: boolean) => {
      const a = PLACED[from]!
      for (const [i, book] of PLACED.entries()) {
        const far = Math.abs(book.x - a.x) + Math.abs(book.y - a.y) * 0.75
        s.due[i] = (far / 300) * pace
        if (loud) knock(150 + ((i * 5) % 7) * 16, 0.17, 0.06, s.due[i]!)
      }
      wake()
    }
    return {
      notice: (at) => pull(at ? under(at) : 3),
      leave: () => pull(-1),
      press: (at) => run(at ? under(at) : Math.max(0, s.out), 0.34, true),
      release: () => {},
      arrow(by) {
        const next = (s.out + by + PLACED.length) % PLACED.length
        pull(next)
        knock(150 + ((next * 5) % 7) * 16, 0.17, 0.06)
      },
      answer: () => {
        s.call = 0
        wake()
      }
    }
  }, [s, wake])

  return (
    <>
      <path d='M0 90H100V540H0Z' fill='var(--case-in)' />
      <Door y={100} />
      <Door y={320} />
      {PLACED.map((book, i) => (
        <g
          key={book.title}
          ref={(node) => {
            nodes.current[i] = node
          }}
          transform={`translate(${book.x} ${book.y}) rotate(${book.lean ?? 0})`}
        >
          <Spine {...book} />
        </g>
      ))}
      {SHELVES.map(({ y, w }) => (
        <React.Fragment key={y}>
          <rect y={y} width={w} height={12} rx={2.5} fill='var(--case-dark)' />
          <path
            d={`M2.500 ${y}H${w - 2.5}a2.5 2.5 0 0 1 2.500 2.500V${y + 5}H0V${y + 2.5}A2.5 2.5 0 0 1 2.5 ${y}Z`}
            fill='var(--case-light)'
          />
        </React.Fragment>
      ))}
    </>
  )
}
