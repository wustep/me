import { r2, range } from '../geometry'
import { STRUM } from '../layout'

/** The marks of August to November 2026. See early.tsx for the conventions. */

// ---- Maths -----------------------------------------------------------------

export const MATHS = { w: 194, h: 50 }

/**
 * A real covering code: the columns are the numbers 1 to 15 in binary, which
 * is the parity-check matrix of the (15, 11) Hamming code. music.ts counts
 * through the same columns.
 */
export const CODE: readonly number[] = range(15).map((i) => i + 1)

export function Maths() {
  return (
    <g fill='var(--ink)'>
      {CODE.map((column, i) => (
        <g key={column} data-n={i}>
          {range(4).map((row) => (
            <circle
              key={row}
              cx={r2(5.5 + i * 13.07)}
              cy={r2(44.5 - row * 13)}
              r={(column >> row) & 1 ? 5.5 : 1.7}
            />
          ))}
        </g>
      ))}
    </g>
  )
}

// ---- Contraptions ----------------------------------------------------------

export const CONTRAPTIONS = { w: 321, h: 150 }

/** How much of its bounce the ball keeps each time. */
const BOUNCE = 0.76

/** Each hop's start, width and height. The ground is y = 147. */
export const HOPS = (() => {
  let x = 4
  let w = 80
  let h = 128
  return range(9).map(() => {
    const hop = { x: r2(x), w: r2(w), h: r2(h) }
    x += w
    w *= BOUNCE
    h *= BOUNCE * BOUNCE
    return hop
  })
})()

const LAST_HOP = HOPS.at(-1)!
const TRACK = HOPS.map(
  ({ x, w, h }) =>
    `${x === HOPS[0]!.x ? `M${x} 147` : ''}Q${r2(x + w / 2)} ${r2(147 - 2 * h)} ${r2(x + w)} 147`
).join('')

/** Where the ball ends up. */
export const REST = { x: r2(LAST_HOP.x + LAST_HOP.w - 6), y: 132 }

export function Contraptions() {
  return (
    <g>
      <path
        d={TRACK}
        fill='none'
        stroke='var(--ink)'
        strokeWidth='6'
        strokeLinejoin='bevel'
      />
      <g data-whole='along'>
        <circle
          data-whole='ball'
          cx={REST.x}
          cy={REST.y}
          r='18'
          fill='var(--red)'
        />
      </g>
    </g>
  )
}

// ---- Jev Playground --------------------------------------------------------

export const JEV = { w: 154, h: 84 }

/** How far down the beam is, that far across. */
const beam = (x: number) => 4 + (x - 69) * 0.12

/** The turn it plays, as steps down from the top note. */
const TURN = [0, 1, 3, 2]

/** Labels in, notes out. The picked label is the red one. */
export function Jev() {
  return (
    <g>
      {['ink', 'red', 'ink'].map((ink, i) => (
        <path
          key={i}
          data-n={i}
          d={`M0 ${i * 31 + 11}L10 ${i * 31}H46V${i * 31 + 22}H10ZM16.6 ${i * 31 + 11}A3.6 3.6 0 1 0 9.4 ${i * 31 + 11}A3.6 3.6 0 1 0 16.6 ${i * 31 + 11}Z`}
          fillRule='evenodd'
          fill={`var(--${ink})`}
        />
      ))}
      <path
        data-whole='beam'
        d={`M69.6 ${r2(beam(69.6))}L154.2 ${r2(beam(154.2))}V${r2(beam(154.2) + 11)}L69.6 ${r2(beam(69.6) + 11)}Z`}
        fill='var(--ink)'
      />
      {TURN.map((down, i) => {
        const x = 62 + i * 27
        const y = 52 + down * 7
        return (
          <g key={i} data-n={i + 3}>
            <path
              d={`M${r2(x + 9.4)} ${r2(beam(x + 9.4) + 5)}V${y - 2}`}
              stroke='var(--ink)'
              strokeWidth='3.6'
            />
            <ellipse
              cx={x}
              cy={y}
              rx='11'
              ry='8'
              fill='var(--ink)'
              transform={`rotate(-20 ${x} ${y})`}
            />
          </g>
        )
      })}
    </g>
  )
}

// ---- Jamming ---------------------------------------------------------------

export const JAMMING = { w: 221, h: 136 }

/**
 * Their lines: where each starts, how wide and high its half-waves are, and
 * how many it has, which is enough for the widest sheet.
 */
const LINES = [
  { x: 50, y: 26, w: 22, a: 13, hops: 24, ink: 'red' },
  { x: 28, y: 60, w: 36, a: -9, hops: 16, ink: 'ink' },
  { x: 66, y: 92, w: 30, a: 11, hops: 18, ink: 'white' },
  { x: 34, y: 118, w: 70, a: -11, hops: 8, ink: 'cool' }
]

/**
 * The path of the nth line, `turned` over as far as 1, where it is flat, or
 * 2, its mirror image. Scaled there instead, its stroke would be endlessly
 * wide on the way through, which stops the browser in its tracks.
 */
export function linePath(n: number, turned = 0) {
  const { x, y, w, a, hops } = LINES[n]!
  const pull = r2(-2 * a * (1 - turned))
  return `M${x} ${y}q${w / 2} ${pull} ${w} 0${`t${w} 0`.repeat(hops - 1)}`
}

/** Four of the band, each with its own line to play. */
export function Jamming() {
  return (
    <g>
      <g fill='none' style={{ strokeWidth: 'calc(var(--u) * 7)' }}>
        {LINES.map(({ ink }, n) => (
          <path
            key={ink}
            data-line
            d={linePath(n)}
            stroke={`var(--${ink})`}
            vectorEffect='non-scaling-stroke'
          />
        ))}
      </g>
      {/* Rusty the fox */}
      <g transform='translate(46 24)'>
        <g data-n='0'>
          <path
            d='M-17 -21L-6 -11H6L17 -21L16 3L0 18L-16 3Z'
            fill='var(--red)'
          />
          <path d='M-16 3L-5 3L0 18ZM16 3L5 3L0 18Z' fill='var(--white)' />
          <circle cx='-7' cy='-3' r='2.2' fill='var(--key)' />
          <circle cx='7' cy='-3' r='2.2' fill='var(--key)' />
        </g>
      </g>
      {/* Bruno the bear */}
      <g transform='translate(18 58)'>
        <g data-n='1' fill='var(--ink)'>
          <circle cx='-11' cy='-11' r='6.5' />
          <circle cx='11' cy='-11' r='6.5' />
          <circle r='16' />
          <ellipse cy='6' rx='6.5' ry='5' fill='var(--knock)' />
          <circle cx='-6' cy='-4' r='2' fill='var(--knock)' />
          <circle cx='6' cy='-4' r='2' fill='var(--knock)' />
          <ellipse cy='4' rx='2.6' ry='1.9' />
        </g>
      </g>
      {/* The rabbit */}
      <g transform='translate(60 90)'>
        <g data-n='2' fill='var(--white)'>
          <ellipse cx='-6' cy='-22' rx='4.6' ry='13' transform='rotate(-8)' />
          <ellipse cx='6' cy='-22' rx='4.6' ry='13' transform='rotate(8)' />
          <circle r='14' />
          <circle cx='-5.5' cy='-1' r='2.2' fill='var(--key)' />
          <circle cx='5.5' cy='-1' r='2.2' fill='var(--key)' />
          <path d='M-3 4H3L0 7.5Z' fill='var(--red)' />
        </g>
      </g>
      {/* Lily the frog */}
      <g transform='translate(24 118)'>
        <g data-n='3' fill='var(--cool)'>
          <circle cx='-9' cy='-11' r='7' />
          <circle cx='9' cy='-11' r='7' />
          <ellipse rx='19' ry='14' cy='1' />
          <circle cx='-9' cy='-11' r='3' fill='var(--key)' />
          <circle cx='9' cy='-11' r='3' fill='var(--key)' />
          <path
            d='M-9 3.5Q0 10 9 3.5'
            fill='none'
            stroke='var(--key)'
            strokeWidth='2.6'
          />
        </g>
      </g>
    </g>
  )
}

// ---- Things ----------------------------------------------------------------

export const THINGS = { w: 236, h: 92 }

/** A lamp, a watch, a little Mac, a bottle and headphones, on their shelf. */
export function Things() {
  return (
    <g>
      <rect y='86' width='600' height='6' fill='var(--ink)' />
      <g data-n='0'>
        <path d='M6 42C6 20 14 10 28 10S50 20 50 42Z' fill='var(--white)' />
        <rect x='26' y='42' width='4' height='40' fill='var(--ink)' />
        <rect x='16' y='80' width='24' height='6' fill='var(--ink)' />
      </g>
      <g data-n='1'>
        <path d='M67 22H81L83 40H65ZM65 70H83L81 86H67Z' fill='var(--red)' />
        <circle cx='74' cy='55' r='18' fill='var(--ink)' />
        <circle cx='74' cy='55' r='13' fill='var(--knock)' />
        <path
          d='M74 45V55L81 60'
          fill='none'
          stroke='var(--ink)'
          strokeWidth='3'
        />
      </g>
      <g data-n='2'>
        <rect x='102' y='28' width='50' height='54' rx='4' fill='var(--ink)' />
        <rect x='106' y='82' width='42' height='4' fill='var(--ink)' />
        <rect
          x='109'
          y='35'
          width='36'
          height='26'
          rx='2'
          fill='var(--knock)'
        />
        <path d='M129 72H145' stroke='var(--knock)' strokeWidth='3' />
        <circle cx='112' cy='72' r='2.6' fill='var(--red)' />
      </g>
      <g data-n='3'>
        <path
          d='M164 28H184V80A6 6 0 0 1 178 86H170A6 6 0 0 1 164 80Z'
          fill='var(--cool)'
        />
        <rect x='165' y='14' width='18' height='11' fill='var(--ink)' />
        <path
          d='M168 14V9A6 6 0 0 1 180 9V14'
          fill='none'
          stroke='var(--ink)'
          strokeWidth='3.4'
        />
      </g>
      <g data-n='4'>
        <path
          d='M201 62V54A14.5 17 0 0 1 230 54V62'
          fill='none'
          stroke='var(--ink)'
          strokeWidth='5'
        />
        <rect x='196' y='56' width='11' height='30' rx='5' fill='var(--ink)' />
        <rect x='224' y='56' width='11' height='30' rx='5' fill='var(--ink)' />
      </g>
    </g>
  )
}

// ---- Nord Stage 4 ----------------------------------------------------------

export const NORD = { w: 144, h: 132 }

/**
 * Its organ's nine drawbars, in the colours every drawbar organ uses (two
 * brown, here red; then white for the octaves and black for the rest). They
 * stand for the partials of one note, and music.ts plays them that way.
 */
export const DRAWBARS: readonly (readonly [length: number, ink: string])[] = [
  [70, 'red'],
  [54, 'red'],
  [84, 'white'],
  [84, 'white'],
  [46, 'ink'],
  [72, 'white'],
  [30, 'ink'],
  [22, 'ink'],
  [58, 'white']
]

export function Nord() {
  return (
    <g>
      {/* Pushed in, they go behind the panel and don't come out the top. */}
      <clipPath id='nord-below'>
        <rect x='-10' y='10' width='170' height='150' />
      </clipPath>
      <g clipPath='url(#nord-below)'>
        {DRAWBARS.map(([length, ink], i) => (
          <g key={i} data-n={i}>
            <rect
              x={i * 15.5 + 7}
              y='10'
              width='5'
              height={r2(14 + length)}
              fill='var(--ink)'
            />
            <rect
              x={i * 15.5 + 3}
              y={r2(24 + length)}
              width='13'
              height='22'
              fill={`var(--${ink})`}
            />
          </g>
        ))}
      </g>
      <rect width='144' height='30' fill='var(--red)' />
      <path
        d='M12 9V21M20 9V21M28 9V21M36 9V21'
        stroke='var(--white)'
        strokeWidth='3'
      />
      {[62, 88, 114].map((cx) => (
        <circle key={cx} cx={cx} cy='15' r='8' fill='var(--key)' />
      ))}
      <path
        d='M62 15V8M88 15L94 11M114 15L108 10'
        stroke='var(--white)'
        strokeWidth='3'
      />
    </g>
  )
}

// ---- EP-133 K.O. II --------------------------------------------------------

export const KOII = { w: 120, h: 138 }

/** Its keys by row: the four groups, the pads, and the pair on the right. */
const KEYS = [
  ['ground', 'key', 'key', 'key', 'red'],
  ['ground', 'key', 'key', 'key', 'key'],
  ['ground', 'key', 'key', 'key', 'ground'],
  ['ground', 'key', 'key', 'key', 'red']
]

/** The sampler, seen from above: display, then pads. */
export function Koii() {
  return (
    <g>
      <rect width='120' height='138' fill='var(--white)' />
      <rect width='120' height='36' fill='var(--ink)' />
      <path
        d='M20 10L17.5 26M36 10L33.5 26M52 10L49.5 26'
        stroke='var(--knock)'
        strokeWidth='4.5'
      />
      <circle
        cx='92'
        cy='18'
        r='9'
        fill='none'
        stroke='var(--red)'
        strokeWidth='6'
        strokeDasharray='10.1 4'
        data-whole='dial'
      />
      {KEYS.flatMap((row, y) =>
        row.map((ink, x) => (
          <rect
            key={`${x}-${y}`}
            data-n={y * 5 + x}
            x={7 + x * 22}
            y={44 + y * 22.5}
            width='18'
            height='18.5'
            fill={`var(--${ink})`}
          />
        ))
      )}
    </g>
  )
}

// ---- Instruments -----------------------------------------------------------

/**
 * This drawing alone is stretched to its box, which reaches from the first
 * string's foot to the last barline, whatever the shape of the window.
 * Strokes keep their weight. The barline itself, with the name set in it, is
 * the stylesheet's.
 */
export const INSTRUMENTS = { w: 100, h: 100 }

/**
 * The path of the nth string, from the topmost held note to the barline, with
 * its middle pulled `bow` units of the sheet out of line. It runs on a little
 * past both ends, which cut it off clean.
 */
export function stringPath(n: number, bow = 0) {
  const count = STRUM.length
  const foot = (100 * n) / count
  const top = 100 - (100 * (n + 1)) / count
  const [dx, dy] = [100 - foot, top - 100]
  // Square to the string, and one unit of the sheet long: the way it shakes.
  // A box this shape is 1.6 units wide for every 4.4 high.
  const length = Math.hypot(dx * 1.6, dy * 4.4)
  const [nx, ny] = [(-dy * 4.4) / 1.6 / length, (dx * 1.6) / 4.4 / length]
  // A curve goes half as far as the point that pulls it.
  const pull = [foot + dx / 2 + 2 * bow * nx, 100 + dy / 2 + 2 * bow * ny]
  return `M${r2(foot - dx * 0.06)} ${r2(100 - dy * 0.06)}L${r2(foot)} 100Q${r2(pull[0]!)} ${r2(pull[1]!)} 100 ${r2(top)}L${r2(100 + dx * 0.06)} ${r2(top + dy * 0.06)}`
}

/**
 * Straight lines that together draw a curve, as in Xenakis's drawings for his
 * string glissandi. The heavy ones are the bass. The upright sheet turns the
 * whole drawing on its side.
 */
export function Instruments() {
  return (
    <g fill='none' stroke='var(--ink)' clipPath='url(#strings-end)'>
      <clipPath id='strings-end'>
        <rect x='-20' width='140' height='100' />
      </clipPath>
      {STRUM.map((_, i) => (
        <path
          key={i}
          data-n={i}
          d={stringPath(i)}
          vectorEffect='non-scaling-stroke'
          style={{
            strokeWidth: `calc(var(--u) * ${r2(5 - (3.7 * i) / (STRUM.length - 1))})`
          }}
        />
      ))}
    </g>
  )
}
