import * as React from 'react'

import type { ToyProps } from '../engine/toy'
import { isStill, move, Spring, useLoop } from '../engine/loop'
import { knock } from '../engine/sound'
import { clamp, lerp, r2 } from '../skeleton'

/**
 * T, for Contraptions: a T-shaped case with a machine running in it, in the
 * app's own hand: one ink line, flat colour, spiral portals, a big red gear,
 * its hot-air balloon and its orange ball.
 *
 * The balloon lifts a ball up the stem and bumps it out onto the belt, the
 * belt feeds it to the portal at the end of the bar, and the portal in the
 * foot tosses it back into the basket. This is the letter that never stops.
 * More balls only make the balloon work harder.
 */

const LINE = 9
const BALL = 15

/** The top of the belt, and where a ball rides on it. */
const BELT = 64
const RIDE = BELT - 3.5 - BALL
const MOUTH = { x: 32, y: 35.5, rx: 18, ry: 25.5 }
const FOOT = { x: 150, y: 487, rx: 31, ry: 37 }
const GEAR = { x: 249, y: 50, r: 25 }

/** The balloon's centre at the foot of its climb and at the top. */
const LOW = 341
const HIGH = 49
/** From there down to a ball sitting in the basket. */
const SEAT = 60
/** Where it hangs when the page arrives. */
const REST = 206

const COLORS = ['orange', 'yellow', 'red', 'blue', 'green', 'orange'] as const
const MOST = COLORS.length

type Place = { x: number; y: number }
type Ball = {
  slot: number
  doing: 'wait' | 'load' | 'ride' | 'hop' | 'belt'
  /** How far through a toss or a hop, or the seconds it still has to wait. */
  t: number
  from: Place
  to: Place
  /** How high it hops. */
  arc: number
  spin: number
} & Place

const smooth = (t: number) => t * t * (3 - 2 * t)

// ---- drawing ----------------------------------------------------------------

const ink = {
  stroke: 'var(--machine-ink)',
  strokeWidth: LINE,
  strokeLinecap: 'round',
  strokeLinejoin: 'round'
} as const

/** In towards the middle, as one smooth line through a few dozen points. */
function spiral(radius: number, turns: number) {
  const steps = 40
  const at = (j: number) => {
    const f = j / steps
    const a = f * Math.PI * 2 * turns
    const r = radius * (1 - f * 0.94)
    return [Math.cos(a) * r, Math.sin(a) * r] as const
  }
  let d = `M${r2(radius)} 0`
  for (let j = 1; j < steps; j++) {
    const [x, y] = at(j)
    const [nextX, nextY] = at(j + 1)
    d += `Q${r2(x)} ${r2(y)} ${r2((x + nextX) / 2)} ${r2((y + nextY) / 2)}`
  }
  return d
}

function Portal({
  x,
  y,
  rx,
  ry,
  line,
  turns,
  turn,
  flash
}: {
  x: number
  y: number
  rx: number
  ry: number
  line: number
  turns: number
  turn: React.Ref<SVGGElement>
  flash: React.Ref<SVGEllipseElement>
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse rx={rx} ry={ry} fill='var(--m-blue)' />
      <g transform={`scale(1 ${r2(ry / rx)})`}>
        <g ref={turn}>
          <path
            d={spiral(rx, turns)}
            fill='none'
            {...ink}
            strokeWidth={r2(line * 0.64)}
          />
        </g>
      </g>
      <ellipse
        ref={flash}
        rx={rx}
        ry={ry}
        fill='var(--machine-paper)'
        opacity={0}
      />
      <ellipse rx={rx} ry={ry} fill='none' {...ink} strokeWidth={line} />
    </g>
  )
}

const TEETH = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2)
const SPOKES = [0.35, 0.35 + (Math.PI * 2) / 3, 0.35 + (Math.PI * 4) / 3]
const ray = (a: number, from: number, to: number) =>
  `M${r2(Math.cos(a) * from)} ${r2(Math.sin(a) * from)}L${r2(Math.cos(a) * to)} ${r2(Math.sin(a) * to)}`

const LOOP = `M27 ${BELT}H95A9.500 9.500 0 0 1 95 ${BELT + 19}H27A9.500 9.500 0 0 1 27 ${BELT}Z`

export function Machine({ ref, onScreen }: ToyProps) {
  const balls = React.useRef<(SVGGElement | null)[]>([])
  const marks = React.useRef<(SVGGElement | null)[]>([])
  const tossed = React.useRef<SVGCircleElement>(null)
  const cleats = React.useRef<SVGPathElement>(null)
  const turns = React.useRef<(SVGGElement | null)[]>([])
  const flashes = React.useRef<(SVGEllipseElement | null)[]>([])
  const gear = React.useRef<SVGGElement>(null)
  const balloon = React.useRef<SVGGElement>(null)
  const envelope = React.useRef<SVGGElement>(null)
  const basket = React.useRef<SVGGElement>(null)
  const visible = React.useRef(onScreen)

  const [s] = React.useState(() => {
    const first: Ball = {
      slot: 0,
      doing: 'ride',
      t: 0,
      x: 150,
      y: REST + SEAT,
      from: { x: 0, y: 0 },
      to: { x: 0, y: 0 },
      arc: 0,
      spin: 0
    }
    return {
      balls: [first],
      lift: {
        doing: 'rise' as 'load' | 'rise' | 'sink',
        t: 0.475,
        y: REST,
        cargo: first as Ball | undefined
      },
      drain: false,
      clock: 0,
      belt: 0,
      turn: 0,
      pace: new Spring(1, 60, 14),
      squash: new Spring(0, 420, 13),
      flash: [0, 0]
    }
  })

  const draw = () => {
    const sway = `translate(150 ${r2(s.lift.y)}) rotate(${r2(Math.sin(s.clock * 2.1) * 1.6)} 0 -30)`
    move(balloon.current, sway)
    move(basket.current, sway)
    const q = clamp(s.squash.x / 100, -0.2, 0.3)
    move(
      envelope.current,
      `translate(0 -34) scale(${r2(1 + q * 0.5)} ${r2(1 - q)}) translate(0 34)`
    )
    let front: Ball | undefined
    for (const ball of s.balls) {
      let size = 1
      if (ball.doing === 'wait') size = 0
      else if (ball.doing === 'load') {
        size = clamp(ball.t * 3.4, 0, 1)
        if (ball.t < 0.62) front = ball
      } else if (ball.doing === 'belt')
        size = clamp((ball.x - MOUTH.x - 1) / 17, 0, 1)
      move(
        balls.current[ball.slot],
        `translate(${r2(ball.x)} ${r2(ball.y)}) scale(${r2(size)})`
      )
      move(
        marks.current[ball.slot],
        `rotate(${r2((ball.spin * 180) / Math.PI)})`
      )
    }
    // On its way up a ball passes in front of the basket, then drops in.
    const node = tossed.current
    if (front) {
      node?.setAttribute('fill', `var(--m-${COLORS[front.slot]!})`)
      move(
        node,
        `translate(${r2(front.x)} ${r2(front.y)}) scale(${r2(clamp(front.t * 3.4, 0, 1))})`
      )
    } else move(node, 'scale(0)')

    cleats.current?.setAttribute('stroke-dashoffset', `${r2(s.belt)}`)
    move(turns.current[0], `rotate(${r2(-s.turn)})`)
    move(turns.current[1], `rotate(${r2(s.turn)})`)
    move(gear.current, `rotate(${r2(s.turn * 0.5)})`)
    for (const [i, flash] of flashes.current.entries())
      flash?.setAttribute('opacity', `${r2(s.flash[i]!)}`)
  }

  const wake = useLoop((dt) => {
    if (!visible.current || isStill()) return false
    s.pace.step(dt)
    s.squash.step(dt)
    const d = dt * s.pace.x
    s.clock += dt
    s.belt = (s.belt + d * 70) % 21
    s.turn = (s.turn + d * 120) % 720
    for (const i of [0, 1]) s.flash[i] = Math.max(0, s.flash[i]! - dt * 5)

    const { lift } = s
    const queue = s.balls.filter((ball) => ball.doing === 'wait')
    const haste = 1 + queue.length * 0.7

    if (lift.doing === 'load') {
      lift.cargo ??= queue.find((ball) => ball.t <= 0)
      const { cargo } = lift
      if (cargo?.doing === 'wait') {
        cargo.doing = 'load'
        cargo.t = 0
        s.flash[1] = 1
      } else if (cargo?.doing === 'ride') {
        lift.doing = 'rise'
        lift.t = 0
      }
    } else {
      lift.t += (d * haste) / (lift.doing === 'rise' ? 1.6 : 1.1)
      const k = smooth(clamp(lift.t, 0, 1))
      lift.y = lift.doing === 'rise' ? lerp(LOW, HIGH, k) : lerp(HIGH, LOW, k)
      if (lift.t >= 1) {
        const { cargo } = lift
        if (lift.doing === 'rise' && cargo) {
          // It bumps the top of the case, and the ball hops out.
          s.squash.v += 520
          cargo.doing = 'hop'
          cargo.t = 0
          cargo.from = { x: 150, y: HIGH + SEAT }
          cargo.to = { x: 88, y: RIDE }
          cargo.arc = 28
          lift.cargo = undefined
        }
        lift.doing = lift.doing === 'rise' ? 'sink' : 'load'
        lift.t = 0
      }
    }

    for (let i = s.balls.length - 1; i >= 0; i--) {
      const ball = s.balls[i]!
      const { x } = ball
      if (ball.doing === 'wait') ball.t -= d
      else if (ball.doing === 'load') {
        ball.t += (d * haste) / 0.55
        const k = clamp(ball.t, 0, 1)
        ball.x = 150 + Math.sin(k * Math.PI) * 9
        ball.y = lerp(FOOT.y, LOW + SEAT, k) - 4 * k * (1 - k) * 62
        if (k === 1) {
          ball.doing = 'ride'
          s.squash.v -= 170
        }
      } else if (ball.doing === 'ride') {
        ball.x = 150 - Math.sin(s.clock * 2.1) * 2.5
        ball.y = lift.y + SEAT
      } else if (ball.doing === 'hop') {
        ball.t += d / 0.5
        const k = clamp(ball.t, 0, 1)
        ball.x = lerp(ball.from.x, ball.to.x, k)
        ball.y = lerp(ball.from.y, ball.to.y, k) - 4 * k * (1 - k) * ball.arc
        if (k === 1) ball.doing = 'belt'
      } else {
        ball.y = RIDE
        ball.x -= 70 * d
        if (ball.x <= MOUTH.x) {
          s.flash[0] = 1
          ball.doing = 'wait'
          ball.t = 0.12
          if (s.drain && s.balls.length > 1) {
            move(balls.current[ball.slot], 'scale(0)')
            s.balls.splice(i, 1)
            if (s.balls.length === 1) s.drain = false
            continue
          }
        }
      }
      ball.spin += (ball.x - x) / BALL
    }
    draw()
    return true
  })

  React.useEffect(() => {
    visible.current = onScreen
    if (onScreen) wake()
  }, [onScreen, wake])

  React.useImperativeHandle(ref, () => ({
    notice() {
      s.pace.to = 1.9
    },
    leave() {
      s.pace.to = 1
    },
    press() {
      if (s.balls.length >= MOST) {
        // Full: let the portal keep all but one.
        s.drain = true
        knock(190, 0.2, 0.09)
        return
      }
      s.drain = false
      knock(420 + s.balls.length * 60, 0.22, 0.07)
      const used = new Set(s.balls.map((ball) => ball.slot))
      const slot = COLORS.findIndex((_, i) => !used.has(i))
      const from = { x: GEAR.x - 8, y: GEAR.y - 4 }
      const to = { x: 92 - ((slot * 7) % 5) * 3, y: RIDE }
      const still = isStill()
      const spot = still ? { x: 66 + slot * 8, y: RIDE } : from
      s.balls.push({
        slot,
        doing: still ? 'belt' : 'hop',
        t: 0,
        ...spot,
        from,
        to,
        arc: 17,
        spin: 0
      })
      if (still) draw()
    },
    release() {},
    answer() {
      // Already running, so it puts on a spurt.
      s.pace.v += 85
      s.squash.v += 900
    }
  }))

  const lifted = `translate(150 ${REST})`
  return (
    <>
      <path
        d='M13.5 4.5H286.5A9 9 0 0 1 295.5 13.5V86.5A9 9 0 0 1 286.5 95.5H195.5V526.5A9 9 0 0 1 186.5 535.5H113.5A9 9 0 0 1 104.5 526.5V95.5H13.5A9 9 0 0 1 4.5 86.5V13.5A9 9 0 0 1 13.5 4.5Z'
        fill='var(--machine-paper)'
        {...ink}
      />
      {/* Height marks up the shaft. */}
      <path
        d='M106 148H122M106 188H115M106 228H122M106 268H115M106 308H122M106 348H115M106 388H122'
        {...ink}
        strokeWidth={5}
      />

      <Portal
        {...MOUTH}
        line={6.5}
        turns={1.5}
        turn={(node) => {
          turns.current[0] = node
        }}
        flash={(node) => {
          flashes.current[0] = node
        }}
      />
      {/* Cleats ride along the top; the belt covers their roots. */}
      <path
        ref={cleats}
        d={`M22 ${BELT - 5}H98`}
        fill='none'
        {...ink}
        strokeWidth={7}
        strokeLinecap='butt'
        strokeDasharray='6 15'
      />
      <path d={LOOP} fill='var(--m-yellow)' {...ink} strokeWidth={7} />
      {[28, 61, 94].map((x) => (
        <circle
          key={x}
          cx={x}
          cy={BELT + 9.5}
          r={4.2}
          fill='var(--machine-ink)'
        />
      ))}
      <Portal
        {...FOOT}
        line={8}
        turns={2.1}
        turn={(node) => {
          turns.current[1] = node
        }}
        flash={(node) => {
          flashes.current[1] = node
        }}
      />

      <g ref={balloon} transform={lifted}>
        <path d='M-19 22L-15 60M19 22L15 60' {...ink} strokeWidth={5} />
        <g ref={envelope}>
          <path
            d='M0 -34C21 -34 32 -20 32 -3C32 14 18 27 12 33H-12C-18 27 -32 14 -32 -3C-32 -20 -21 -34 0 -34Z'
            fill='var(--m-green)'
            {...ink}
            strokeWidth={7}
          />
          <path
            d='M-3 -34C-17 -20 -15 10 -5 33M3 -34C17 -20 15 10 5 33'
            fill='none'
            {...ink}
            strokeWidth={5}
          />
        </g>
      </g>
      {COLORS.map((color, i) => (
        <g
          key={i}
          ref={(node) => {
            balls.current[i] = node
          }}
          transform={i === 0 ? `translate(150 ${REST + SEAT})` : 'scale(0)'}
        >
          <circle
            r={BALL}
            fill={`var(--m-${color})`}
            {...ink}
            strokeWidth={6.5}
          />
          <g
            ref={(node) => {
              marks.current[i] = node
            }}
          >
            <circle cx={5.5} cy={-5.5} r={2.8} fill='var(--machine-ink)' />
          </g>
        </g>
      ))}
      <g ref={basket} transform={lifted}>
        <path
          d='M-20 66H20L15.5 94H-15.5Z'
          fill='var(--m-green)'
          {...ink}
          strokeWidth={7}
        />
        <path d='M-6.5 70V90M6.5 70V90' {...ink} strokeWidth={4.5} />
        <path d='M-21 65H21' {...ink} strokeWidth={8} />
      </g>
      <circle
        ref={tossed}
        r={BALL}
        {...ink}
        strokeWidth={6.5}
        transform='scale(0)'
      />

      <g transform={`translate(${GEAR.x} ${GEAR.y})`}>
        <path d='M0 0V42' {...ink} />
        <g ref={gear}>
          <path
            d={TEETH.map((a) => ray(a, GEAR.r, GEAR.r + 8)).join('')}
            {...ink}
            strokeWidth={7}
          />
          <circle r={GEAR.r} fill='var(--m-red)' {...ink} strokeWidth={7} />
          <path
            d={SPOKES.map((a) => ray(a, 0, GEAR.r - 9)).join('')}
            {...ink}
            strokeWidth={6}
          />
          <circle r={4} fill='var(--machine-paper)' {...ink} strokeWidth={5} />
        </g>
      </g>
    </>
  )
}
