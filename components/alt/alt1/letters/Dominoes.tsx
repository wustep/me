import * as React from 'react'

import type { ToyProps } from '../engine/toy'
import { isStill, move, Spring, useLoop } from '../engine/loop'
import { knock } from '../engine/sound'
import { r2 } from '../skeleton'

/**
 * N, for DOM-ino: two dominoes standing and one leaning across them. A 100 by
 * 540 tile touches all four sides of the letter's box at 22.5 degrees.
 *
 * Knocked, the leaning one swings through upright on its brass pin and claps
 * against the other post, which rocks, comes back and returns it.
 */

const LEAN = 22.5

const PIPS: Record<number, [number, number][]> = {
  2: [
    [70, 78],
    [30, 192]
  ],
  3: [
    [70, 78],
    [50, 135],
    [30, 192]
  ],
  4: [
    [30, 78],
    [70, 78],
    [30, 192],
    [70, 192]
  ],
  5: [
    [30, 78],
    [70, 78],
    [50, 135],
    [30, 192],
    [70, 192]
  ],
  6: [
    [30, 78],
    [70, 78],
    [30, 135],
    [70, 135],
    [30, 192],
    [70, 192]
  ]
}

/** The outline of a standing tile. */
const upright = (x: number) =>
  `M${x + 13} 0h74a13 13 0 0 1 13 13v514a13 13 0 0 1 -13 13h-74a13 13 0 0 1 -13 -13v-514a13 13 0 0 1 13 -13Z`

function Tile({
  top,
  low,
  ink = false
}: {
  top: number
  low: number
  ink?: boolean
}) {
  const face = ink ? 'var(--ino)' : 'var(--tile)'
  const side = ink ? 'var(--ino-dark)' : 'var(--tile-dark)'
  const edge = ink ? 'var(--ino-light)' : '#fff'
  const pip = ink ? 'var(--ino-pip)' : 'var(--pip)'
  return (
    <>
      <rect width={100} height={540} rx={13} fill={side} />
      <rect width={92} height={532} rx={12} fill={face} />
      <path
        d='M13 0H79A12 12 0 0 1 90 7Q86 5 79 5H17A12 12 0 0 0 5 17V519Q5 524 7 529A12 12 0 0 1 0 519V13A13 13 0 0 1 13 0Z'
        fill={edge}
      />
      <rect x={12} y={264} width={68} height={5} rx={2.5} fill={pip} />
      <circle cx={47} cy={268} r={10} fill={side} />
      <circle cx={46} cy={266.5} r={9} fill='var(--brass-dark)' />
      <circle cx={45} cy={265.5} r={7} fill='var(--brass)' />
      <circle cx={43} cy={263.5} r={2.4} fill='var(--brass-light)' />
      {[
        ...PIPS[top]!,
        ...PIPS[low]!.map(([x, y]) => [x, y + 262] as const)
      ].map(([x, y]) => (
        <circle key={`${x} ${y}`} cx={x - 4} cy={y - 4} r={12} fill={pip} />
      ))}
    </>
  )
}

export function Dominoes({ ref }: ToyProps) {
  const lean = React.useRef<SVGGElement>(null)
  const shade = React.useRef<SVGGElement>(null)
  const posts = React.useRef<(SVGGElement | null)[]>([])
  const [s] = React.useState(() => ({
    angle: -LEAN,
    speed: 0,
    /** Seconds until the far post sends it back, or -1. */
    back: -1,
    loud: false,
    posts: [new Spring(0, 190, 9), new Spring(0, 190, 9)],
    hint: new Spring(0, 300, 12),
    timer: undefined as ReturnType<typeof setTimeout> | undefined
  }))

  const wake = useLoop((dt) => {
    let busy = false
    if (s.back >= 0) {
      s.back -= dt
      busy = true
      if (s.back < 0) s.speed = -235
    }
    if (s.speed !== 0 || (s.angle !== -LEAN && s.angle !== LEAN)) {
      busy = true
      const n = Math.ceil(dt / 0.002)
      for (let i = 0; i < n && busy; i++) {
        const h = dt / n
        s.speed += 2300 * Math.sin((s.angle * Math.PI) / 180) * h
        s.angle += s.speed * h
        const side = s.angle > 0 ? 1 : 0
        const stop = side ? LEAN : -LEAN
        if (Math.abs(s.angle) < LEAN) continue
        const hit = Math.abs(s.speed)
        s.angle = stop
        s.speed *= -0.26
        if (hit > 40) {
          if (s.loud) knock(side ? 620 : 560, Math.min(0.42, hit / 700), 0.06)
          s.posts[side]!.v += (side ? 1 : -1) * hit * 0.24
        }
        if (hit < 60) {
          s.speed = 0
          if (side && s.back < 0) s.back = 0.12
          break
        }
      }
    }
    busy = s.hint.step(dt) || busy
    for (const [i, spring] of s.posts.entries()) {
      busy = spring.step(dt) || busy
      // A post can only rock outwards, away from the tile that knocks it.
      const out = i ? Math.max(0, spring.x) : Math.min(0, spring.x)
      move(
        posts.current[i],
        i
          ? `rotate(${r2(out)} 300 540) translate(200 0)`
          : `rotate(${r2(out)} 0 540)`
      )
    }
    const angle = s.angle + (s.angle < 0 ? Math.max(0, s.hint.x) : 0)
    move(
      lean.current,
      `translate(150 270) rotate(${r2(angle)}) translate(-50 -270)`
    )
    move(
      shade.current,
      `translate(161 277) rotate(${r2(angle)}) translate(-50 -270)`
    )
    return busy || s.speed !== 0
  })

  React.useImperativeHandle(
    ref,
    () => ({
      notice() {
        s.hint.to = 3.2
        wake()
      },
      leave() {
        s.hint.to = 0
        wake()
      },
      press() {
        if (isStill()) {
          // Over, and a moment later back, with nothing in between.
          clearTimeout(s.timer)
          s.angle = LEAN
          s.timer = setTimeout(() => {
            s.angle = -LEAN
            wake()
          }, 700)
          knock(620, 0.3, 0.06)
          wake()
          return
        }
        s.loud = true
        s.back = -1
        s.speed = s.angle < 0 ? 270 : -270
        if (s.hint.x > 0 && s.angle < 0) s.angle += s.hint.x
        s.hint.x = 0
        knock(420, 0.2, 0.05)
        wake()
      },
      release() {},
      answer() {
        // Not quite the push it takes: up to the balance, and back down.
        s.loud = false
        s.speed = 141
        wake()
      }
    }),
    [s, wake]
  )

  React.useEffect(() => () => clearTimeout(s.timer), [s])

  return (
    <>
      <g
        ref={(node) => {
          posts.current[0] = node
        }}
      >
        <Tile top={2} low={4} />
      </g>
      <g
        ref={(node) => {
          posts.current[1] = node
        }}
        transform='translate(200 0)'
      >
        <Tile top={3} low={2} />
      </g>
      {/* The leaning tile's shadow, only where there is a tile to fall on. */}
      <clipPath id='nl-n-posts'>
        <path d={upright(0) + upright(200)} />
      </clipPath>
      <g clipPath='url(#nl-n-posts)'>
        <g
          ref={shade}
          transform={`translate(161 277) rotate(${-LEAN}) translate(-50 -270)`}
        >
          <rect
            width={100}
            height={540}
            rx={13}
            fill='var(--ink)'
            opacity={0.3}
          />
        </g>
      </g>
      <g
        ref={lean}
        transform={`translate(150 270) rotate(${-LEAN}) translate(-50 -270)`}
      >
        <Tile top={6} low={5} ink />
      </g>
    </>
  )
}
