import { polar, r2, range, seeded } from '../geometry'

/**
 * The marks up to the end of 2025. Every mark is drawn in the sheet's own
 * units (1440 by 900) inside a box of its own size, in the page's inks:
 * `ink`, `red`, `cool` and `white`, plus two for detail. `knock` is what
 * shows through a shape printed in ink (white by day, black by night) and
 * `key` is black at any hour, for detail on red, cool or white.
 *
 * `data-n` numbers the shapes that move: shape n answers the mark's nth note
 * (see moves.ts).
 */

// ---- Starry Night Sequencer ------------------------------------------------

export const STARRY = { w: 300, h: 300 }

/**
 * Van Gogh's double swirl: two arms wound into each other, laid in short
 * strokes that lengthen and thicken as they leave the middle.
 */
function starryStrokes() {
  const center = 150
  const first = 18
  const last = 141
  const growth = Math.log(1.62) / (2 * Math.PI)
  const half = 0.1
  const random = seeded(5)
  const strokes: { d: string; ink: string }[] = []
  for (const arm of [0, 1]) {
    const turn = arm * Math.PI + 0.5
    let angle = 0
    for (;;) {
      const r = first * Math.exp(growth * angle)
      if (r > last) break
      const sweep = ((12 + 0.3 * r) * (0.72 + 0.56 * random())) / r
      const end = first * Math.exp(growth * (angle + sweep))
      const mid = (r + end) / 2
      const from = angle + turn
      const to = angle + sweep + turn
      const outer = r2(mid * (1 + half))
      const inner = r2(mid * (1 - half))
      strokes.push({
        d: `M${polar(center, center, r * (1 - half), from)}L${polar(center, center, r * (1 + half), from)}A${outer} ${outer} 0 0 1 ${polar(center, center, end * (1 + half), to)}L${polar(center, center, end * (1 - half), to)}A${inner} ${inner} 0 0 0 ${polar(center, center, r * (1 - half), from)}Z`,
        ink: arm
          ? 'var(--white)'
          : random() < 0.34
            ? 'var(--ink)'
            : 'var(--cool)'
      })
      angle += sweep + (3 + 0.03 * r) / end
    }
  }
  return strokes
}

const STARRY_STROKES = starryStrokes()

export function Starry() {
  return (
    <g data-whole='spin'>
      {STARRY_STROKES.map((stroke, i) => (
        <path key={i} d={stroke.d} fill={stroke.ink} />
      ))}
      <circle cx='150' cy='150' r='10.5' fill='var(--ink)' />
    </g>
  )
}

// ---- TBDBITL ---------------------------------------------------------------

export const TBDBITL = { w: 171, h: 92 }

/**
 * One rank of the Ohio State band in step: black uniform, white crossbelts,
 * scarlet plume, left knee up.
 */
export function Tbdbitl() {
  return (
    <g>
      {range(9).map((i) => (
        <g key={i} transform={`translate(${i * 19.5} 0)`}>
          <g data-n={i} fill='var(--ink)'>
            <circle cx='7.5' cy='5.5' r='5.5' fill='var(--red)' />
            <path d='M1.5 11.5H13.5V19H15V21.5H0V19H1.5Z' />
            <rect y='28' width='15' height='36' />
            <path
              d='M0 29L15 46.5V50.5L0 33ZM15 29V33L0 50.5V46.5Z'
              fill='var(--knock)'
            />
            <rect data-leg={i} y='63' width='6.5' height='18' />
            <rect data-leg={i} x='8.5' y='63' width='6.5' height='29' />
          </g>
        </g>
      ))}
    </g>
  )
}

// ---- MIDI Visualizer -------------------------------------------------------

/**
 * The bars are the phrase it plays, as its own piano roll would show them:
 * [beats in, semitones up, beats held]. music.ts plays the same table.
 */
export const FLIGHT: readonly (readonly [number, number, number])[] = [
  [0, 0, 3],
  [0.5, 7, 2.7],
  [1, 11, 2.4],
  [1.5, 14, 2.1],
  [2, 16, 1.9],
  [2.5, 19, 1.7],
  [3, 21, 1.3],
  [3.25, 23, 1.3],
  [3.5, 26, 1.3],
  [3.75, 28, 1.3],
  [4, 31, 1.4],
  [5, 33, 2.4]
]

export const MIDI = { w: 182, h: 196 }

/** Left hand white, right hand black, and the note it was flying to. */
export function Midi() {
  return (
    <g>
      {FLIGHT.map(([beat, up, held], i) => (
        <rect
          key={i}
          data-n={i}
          x={beat * 24.5}
          y={r2(186 - up * 5.636)}
          width={r2(held * 24.5)}
          height='10'
          fill={i < 5 ? 'var(--white)' : i < 11 ? 'var(--ink)' : 'var(--red)'}
        />
      ))}
    </g>
  )
}

// ---- Shadcn + Physics ------------------------------------------------------

export const SHADCN = { w: 210, h: 138 }

const at = (x: number, y: number, angle: number) =>
  `translate(${x} ${y + 138}) rotate(${angle})`

/**
 * A button, an input, a switch and the rest, where they came to rest when
 * Matter.js dropped them: centre and angle of each, from a simulated run.
 */
export function Shadcn() {
  return (
    <g>
      <g transform={at(98, -9.8, 0.5)}>
        <rect
          data-n='8'
          x='-26'
          y='-10'
          width='52'
          height='20'
          rx='10'
          fill='var(--ink)'
        />
      </g>
      <g transform={at(57, -15.9, 0)}>
        <g data-n='7'>
          <circle r='16' fill='var(--cool)' />
          <path
            d='M0 -9.5A5.5 5.5 0 0 1 0 1.5A5.5 5.5 0 0 1 0 -9.5M-10 12.5A10.5 10.5 0 0 1 10 12.5A16 16 0 0 1 -10 12.5Z'
            fill='var(--key)'
          />
        </g>
      </g>
      <g transform={at(166.6, -7.7, 4.6)}>
        <g data-n='6'>
          <rect
            x='-43'
            y='-5'
            width='86'
            height='10'
            rx='5'
            fill='var(--ink)'
          />
          <circle cx='14' r='9.5' fill='var(--white)' />
        </g>
      </g>
      <g transform={at(21.7, -19.9, -38.2)}>
        <g data-n='5'>
          <rect
            x='-24'
            y='-13'
            width='48'
            height='26'
            rx='13'
            fill='var(--ink)'
          />
          <circle cx='11' r='9' fill='var(--knock)' />
        </g>
      </g>
      <g transform={at(147, -29, 6.7)}>
        <g data-n='4'>
          <rect
            x='-31'
            y='-14'
            width='62'
            height='28'
            rx='6'
            fill='var(--red)'
          />
          <rect
            x='-17'
            y='-2.5'
            width='34'
            height='5'
            rx='2.5'
            fill='var(--white)'
          />
        </g>
      </g>
      <g transform={at(89, -34.7, 0)}>
        <g data-n='3'>
          <rect
            x='-15'
            y='-15'
            width='30'
            height='30'
            rx='6'
            fill='var(--ink)'
          />
          <path
            d='M-6.5 0H6.5M0 -6.5V6.5'
            stroke='var(--knock)'
            strokeWidth='3.5'
          />
        </g>
      </g>
      <g transform={at(106.6, -62.6, 7.7)}>
        <g data-n='2'>
          <rect
            x='-46'
            y='-14'
            width='92'
            height='28'
            rx='6'
            fill='var(--white)'
          />
          <rect x='-36' y='-7' width='3.5' height='14' fill='var(--key)' />
        </g>
      </g>
      <g transform={at(148.3, -85.7, -21.3)}>
        <g data-n='1'>
          <rect
            x='-12'
            y='-12'
            width='24'
            height='24'
            rx='5'
            fill='var(--red)'
          />
          <path
            d='M-5.5 0.5L-1.5 4.5L6 -4'
            fill='none'
            stroke='var(--white)'
            strokeWidth='3.5'
          />
        </g>
      </g>
      <g transform={at(125.2, -103.6, -24.2)}>
        <g data-n='0'>
          <rect
            x='-37'
            y='-14'
            width='74'
            height='28'
            rx='6'
            fill='var(--ink)'
          />
          <rect
            x='-22'
            y='-2.5'
            width='44'
            height='5'
            rx='2.5'
            fill='var(--knock)'
          />
        </g>
      </g>
      <g transform={at(110, -122.9, -23.4)}>
        <rect
          data-n='0'
          x='-20'
          y='-10'
          width='40'
          height='20'
          rx='10'
          fill='var(--cool)'
        />
      </g>
    </g>
  )
}

// ---- Bookshelf -------------------------------------------------------------

/**
 * The shelf is a line of music: a spine is as thick as its note is long and
 * as tall as it is high. [beats in, semitones up, ink, ink of its bands]
 * music.ts plays the same table.
 */
export const SPINES: readonly (readonly [number, number, string, string?])[] = [
  [0, 0, 'ink', 'knock'],
  [1, 5, 'red'],
  [1.5, 2, 'white', 'key'],
  [2.5, 7, 'ink'],
  [3, 5, 'cool'],
  [3.5, 9, 'ink', 'red'],
  [5, 7, 'red'],
  [5.5, 0, 'ink', 'knock'],
  [6.5, 2, 'white', 'red']
]

export const BOOKSHELF = { w: 140, h: 128 }

const spineHeight = (up: number) => 86 + up * 4.6

/** How far the last book leans, having only its neighbour to hold it up. */
const LEAN = 10.5

export function Bookshelf() {
  return (
    <g>
      {SPINES.map(([beat, up, ink, bands], i) => {
        const next = SPINES[i + 1]?.[0]
        const w = next === undefined ? 14.5 : (next - beat) * 16 - 1.5
        const h = r2(spineHeight(up))
        const foot =
          next === undefined
            ? r2(beat * 16 + h * Math.sin((LEAN * Math.PI) / 180))
            : beat * 16
        const book = (
          <g data-n={i}>
            <rect
              x={foot}
              y={r2(128 - h)}
              width={w}
              height={h}
              fill={`var(--${ink})`}
            />
            {bands && (
              <path
                d={`M${foot} ${r2(128 - h + 12)}h${w}M${foot} ${r2(128 - h + 19)}h${w}M${foot} 113h${w}`}
                stroke={`var(--${bands})`}
                strokeWidth='3'
              />
            )}
          </g>
        )
        return next === undefined ? (
          <g key={i} transform={`rotate(${-LEAN} ${foot} 128)`}>
            {book}
          </g>
        ) : (
          <g key={i}>{book}</g>
        )
      })}
    </g>
  )
}

// ---- Spot it! --------------------------------------------------------------

export const SPOT_IT = { w: 208, h: 136 }

/** A five-pointed star, point up. */
function star(cx: number, cy: number, r: number) {
  const points = range(10).map((i) =>
    polar(cx, cy, i % 2 ? r * 0.4 : r, (i * Math.PI) / 5 - Math.PI / 2)
  )
  return `M${points.join('L')}Z`
}

const SPOT_STAR = star(104, 68, 24)

/** Two cards, and the one shape they share, where the inks overlap. */
export function SpotIt() {
  return (
    <g>
      <g data-n='0'>
        <circle cx='68' cy='68' r='68' fill='var(--red)' />
        <circle
          cx='62'
          cy='22'
          r='10'
          fill='none'
          stroke='var(--key)'
          strokeWidth='6'
        />
        <path d='M14 52A13 13 0 0 1 39 45Z' fill='var(--key)' />
        <path
          d='M41 74L23 84M45 82L27 92'
          stroke='var(--key)'
          strokeWidth='5'
        />
        <circle cx='58' cy='113' r='10' fill='var(--key)' />
      </g>
      <g data-n='1' className='overprint'>
        <circle cx='140' cy='68' r='68' fill='var(--cool)' />
        <path d='M139 14H157V32H139Z' fill='var(--key)' />
        <path d='M172 48L193 53L177 68Z' fill='var(--key)' />
        <path
          d='M187 82A11 11 0 1 0 189 96'
          fill='none'
          stroke='var(--key)'
          strokeWidth='6'
        />
        <path
          d='M135 112H155M145 102V122'
          stroke='var(--key)'
          strokeWidth='6'
        />
      </g>
      <path data-n='2' d={SPOT_STAR} fill='var(--white)' />
    </g>
  )
}
