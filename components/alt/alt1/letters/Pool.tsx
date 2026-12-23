import * as React from 'react'

import type { ToyProps } from '../engine/toy'
import { isStill, move, Spring, useLoop } from '../engine/loop'
import { plop } from '../engine/sound'
import { clamp, r2 } from '../skeleton'

/**
 * W, for Splash Panic!: one bent glass tube of pool water with the mint bunny
 * afloat in the near end. The two ends are one body of water, so a balloon
 * dropped in at the right pushes the bunny up at the left.
 */

/** Runs past the cap line at both ends, where the glass is cut level. */
const W_PATH = 'M34.240 -40L165 496L240 188L315 496L445.760 -40'
const LEVEL = 92
/** Centre of each open arm at a height. */
const near = (y: number) => 44 + 0.243_95 * y
const far = (y: number) => 436 - 0.243_95 * y
const HALF = 39
/** The glass is cut here, and how far its rounds and the water's dip. */
const TOP = 9
const DIP = 9

/** What is below the water's front edge, in one arm's half of the letter. */
const under = (x: number, y: number, from: number, to: number) =>
  `M${from} ${r2(y)}H${r2(x - HALF)}A${HALF} ${DIP} 0 0 0 ${r2(x + HALF)} ${r2(y)}H${to}V580H${from}Z`
/**
 * And in both. It has to be one path: given two shapes to clip with, Safari
 * crops strokes to their centre lines.
 */
const waterline = (yNear: number, yFar: number) =>
  under(near(yNear), yNear, -20, 240) + under(far(yFar), yFar, 240, 500)

const GRAVITY = 3000
const BALLOONS = 3

/** Sizes of the drops a balloon throws up, left to right. */
const DROPS = [5, 8, 4, 6.5, 9, 5, 7.5, 4.5, 8.5, 6, 4, 9, 5.5, 7, 4.5, 6]
const drop = (r: number) =>
  `M0 ${r2(-1.8 * r)}C${r2(0.35 * r)} ${-r} ${r} ${r2(-0.5 * r)} ${r} 0A${r} ${r} 0 0 1 ${-r} 0C${-r} ${r2(-0.5 * r)} ${r2(-0.35 * r)} ${-r} 0 ${r2(-1.8 * r)}Z`

/** Where the bubbles hang, and how big they are. */
const BUBBLES: [number, number, number][] = [
  [104, 214, 6],
  [118, 236, 3.5],
  [147, 396, 5],
  [206, 356, 4],
  [262, 262, 6.5],
  [276, 290, 3.5],
  [340, 372, 5],
  [368, 230, 4]
]

function Bunny() {
  const ink = 'var(--splash-ink)'
  return (
    <g stroke={ink} strokeWidth={5} strokeLinejoin='round'>
      {[-1, 1].map((side) => (
        <g key={side} transform={`rotate(${side * 8.6} ${side * 14} -46)`}>
          <ellipse cx={side * 14} cy={-46} rx={8} ry={20} fill='#86e7b8' />
          <ellipse
            cx={side * 14}
            cy={-44}
            rx={4}
            ry={12}
            fill='#eafff3'
            stroke='none'
          />
        </g>
      ))}
      <path
        d='M0,-34 C26,-34 34,-14 34,4 C34,26 20,34 0,34 C-20,34 -34,26 -34,4 C-34,-14 -26,-34 0,-34 Z'
        fill='#86e7b8'
      />
      <ellipse cy={12} rx={18} ry={16} fill='#eafff3' stroke='none' />
      <g stroke='none'>
        <circle cx={-10} cy={-8} r={4.5} fill={ink} />
        <circle cx={10} cy={-8} r={4.5} fill={ink} />
        <circle cx={-8.5} cy={-9.5} r={1.6} fill='#fff' />
        <circle cx={11.5} cy={-9.5} r={1.6} fill='#fff' />
        <ellipse cx={-19} rx={5} ry={3} fill='#ff788c' opacity={0.4} />
        <ellipse cx={19} rx={5} ry={3} fill='#ff788c' opacity={0.4} />
      </g>
      <path
        d='M4.450 4.270A5 5 0 0 1 -4.450 4.270'
        fill='none'
        strokeWidth={3}
        strokeLinecap='round'
      />
    </g>
  )
}

function Balloon() {
  const ink = 'var(--splash-ink)'
  return (
    <g stroke={ink} strokeWidth={5} strokeLinejoin='round'>
      <path d='M-6 -36L0 -28L7 -36Q0 -40 -6 -36Z' fill='#2f7fd6' />
      <path
        d='M0 -29C17 -29 29 -14 29 4C29 21 17 32 0 32C-17 32 -29 21 -29 4C-29 -14 -17 -29 0 -29Z'
        fill='#5db8f7'
      />
      <path
        d='M24 -6C31 12 16 29 -3 29.500C-12 29.500 -20 25 -24 18C-8 26 20 18 24 -6Z'
        fill='#2f7fd6'
        stroke='none'
      />
      <ellipse
        cx={-12}
        cy={-9}
        rx={5}
        ry={8}
        fill='#fff'
        stroke='none'
        transform='rotate(24 -12 -9)'
      />
    </g>
  )
}

export function Pool({ ref }: ToyProps) {
  const cut = React.useRef<SVGPathElement>(null)
  const surfaces = React.useRef<(SVGGElement | null)[]>([])
  const bunny = React.useRef<SVGGElement>(null)
  const balloons = React.useRef<(SVGGElement | null)[]>([])
  const drops = React.useRef<(SVGPathElement | null)[]>([])
  const bubbles = React.useRef<(SVGCircleElement | null)[]>([])

  const [s] = React.useState(() => ({
    /** How far the near arm stands above its level; the far arm mirrors it. */
    slosh: new Spring(0, 74, 1.9, 0.4),
    tilt: new Spring(0, 120, 7, 0.1),
    /** Extra drag on the water, so that the roll call soon ends. */
    drag: 0,
    balloons: Array.from({ length: BALLOONS }, () => ({
      on: false,
      y: 0,
      v: 0,
      age: 0
    })),
    drops: DROPS.map(() => ({ on: false, x: 0, y: 0, vx: 0, vy: 0 })),
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    fizz: 0,
    lastX: -1
  }))

  const wake = useLoop((dt) => {
    s.slosh.v *= Math.exp(-dt * s.drag)
    let busy = s.slosh.step(dt)
    // Neither end can spill over or run dry.
    s.slosh.x = clamp(s.slosh.x, -78, 78)
    busy = s.tilt.step(dt) || busy
    const yNear = LEVEL - s.slosh.x
    const yFar = LEVEL + s.slosh.x * 0.8

    for (const [i, ball] of s.balloons.entries()) {
      if (!ball.on) continue
      busy = true
      ball.age += dt
      ball.v += GRAVITY * dt
      ball.y += ball.v * dt
      const grown = Math.min(1, ball.age / 0.09)
      move(
        balloons.current[i],
        `translate(${r2(far(Math.max(0, ball.y)))} ${r2(ball.y)}) scale(${r2(grown)})`
      )
      if (ball.y < yFar - 14) continue
      ball.on = false
      move(balloons.current[i], 'scale(0)')
      s.slosh.v += 430
      s.tilt.v += 230
      s.fizz = 1
      plop(1)
      plop(0.7, 0.07)
      for (const [n, one] of s.drops.entries()) {
        if (one.on && one.y < 260) continue
        const out = (n / (DROPS.length - 1)) * 2 - 1
        const odd = ((n * 7) % 5) / 4
        one.on = true
        one.x = far(yFar) + out * 26
        one.y = yFar - 10 - odd * 34
        one.vx = out * 250 + (odd - 0.5) * 60
        one.vy = -560 - odd * 330 + Math.abs(out) * 190
      }
    }

    for (const [i, one] of s.drops.entries()) {
      if (!one.on) continue
      busy = true
      one.vy += GRAVITY * 0.55 * dt
      one.x += one.vx * dt
      one.y += one.vy * dt
      const size = clamp((556 - one.y) / 60, 0, 1)
      if (size === 0) one.on = false
      const heading = (Math.atan2(one.vy, one.vx) * 180) / Math.PI - 90
      move(
        drops.current[i],
        `translate(${r2(one.x)} ${r2(one.y)}) rotate(${r2(heading)}) scale(${r2(size)})`
      )
    }

    if (s.fizz > 0) {
      s.fizz = Math.max(0, s.fizz - dt * 0.55)
      busy = true
      for (const [i, [x, y]] of BUBBLES.entries()) {
        // Each slips up its arm, goes, and comes back up from below.
        const t = clamp((1 - s.fizz) * 1.5 - i * 0.05, 0, 1)
        const rise = (t < 0.5 ? t : t - 1) * 130
        const slant = x < 165 || (x > 240 && x < 315) ? 0.243_95 : -0.243_95
        const node = bubbles.current[i]
        node?.setAttribute('cx', `${r2(x - rise * slant)}`)
        node?.setAttribute('cy', `${r2(y - rise)}`)
        node?.setAttribute('opacity', t > 0.4 && t < 0.6 ? '0' : '1')
      }
    }

    cut.current?.setAttribute('d', waterline(yNear, yFar))
    for (const [i, y] of [yNear, yFar].entries()) {
      const x = i ? far(y) : near(y)
      const lean = clamp((i ? 1 : -1) * s.slosh.v * 0.018, -7, 7)
      move(
        surfaces.current[i],
        `translate(${r2(x)} ${r2(y)}) rotate(${r2(lean)})`
      )
    }
    move(
      bunny.current,
      `translate(${r2(near(yNear - 18))} ${r2(yNear - 18)}) rotate(${r2(s.tilt.x)}) scale(0.92)`
    )
    return busy
  })

  React.useImperativeHandle(
    ref,
    () => ({
      notice(at) {
        // Passing a hand along it sets the water rocking.
        const x = at?.x ?? 240
        const by = s.lastX < 0 ? 26 : clamp((x - s.lastX) * 0.5, -26, 26)
        s.lastX = x
        if (Math.abs(s.slosh.v) < 90) {
          s.drag = 0
          s.slosh.v += by
          s.tilt.v += by * 0.9
        }
        wake()
      },
      leave() {
        s.lastX = -1
      },
      press() {
        if (isStill()) {
          // No fall and no splash: the water is up, and then it is not.
          clearTimeout(s.timer)
          s.slosh.to = 54
          s.timer = setTimeout(() => {
            s.slosh.to = 0
            wake()
          }, 900)
          plop(1)
          wake()
          return
        }
        const ball = s.balloons.find(({ on }) => !on)
        if (!ball) return
        s.drag = 0
        ball.on = true
        ball.y = -86
        ball.v = 240
        ball.age = 0
        wake()
      },
      release() {},
      answer() {
        s.drag = 6.5
        s.slosh.v += 1250
        s.tilt.v += 300
        wake()
      }
    }),
    [s, wake]
  )

  React.useEffect(() => () => clearTimeout(s.timer), [s])

  return (
    <>
      <clipPath id='nl-w-glass'>
        <rect x={-20} y={TOP} width={520} height={560} />
      </clipPath>
      <clipPath id='nl-w-water'>
        <path ref={cut} d={waterline(LEVEL, LEVEL)} />
      </clipPath>

      <g clipPath='url(#nl-w-glass)' fill='none' strokeLinejoin='round'>
        <path d={W_PATH} stroke='var(--glass-edge)' strokeWidth={90} />
        <path d={W_PATH} stroke='var(--ground)' strokeWidth={76} />
        <path d={W_PATH} stroke='var(--glass-back)' strokeWidth={76} />
      </g>
      {[near(TOP), far(TOP)].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={TOP} rx={43.3} ry={6} fill='var(--ground)' />
          <ellipse
            cx={x}
            cy={TOP}
            rx={43.3}
            ry={6}
            fill='var(--glass-back)'
            stroke='var(--glass-edge)'
            strokeWidth={6}
          />
        </g>
      ))}

      <Water />
      {[near(LEVEL), far(LEVEL)].map((x, i) => (
        <g
          key={i}
          ref={(node) => {
            surfaces.current[i] = node
          }}
          transform={`translate(${r2(x)} ${LEVEL})`}
        >
          <ellipse rx={HALF} ry={DIP} fill='var(--water-light)' />
          <ellipse cy={-1} rx={HALF - 7} ry={5} fill='var(--water-pale)' />
        </g>
      ))}
      <g
        ref={bunny}
        transform={`translate(${r2(near(LEVEL - 18))} ${LEVEL - 18}) scale(0.92)`}
      >
        <Bunny />
      </g>
      {/* The same water again, thinner, so the bunny is in it. */}
      <g opacity={0.66}>
        <Water />
      </g>
      <g clipPath='url(#nl-w-water)' fill='var(--water-pale)'>
        {BUBBLES.map(([x, y, r], i) => (
          <circle
            key={i}
            ref={(node) => {
              bubbles.current[i] = node
            }}
            cx={x}
            cy={y}
            r={r}
          />
        ))}
      </g>
      <path
        d='M23.500 36L46 128M50.500 146L54 160M414 36L402 86'
        fill='none'
        stroke='var(--glass-shine)'
        strokeWidth={7}
        strokeLinecap='round'
      />

      {s.balloons.map((_, i) => (
        <g
          key={i}
          ref={(node) => {
            balloons.current[i] = node
          }}
          transform='scale(0)'
        >
          <Balloon />
        </g>
      ))}
      {DROPS.map((r, i) => (
        <path
          key={i}
          ref={(node) => {
            drops.current[i] = node
          }}
          d={drop(r)}
          transform='scale(0)'
          fill='var(--water-light)'
          stroke='var(--water-dark)'
          strokeWidth={3}
          strokeLinejoin='round'
        />
      ))}
    </>
  )
}

function Water() {
  return (
    <g clipPath='url(#nl-w-water)' fill='none' strokeLinejoin='round'>
      <path d={W_PATH} stroke='var(--water-dark)' strokeWidth={76} />
      <path
        d={W_PATH}
        stroke='var(--water)'
        strokeWidth={62}
        transform='translate(-5 -4)'
      />
    </g>
  )
}
