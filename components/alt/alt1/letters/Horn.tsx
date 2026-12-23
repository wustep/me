import * as React from 'react'

import type { ToyProps } from '../engine/toy'
import { isStill, move, Spring, useLoop } from '../engine/loop'
import { horn } from '../engine/sound'
import { r2 } from '../skeleton'

/**
 * S, for Instruments: one length of brass tubing, folded three times so the
 * bundle is as wide as a stem, and bent into an S.
 *
 * Follow it from the mouthpiece at the lower left: up the S, round the slide
 * at the top, back down, round the small bend under the mouthpiece, and up
 * again to the bell. The light that runs through it on a press takes that
 * route.
 */

// ---- geometry ---------------------------------------------------------------

/** Centres of the two bowls, and the radius of the middle run of tube. */
const TOP = { x: 160, y: 160 }
const LOW = { x: 140, y: 380 }
const R = 110
/** Normal of the line the tubes cross on, from one bowl to the other. */
const N = { x: -0.180_23, y: 0.983_62 }
/** How far the outer runs sit from the middle one. */
const PITCH = 35

const onTop = (a: number) => `${r2(TOP.x + a * N.x)} ${r2(TOP.y + a * N.y)}`
const onLow = (b: number) => `${r2(LOW.x - b * N.x)} ${r2(LOW.y - b * N.y)}`

/** The S from the top of its upper bowl to the foot of its lower one. */
function down(offset: number) {
  const a = R + offset
  const b = R - offset
  return `A${a} ${a} 0 0 0 ${onTop(a)}L${onLow(b)}A${b} ${b} 0 0 1 ${LOW.x} ${LOW.y + b}`
}

/** The same run, walked back up. */
function up(offset: number) {
  const a = R + offset
  const b = R - offset
  return `A${b} ${b} 0 0 0 ${onLow(b)}L${onTop(a)}A${a} ${a} 0 0 1 ${TOP.x} ${TOP.y - a}`
}

/** Where the slide at the top and the bend at the foot turn back. */
const SLIDE = 188
const BEND = 47

const TUBE =
  `M74 455H${LOW.x}${up(PITCH)}` +
  `H${SLIDE}A${PITCH} ${PITCH} 0 0 1 ${SLIDE} 85H${TOP.x}${down(-PITCH)}` +
  `H${BEND}A17.5 17.5 0 0 1 ${BEND} 490H${LOW.x}${up(0)}H182`

/** The last run, from the bend at the foot to the bell, the way a note goes. */
const RUN = `M60 490H${LOW.x}${up(0)}H190`
/** Just past its end (it is 781 long), where nothing of a swelling shows. */
const RUN_END = 790
/** The swelling a note sends along it: its length, and where it sets out. */
const PUFF = { size: 34, from: 376 }
/** A bigger one for the roll call, that comes all the way round the S. */
const BIG_PUFF = { size: 84, from: -100 }
/** How fast they go, in units a second. */
const AIR = 2100

/** Fills the seams between the three runs. */
const BUNDLE = `M${SLIDE} 50H${TOP.x}${down(0)}H92`

const BELL =
  'M172 34.5H186C236 33.500 269 21 286 -14.500V114.500C269 79 236 66.5 186 65.5H172Z'
const BELL_SHADE =
  'M172 57H188C234 58.500 268 72 286 104V114.500C269 79 236 66.5 186 65.5H172Z'
const BELL_LIGHT =
  'M172 39H188C238 37.500 268 26 285.500 -7L288 -2C271 31 240 43.500 188 45H172Z'

const VALVES = [108, 150, 192]
const TRAVEL = 24

// ---- playing ----------------------------------------------------------------

/**
 * A pentatonic walk in concert C. On a B-flat trumpet every one of its notes
 * needs a valve, so a press always moves something; these are the fingerings.
 */
const TUNE = [67, 69, 72, 74, 72, 69, 67, 64, 62, 60, 62, 64]
const FINGERING: Record<number, readonly number[]> = {
  60: [0, 2],
  62: [0, 1],
  64: [1],
  67: [0, 1],
  69: [1],
  72: [0],
  74: [0, 1]
}

// ---- drawing ----------------------------------------------------------------

function Tube({ d }: { d: string }) {
  return (
    <g fill='none' strokeLinejoin='round'>
      <path d={d} stroke='var(--brass-deep)' strokeWidth={35} />
      <path d={d} stroke='var(--brass-dark)' strokeWidth={30} />
      <path
        d={d}
        stroke='var(--brass)'
        strokeWidth={22.5}
        transform='translate(-2.6 -2.6)'
      />
      <path
        d={d}
        stroke='var(--brass-light)'
        strokeWidth={6}
        transform='translate(-5.8 -5.8)'
      />
    </g>
  )
}

/** An upright metal cylinder, lit from the left. */
function Barrel({
  x,
  y,
  w,
  h,
  r = 0,
  metal
}: {
  x: number
  y: number
  w: number
  h: number
  r?: number
  metal: 'brass' | 'silver'
}) {
  const right = x + w
  const s = x + w * 0.68
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx={r} fill={`var(--${metal})`} />
      <path
        d={`M${s} ${y}H${right - r}a${r} ${r} 0 0 1 ${r} ${r}V${y + h - r}a${r} ${r} 0 0 1 ${-r} ${r}H${s}Z`}
        fill={`var(--${metal}-dark)`}
      />
      <rect
        x={x + w * 0.17}
        y={y}
        width={w * 0.17}
        height={h}
        fill={`var(--${metal}-light)`}
      />
    </>
  )
}

/** A ring round a level run of tube. */
function Ferrule({ x, y, w = 9 }: { x: number; y: number; w?: number }) {
  return (
    <g transform={`translate(${x} ${y - 18.5})`}>
      <rect width={w} height={37} rx={2.5} fill='var(--silver)' />
      <path
        d={`M0 26H${w}V34.5a2.5 2.5 0 0 1 -2.500 2.500H2.500A2.5 2.5 0 0 1 0 34.5Z`}
        fill='var(--silver-dark)'
      />
      <rect y={7} width={w} height={6} fill='var(--silver-light)' />
    </g>
  )
}

export function Horn({ ref }: ToyProps) {
  const valves = React.useRef<(SVGGElement | null)[]>([])
  const bell = React.useRef<SVGGElement>(null)
  const breath = React.useRef<SVGGElement>(null)
  const waves = React.useRef<(SVGPathElement | null)[]>([])

  const [s] = React.useState(() => ({
    valves: VALVES.map(() => new Spring(0, 900, 42)),
    swell: new Spring(0, 520, 15),
    /** Seconds since the breath went in, or -1. */
    blown: -1,
    out: false,
    /** Seconds since its name was called, or -1. */
    call: -1,
    note: 0,
    stop: () => {},
    held: false,
    loud: false
  }))

  const wake = useLoop((dt) => {
    let busy = false
    if (s.call >= 0) {
      s.call += dt
      busy = true
      // The valves go right down in turn, as a player checks them.
      for (const [i, spring] of s.valves.entries()) {
        const since = s.call - i * 0.09
        spring.to = since > 0 && since < 0.2 ? TRAVEL : 0
      }
      if (s.call > 0.5) s.call = -1
    }
    for (const [i, spring] of s.valves.entries()) {
      busy = spring.step(dt) || busy
      move(valves.current[i], `translate(0 ${r2(spring.x)})`)
    }
    busy = s.swell.step(dt) || busy
    const k = s.swell.x / 100
    move(
      bell.current,
      `translate(186 50) scale(${r2(1 + k * 0.05)} ${r2(1 + k * 0.1)}) translate(-186 -50)`
    )

    if (s.blown >= 0) {
      s.blown += dt
      // A swelling runs through the pipe…
      const { size, from } = s.loud ? PUFF : BIG_PUFF
      const at = from + s.blown * AIR
      breath.current?.setAttribute('stroke-dasharray', `${size} 2000`)
      breath.current?.setAttribute(
        'stroke-dashoffset',
        `${r2(-Math.min(at, RUN_END))}`
      )
      if (at > RUN_END && !s.out) {
        s.out = true
        s.swell.v += s.loud ? 900 : 8500
      }
      // …and leaves the bell as three rings, when there is a note to hear.
      for (const [i, wave] of waves.current.entries()) {
        const t = (s.blown - 0.18 - i * 0.1) / 0.4
        const on = s.loud && t > 0 && t < 1
        wave?.setAttribute('opacity', on ? `${r2(1 - t * t)}` : '0')
        if (on)
          move(
            wave,
            `translate(${r2(4 + t * 34)} 0) scale(${r2(0.7 + t * 0.5)})`
          )
      }
      if (s.blown > 0.85) s.blown = -1
      busy = true
    }
    return busy
  })

  React.useImperativeHandle(ref, () => {
    const set = (down: readonly number[], depth = TRAVEL) => {
      for (const [i, spring] of s.valves.entries())
        spring.to = down.includes(i) ? depth : 0
      wake()
    }
    const nearest = (x: number) =>
      VALVES.reduce(
        (best, v, i) =>
          Math.abs(v - x) < Math.abs(VALVES[best]! - x) ? i : best,
        0
      )
    const release = () => {
      if (!s.held) return
      s.held = false
      s.stop()
      s.swell.to = 0
      set([])
    }
    return {
      notice(at) {
        if (!s.held) set([at ? nearest(at.x) : 1], 9)
      },
      leave() {
        release()
        set([])
      },
      press() {
        s.stop()
        const midi = TUNE[s.note % TUNE.length]!
        s.note++
        s.held = true
        s.loud = true
        s.call = -1
        s.stop = horn(midi)
        s.blown = isStill() ? -1 : 0
        s.out = false
        s.swell.to = 60
        set(FINGERING[midi]!)
      },
      release,
      answer() {
        s.loud = false
        s.out = false
        s.blown = 0
        s.call = 0
        wake()
      }
    }
  }, [s, wake])

  React.useEffect(() => () => s.stop(), [s])

  return (
    <>
      <path
        d={BUNDLE}
        fill='none'
        stroke='var(--brass-deep)'
        strokeWidth={102}
      />
      <Tube d={TUBE} />
      <g
        ref={breath}
        fill='none'
        strokeLinecap='round'
        strokeDasharray={`${PUFF.size} 2000`}
        strokeDashoffset={PUFF.size + 6}
      >
        <path d={RUN} stroke='var(--brass-deep)' strokeWidth={46} />
        <path d={RUN} stroke='var(--brass)' strokeWidth={39} />
        <path
          d={RUN}
          stroke='#fffbe6'
          strokeWidth={13}
          transform='translate(-5 -5)'
        />
      </g>

      <Ferrule x={150} y={15} />
      <Ferrule x={150} y={85} />
      <Ferrule x={112} y={490} />
      <Ferrule x={112} y={525} />

      {/* The bell comes forward over the slide it passes through. */}
      <g ref={bell}>
        <path
          d={BELL}
          fill='var(--brass-deep)'
          stroke='var(--brass-deep)'
          strokeWidth={5}
          strokeLinejoin='round'
        />
        <path d={BELL} fill='var(--brass)' />
        <path d={BELL_SHADE} fill='var(--brass-dark)' />
        <path d={BELL_LIGHT} fill='var(--brass-light)' />
        <ellipse cx={287} cy={50} rx={13} ry={69} fill='var(--brass-deep)' />
        <ellipse cx={286} cy={50} rx={12} ry={67} fill='var(--brass-light)' />
        <ellipse cx={287.5} cy={50} rx={8.5} ry={60} fill='var(--brass-deep)' />
        <path
          d='M287.500 110A8.500 60 0 0 0 296 50A8.500 60 0 0 0 293 18A14 60 0 0 1 287.500 110Z'
          fill='var(--brass-dark)'
        />
        <Ferrule x={172} y={50} w={10} />
      </g>

      {/* Mouthpiece. */}
      <g>
        <path
          d='M76 441.500L46 447.500C32 449 22 444 15 435.500Q12 432 8 432Q0 432 0 442V468Q0 478 8 478Q12 478 15 474.500C22 466 32 461 46 462.500L76 468.500Z'
          fill='var(--silver)'
        />
        <path
          d='M76 460L46 456.500C30 455.500 18 460 11 467Q6 471 0 467V468Q0 478 8 478Q12 478 15 474.500C22 466 32 461 46 462.500L76 468.500Z'
          fill='var(--silver-dark)'
        />
        <path
          d='M4 440Q6 436.500 9 438.500C18 448 30 453.500 46 452L70 448'
          fill='none'
          stroke='var(--silver-light)'
          strokeWidth={4.5}
          strokeLinecap='round'
        />
        <Ferrule x={70} y={455} w={12} />
      </g>

      {VALVES.map((x, i) => (
        <g key={x}>
          <g
            ref={(node) => {
              valves.current[i] = node
            }}
          >
            <Barrel x={x - 4.5} y={164} w={9} h={40} metal='silver' />
            <rect
              x={x - 16}
              y={150}
              width={32}
              height={14}
              rx={5.5}
              fill='var(--silver-dark)'
            />
            <rect
              x={x - 16}
              y={148}
              width={32}
              height={11}
              rx={5.5}
              fill='#fff'
            />
          </g>
          <rect
            x={x - 19}
            y={200}
            width={38}
            height={142}
            fill='var(--brass-deep)'
          />
          <Barrel x={x - 17} y={200} w={34} h={142} metal='brass' />
          <Barrel x={x - 19.5} y={190} w={39} h={17} r={3.5} metal='silver' />
          <Barrel x={x - 19.5} y={336} w={39} h={19} r={3.5} metal='silver' />
          <rect
            x={x - 19.5}
            y={343}
            width={39}
            height={2.5}
            fill='var(--silver-deep)'
          />
        </g>
      ))}

      <g
        transform='translate(300 50)'
        fill='none'
        stroke='var(--text)'
        strokeWidth={6.5}
        strokeLinecap='round'
      >
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            ref={(node) => {
              waves.current[i] = node
            }}
            d='M0 -52Q22 0 0 52'
            opacity={0}
          />
        ))}
      </g>
    </>
  )
}
