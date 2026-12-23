import type Matter from 'matter-js'
import * as React from 'react'

import type { Point, ToyProps } from '../engine/toy'
import { isStill, move, useLoop } from '../engine/loop'
import { knock } from '../engine/sound'
import { clamp, r2 } from '../skeleton'
import { Part } from './parts'
import { PILE } from './pile'

/**
 * U, for Shadcn + Physics: a glass tube bent into a U and filled with
 * interface parts. The pile was settled ahead of time (so the server can draw
 * it), and matter.js only arrives when somebody comes near.
 *
 * Shaken for real, the pile would come to rest a little looser each time and
 * creep over the rim. So as the parts fall, each one feels a growing pull to
 * the place it started from, and the U always settles as the letter it was.
 */

const deg = (a: number) => r2((a * 180) / Math.PI)
/** The short way round. */
const wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI))

/** Matter's clock runs half as fast again: small things fall quickly. */
const STEP = 1 / 90
/** What gravity adds to a part's speed in one step. */
const FALL = 0.3055
/** Seconds for the pull home to reach its full strength. */
const FIRM = 0.7
/** Seconds after which parts still far from home may slip past the others. */
const SLIP = 0.55
/** Seconds after which it is close enough, and the rest is eased away. */
const ENOUGH = 1.25

/** What a part bumps into: the glass (see tubePhysics.ts), or other parts too. */
const GLASS = 2
const EVERYTHING = 0xff_ff_ff_ff

type World = {
  engine: Matter.Engine
  bodies: Matter.Body[]
  matter: typeof Matter
}

const start = () => ({
  world: undefined as World | undefined,
  loading: undefined as Promise<World> | undefined,
  spare: 0,
  /** Moving, for this many seconds, the first few of them without a pull. */
  loose: false,
  age: 0,
  free: 0,
  /** How far each part stopped from home, fading to nothing. */
  slack: PILE.map(() => ({ x: 0, y: 0, a: 0 })),
  give: 0,
  /** Only a press may be heard; a passing pointer moves things in silence. */
  loud: false,
  /** Seconds until the next knock may sound. */
  quiet: 0,
  shaken: false
})

/** Home, whatever is left to travel being eased away in the drawing. */
function settle(
  s: ReturnType<typeof start>,
  { bodies, matter: { Body } }: World
) {
  for (const [i, body] of bodies.entries()) {
    const home = PILE[i]!
    s.slack[i] = {
      x: body.position.x - home.x,
      y: body.position.y - home.y,
      a: wrap(body.angle - home.a)
    }
    body.collisionFilter.mask = EVERYTHING
    Body.setPosition(body, home)
    Body.setAngle(body, home.a)
    Body.setVelocity(body, { x: 0, y: 0 })
    Body.setAngularVelocity(body, 0)
  }
  s.give = 1
  s.loose = false
}

export function Tube({ ref }: ToyProps) {
  const nodes = React.useRef<(SVGGElement | null)[]>([])
  const [s] = React.useState(start)

  const wake = useLoop((dt) => {
    const { world } = s
    if (!world) return false
    const { Body, Engine } = world.matter

    s.give *= Math.exp(-dt * 16)
    if (s.give < 0.01) s.give = 0

    s.spare = s.loose ? Math.min(s.spare + dt, 0.05) : 0
    while (s.loose && s.spare >= STEP) {
      s.spare -= STEP
      s.quiet -= STEP
      s.age += STEP
      const since = s.age - s.free
      const firm = clamp(since / FIRM, 0, 1) ** 2
      let far = 0
      if (since > 0)
        for (const [i, body] of world.bodies.entries()) {
          const home = PILE[i]!
          const dx = home.x - body.position.x
          const dy = home.y - body.position.y
          const da = wrap(home.a - body.angle)
          const gap = Math.hypot(dx, dy)
          far = Math.max(far, gap, Math.abs(da) * 40, body.speed * 4)
          if (since > SLIP && gap > 14) body.collisionFilter.mask = GLASS
          Body.setVelocity(body, {
            x: body.velocity.x * (1 - 0.16 * firm) + dx * 0.05 * firm,
            y:
              body.velocity.y * (1 - 0.16 * firm) +
              dy * 0.05 * firm -
              (body.collisionFilter.mask === GLASS ? FALL : 0)
          })
          Body.setAngularVelocity(
            body,
            body.angularVelocity * (1 - 0.16 * firm) + da * 0.08 * firm
          )
        }
      Engine.update(world.engine, 1000 / 60)
      if (since > ENOUGH || (since > 0.25 && far < 2)) settle(s, world)
    }

    for (const [i, body] of world.bodies.entries()) {
      const { x, y, a } = s.slack[i]!
      move(
        nodes.current[i],
        `translate(${r2(body.position.x + x * s.give)} ${r2(body.position.y + y * s.give)}) rotate(${deg(body.angle + a * s.give)})`
      )
    }
    return s.loose || s.give > 0
  })

  React.useImperativeHandle(ref, () => {
    const load = () => {
      s.loading ??= import('./tubePhysics').then(({ build }) => {
        s.world = build((force) => {
          if (!s.loud || s.quiet > 0) return
          s.quiet = 0.035
          knock(
            340 + Math.random() * 260,
            clamp(force * 0.02, 0.03, 0.16),
            0.045
          )
        })
        return s.world
      })
      return s.loading
    }
    /**
     * Up goes all of it, or what sits above a place. A press throws the parts
     * apart; anything less lifts them together.
     */
    const toss = async (up: number, free: number, at?: Point) => {
      const { bodies, matter } = await load()
      for (const [i, body] of bodies.entries()) {
        body.collisionFilter.mask = EVERYTHING
        const { x, y } = body.position
        if (at && (x < 150 !== at.x < 150 || y > at.y + 45)) continue
        const k = s.loud ? up * (0.7 + ((i * 7) % 10) / 16) : up
        matter.Body.setVelocity(body, {
          x: body.velocity.x + (((i * 5) % 7) - 3) * 0.08 * k,
          y: body.velocity.y - k
        })
        matter.Body.setAngularVelocity(
          body,
          body.angularVelocity + (((i * 3) % 5) - 2) * 0.07
        )
      }
      s.age = 0
      s.free = free
      s.loose = true
      wake()
    }
    /** With reduced motion: shaken up, or put back, with nothing between. */
    const swap = async () => {
      const world = await load()
      s.shaken = !s.shaken
      if (s.shaken) {
        await toss(6, 0)
        for (let i = 0; i < 400; i++)
          world.matter.Engine.update(world.engine, 1000 / 60)
      } else settle(s, world)
      s.loose = false
      s.give = 0
      wake()
    }
    return {
      notice(at) {
        void load()
        // Parts hop as the pointer comes past, unless they are in the air.
        const settling = s.loose && (s.free > 0.2 || s.age < 0.3)
        if (isStill() || settling) return
        s.loud = false
        if (at) void toss(4.6, 0.12, at)
        else void toss(3.4, 0.1)
      },
      leave() {},
      press() {
        s.loud = true
        s.quiet = 0
        if (isStill()) void swap()
        else void toss(14, 0.42)
      },
      release() {},
      ready: () => void load(),
      answer() {
        s.loud = false
        void toss(9.5, 0.2)
      }
    }
  }, [s, wake])

  React.useEffect(
    () => () => {
      if (!s.world) return
      s.world.matter.Engine.clear(s.world.engine)
      s.world = undefined
      s.loading = undefined
    },
    [s]
  )

  return (
    <>
      {/* Tinted, or at a glance there would be parts here and no letter. */}
      <path
        d='M0 9V390A150 150 0 0 0 300 390V9A50 9 0 0 1 200 9V390A50 50 0 0 1 100 390V9A50 9 0 0 1 0 9Z'
        fill='var(--tube)'
      />
      {/* The wall of the glass: a dark line inside the light one. */}
      <path
        d='M8.500 11V390A141.500 141.500 0 0 0 291.500 390V11M91.500 11V390A58.500 58.500 0 0 0 208.500 390V11'
        fill='none'
        stroke='var(--tube-dark)'
        strokeWidth={4}
      />
      {[50, 250].map((x) => (
        <ellipse key={x} cx={x} cy={9} rx={47} ry={6} fill='var(--tube-dark)' />
      ))}
      {PILE.map((piece, i) => (
        <g
          key={i}
          ref={(node) => {
            nodes.current[i] = node
          }}
          transform={`translate(${piece.x} ${piece.y}) rotate(${deg(piece.a)})`}
        >
          <Part kind={piece.kind} />
        </g>
      ))}
      <g fill='none' stroke='var(--glass-edge)' strokeWidth={7}>
        <path d='M3.500 9V390A146.500 146.500 0 0 0 296.500 390V9' />
        <path d='M96.500 9V390A53.500 53.500 0 0 0 203.500 390V9' />
        <ellipse cx={50} cy={9} rx={47} ry={6} strokeWidth={6} />
        <ellipse cx={250} cy={9} rx={47} ry={6} strokeWidth={6} />
      </g>
      <path
        d='M17 34V84M17 101V109M217 34V84M217 101V109'
        fill='none'
        stroke='var(--glass-shine)'
        strokeWidth={7}
        strokeLinecap='round'
      />
    </>
  )
}
