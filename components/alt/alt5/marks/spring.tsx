import { polar, r2, range } from '../geometry'

/** The marks of April to July 2026. See early.tsx for the conventions. */

// ---- DOM-ino ---------------------------------------------------------------

export const DOMINO = { w: 232, h: 84 }

/**
 * How far each tile has gone over, in degrees: solved so that every fallen
 * tile's corner rests on the face of the next, and the last two still stand.
 */
export const TOPPLE: readonly number[] = [
  46, 43.3, 39.9, 36, 31.3, 26, 20.1, 13.7, 7, 0, 0
]

export function Domino() {
  return (
    <g>
      {TOPPLE.map((angle, i) => (
        <g key={i} transform={`translate(${i * 22 + 12} 84)`}>
          <rect
            data-n={i}
            className='tile'
            x='-12'
            y='-84'
            width='12'
            height='84'
            fill={i === 8 ? 'var(--white)' : 'var(--ink)'}
            transform={`rotate(${angle})`}
          />
        </g>
      ))}
    </g>
  )
}

// ---- Prompting -------------------------------------------------------------

export const PROMPTING = { w: 150, h: 78 }

/**
 * The prompt sign, which is also the accent sign in music, and the lines
 * that come back.
 */
export function Prompting() {
  return (
    <g>
      <path
        data-n='0'
        d='M5 6L47 39L5 72'
        fill='none'
        stroke='var(--ink)'
        strokeWidth='16'
      />
      <rect data-n='1' x='68' y='1' width='82' height='12' fill='var(--ink)' />
      <rect data-n='2' x='68' y='23' width='58' height='12' fill='var(--ink)' />
      <rect data-n='3' x='68' y='45' width='70' height='12' fill='var(--ink)' />
      <rect data-n='4' x='68' y='66' width='11' height='12' fill='var(--red)' />
    </g>
  )
}

// ---- Lenses ----------------------------------------------------------------

export const LENSES = { w: 296, h: 208 }

const RINGS = [104, 88, 72, 56, 40, 24]

const half = (r: number, side: 0 | 1) =>
  `M104 ${104 - r}A${r} ${r} 0 0 ${side} 104 ${104 + r}Z`

/**
 * Rings that change sides across the middle, as things do through a lens,
 * and the light it gathers on the far side. The outermost is in ink, so the
 * lens keeps its edge on a black sheet and the light still leaves from it.
 */
export function Lenses() {
  return (
    <g>
      <path data-whole='beam' d='M104 0L296 104L104 208Z' fill='var(--white)' />
      {RINGS.map((r, i) => (
        <g key={r} data-n={i}>
          <path d={half(r, 0)} fill={i % 2 ? 'var(--key)' : 'var(--white)'} />
          <path
            d={half(r, 1)}
            fill={i % 2 ? 'var(--white)' : i ? 'var(--key)' : 'var(--ink)'}
          />
        </g>
      ))}
      <circle data-n='6' cx='104' cy='104' r='14' fill='var(--red)' />
    </g>
  )
}

// ---- Lenses Illustration Lab -----------------------------------------------

export const LAB = { w: 128, h: 84 }

/** Card, eye, iris and pupil. */
const INKINGS = [
  ['ink', 'knock', 'red', 'key'],
  ['red', 'key', 'white', 'key'],
  ['white', 'key', 'cool', 'key'],
  ['cool', 'white', 'key', 'white'],
  ['ink', 'cool', 'white', 'key'],
  ['white', 'red', 'white', 'key']
] as const

/** The eye from the front of the Lenses deck, tried in six inkings. */
export function Lab() {
  return (
    <g>
      {INKINGS.map(([card, eye, iris, pupil], i) => (
        <g
          key={i}
          transform={`translate(${(i % 3) * 44} ${Math.floor(i / 3) * 44})`}
        >
          <rect width='40' height='40' fill={`var(--${card})`} />
          <g data-n={i}>
            <path
              d='M2.5 20Q20 -1 37.5 20Q20 41 2.5 20Z'
              fill={`var(--${eye})`}
            />
            <circle cx='20' cy='20' r='8' fill={`var(--${iris})`} />
            <circle cx='20' cy='20' r='3.2' fill={`var(--${pupil})`} />
          </g>
        </g>
      ))}
    </g>
  )
}

// ---- StageBench ------------------------------------------------------------

export const STAGEBENCH = { w: 170, h: 130 }

/** The keys of a red stage keyboard, cut to the lengths of a bar chart. */
const SCORES = [46, 60, 40, 74, 56, 86, 68, 98, 84]
const BLACK_KEYS = [0, 1, 3, 4, 5, 7]

export function StageBench() {
  return (
    <g>
      {SCORES.map((length, i) => (
        <rect
          key={i}
          data-n={i}
          x={i * 19}
          y='28'
          width='18'
          height={length}
          fill='var(--white)'
        />
      ))}
      {BLACK_KEYS.map((i) => (
        <rect
          key={i}
          x={i * 19 + 13}
          y='28'
          width='11'
          height='34'
          fill='var(--key)'
        />
      ))}
      <rect width='170' height='32' fill='var(--red)' />
      <rect x='10' y='8' width='50' height='16' fill='var(--key)' />
      <path
        d='M17 12V20M26 12V20M35 12V20'
        stroke='var(--white)'
        strokeWidth='4'
      />
      {[96, 122, 148].map((cx, i) => (
        <g key={cx} transform={`rotate(${[-50, 20, 70][i]} ${cx} 16)`}>
          <circle cx={cx} cy='16' r='8' fill='var(--key)' />
          <path d={`M${cx} 15V8`} stroke='var(--white)' strokeWidth='3' />
        </g>
      ))}
    </g>
  )
}

// ---- Splash Panic! ---------------------------------------------------------

export const SPLASH = { w: 248, h: 248 }

/**
 * A water balloon going off: drops a golden angle apart, so no two line up,
 * shrinking and spreading as they fly. The numbers are the largest drops
 * that leave every one of them clear of its neighbours.
 */
const BLACK_DROPS = new Set([4, 15, 19, 26])
const DROPS = range(66).map((i) => ({
  at: polar(124, 124, 50 + 4.4 * i ** 0.66, i * 2.399_963 + 0.6).split(' '),
  r: r2(11 * 0.966 ** i + 1.5),
  ink: BLACK_DROPS.has(i) ? 'ink' : i % 3 === 0 ? 'white' : 'cool'
}))

export function Splash() {
  return (
    <g>
      {DROPS.map((drop, i) => (
        <circle
          key={i}
          data-drop={i}
          cx={drop.at[0]}
          cy={drop.at[1]}
          r={drop.r}
          fill={`var(--${drop.ink})`}
        />
      ))}
      <g data-whole='balloon'>
        <circle cx='124' cy='124' r='34' fill='var(--cool)' />
        <path
          d='M103 120A22 22 0 0 1 119 103'
          fill='none'
          stroke='var(--white)'
          strokeWidth='7'
        />
      </g>
    </g>
  )
}
