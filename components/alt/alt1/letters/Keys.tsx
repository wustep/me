import * as React from 'react'

import type { ToyProps } from '../engine/toy'
import { move, Spring, useLoop } from '../engine/loop'
import { piano, warmPiano } from '../engine/sound'
import { clamp, r2 } from '../skeleton'

/**
 * H, for StageBench: a red stage piano between two red uprights. Every key
 * plays its own note.
 */

const WHITES = 8
const X0 = 14
const KEY_W = 34
const Y0 = 220
const KEY_H = 98
const BLACK = { w: 21, h: 60 }

type Key = { midi: number; black: boolean; x: number }

const SCALE = [60, 62, 64, 65, 67, 69, 71, 72]
/** White keys that a black one follows. */
const SHARP_AFTER = [0, 1, 3, 4, 5]
const KEYS: Key[] = [
  ...SCALE.map((midi, i) => ({ midi, black: false, x: X0 + i * KEY_W })),
  ...SHARP_AFTER.map((i) => ({
    midi: SCALE[i]! + 1,
    black: true,
    x: X0 + (i + 1) * KEY_W
  }))
]
const IN_ORDER = KEYS.map((key, i) => ({ ...key, i })).toSorted(
  (a, b) => a.midi - b.midi
)

/** What a key press on the keyboard plays: one chord after another. */
const CHORDS = [
  [60, 64, 67, 71],
  [60, 65, 69, 72],
  [62, 65, 69, 72],
  [62, 65, 67, 71]
]

const BARS = [0, 1, 2]
const LEDS = 8
const LEVELS = [5, 7, 4]
const WAVE = 'M228 66h6l5 -12l7 22l7 -16l5 6h12'

function Upright({ x, children }: { x: number; children: React.ReactNode }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x={9} y={522} width={82} height={18} rx={5} fill='var(--ink)' />
      <rect width={100} height={531} rx={12} fill='var(--red)' />
      <path
        d='M88 0A12 12 0 0 1 100 12V519A12 12 0 0 1 88 531H87V0Z'
        fill='var(--red-dark)'
      />
      <path
        d='M6 1.608A12 12 0 0 0 0 12V519A12 12 0 0 0 6 529.392Z'
        fill='var(--red-light)'
      />
      {/* The leg's recess, with the clamp that holds the keys at this height. */}
      <rect
        x={20}
        y={352}
        width={54}
        height={156}
        rx={8}
        fill='var(--red-dark)'
      />
      <rect
        x={24}
        y={356}
        width={50}
        height={152}
        rx={6}
        fill='var(--red-deep)'
      />
      <circle cx={48} cy={384} r={13} fill='var(--ink)' />
      <circle cx={46.5} cy={382} r={8} fill='var(--slate-light)' />
      <rect
        x={36}
        y={410}
        width={5}
        height={84}
        rx={2.5}
        fill='var(--red-dark)'
      />
      <rect
        x={55}
        y={410}
        width={5}
        height={84}
        rx={2.5}
        fill='var(--red-dark)'
      />
      <rect x={14} y={18} width={70} height={184} rx={7} fill='var(--slate)' />
      <path
        d='M14 25A7 7 0 0 1 21 18H77A7 7 0 0 1 84 25V34H14Z'
        fill='var(--slate-light)'
      />
      {children}
    </g>
  )
}

export function Keys({ ref }: ToyProps) {
  const nodes = React.useRef<(SVGGElement | null)[]>([])
  const lips = React.useRef<(SVGRectElement | null)[]>([])
  const leds = React.useRef<(SVGRectElement | null)[]>([])
  const wave = React.useRef<SVGPathElement>(null)
  const [s] = React.useState(() => ({
    down: KEYS.map(() => new Spring(0, 1600, 70)),
    level: BARS.map((c) => new Spring(LEVELS[c], 260, 13)),
    wave: new Spring(100, 240, 7, 0.5),
    held: new Set<number>(),
    near: -1,
    pointer: false,
    chord: 0,
    step: -1,
    timers: [] as ReturnType<typeof setTimeout>[]
  }))

  const wake = useLoop((dt) => {
    let busy = false
    for (const [i, key] of KEYS.entries()) {
      busy = s.down[i]!.step(dt) || busy
      const d = s.down[i]!.x / 100
      move(
        nodes.current[i],
        `translate(${key.x} ${r2(Y0 + d * (key.black ? 4 : 5))})`
      )
      lips.current[i]?.setAttribute('height', `${r2(Math.max(0, 9 - d * 7))}`)
    }
    for (const c of BARS) {
      busy = s.level[c]!.step(dt) || busy
      const lit = Math.round(clamp(s.level[c]!.x, 0, LEDS))
      for (let i = 0; i < LEDS; i++)
        leds.current[c * LEDS + i]?.setAttribute(
          'fill',
          LEDS - 1 - i < lit ? 'var(--led)' : 'var(--led-off)'
        )
    }
    busy = s.wave.step(dt) || busy
    move(
      wave.current,
      `translate(0 64) scale(1 ${r2(s.wave.x / 100)}) translate(0 -64)`
    )
    return busy
  })

  React.useImperativeHandle(ref, () => {
    const paint = (i: number, on: boolean) =>
      nodes.current[i]?.setAttribute('data-down', on ? 'true' : 'false')
    const strike = (i: number, velocity = 0.6) => {
      if (s.held.has(i)) return
      s.held.add(i)
      s.down[i]!.to = 100
      paint(i, true)
      if (velocity > 0) piano(KEYS[i]!.midi, velocity, 1.5)
      for (const c of BARS)
        s.level[c]!.v += 26 + ((KEYS[i]!.midi * (c + 3)) % 23)
      s.wave.v += velocity > 0 ? 1500 : 450
      wake()
    }
    const lift = (i: number) => {
      s.held.delete(i)
      s.down[i]!.to = i === s.near ? 34 : 0
      paint(i, false)
      wake()
    }
    const liftAll = () => {
      for (const i of s.held) lift(i)
    }
    /** The key under a point; the uprights belong to their nearest key. */
    const under = ({ x, y }: { x: number; y: number }) => {
      if (y < Y0 + BLACK.h + 6 && y > Y0 - 24)
        for (let i = WHITES; i < KEYS.length; i++)
          if (Math.abs(x - KEYS[i]!.x) < 12) return i
      return clamp(Math.floor((x - X0) / KEY_W), 0, WHITES - 1)
    }
    const hint = (i: number) => {
      if (i === s.near) return
      if (s.near >= 0 && !s.held.has(s.near)) s.down[s.near]!.to = 0
      s.near = i
      if (i >= 0 && !s.held.has(i)) s.down[i]!.to = 34
      wake()
    }
    const wait = (ms: number, run: () => void) =>
      s.timers.push(setTimeout(run, ms))
    const settle = () => {
      for (const timer of s.timers.splice(0)) clearTimeout(timer)
      liftAll()
    }
    return {
      notice(at) {
        warmPiano(SCALE)
        const i = at ? under(at) : -1
        // Held down and drawn along the keys, it plays every one it crosses.
        if (s.pointer && at) {
          if (!s.held.has(i)) {
            liftAll()
            strike(i, 0.5)
          }
        } else hint(i)
      },
      leave() {
        s.pointer = false
        liftAll()
        hint(-1)
      },
      press(at) {
        settle()
        if (at) {
          s.pointer = true
          strike(under(at))
          return
        }
        const chord = CHORDS[s.chord++ % CHORDS.length]!
        for (const [n, midi] of chord.entries())
          wait(n * 38, () =>
            strike(
              KEYS.findIndex((key) => key.midi === midi),
              0.5
            )
          )
        wait(620, liftAll)
      },
      release() {
        s.pointer = false
        if (s.timers.length === 0) liftAll()
      },
      arrow(by) {
        settle()
        s.step = clamp(
          s.step < 0 && by < 0 ? KEYS.length - 1 : s.step + by,
          0,
          KEYS.length - 1
        )
        const { i } = IN_ORDER[s.step]!
        strike(i)
        wait(260, () => lift(i))
      },
      answer() {
        // Every key from the lowest up, with the sound off.
        for (const [n, { i }] of IN_ORDER.entries()) {
          wait(n * 38, () => strike(i, 0))
          wait(n * 38 + 140, () => lift(i))
        }
      }
    }
  }, [s, wake])

  React.useEffect(
    () => () => {
      for (const timer of s.timers) clearTimeout(timer)
    },
    [s]
  )

  return (
    <>
      <Upright x={0}>
        {BARS.map((c) => (
          <g key={c} transform={`translate(${25 + c * 20} 0)`}>
            <rect
              x={-3}
              y={44}
              width={14}
              height={96}
              rx={3}
              fill='var(--ink)'
            />
            {Array.from({ length: LEDS }, (_, i) => (
              <rect
                key={i}
                ref={(node) => {
                  leds.current[c * LEDS + i] = node
                }}
                y={48 + i * 11.2}
                width={8}
                height={8}
                rx={1.5}
                fill={
                  LEDS - 1 - i < LEVELS[c]! ? 'var(--led)' : 'var(--led-off)'
                }
              />
            ))}
          </g>
        ))}
        {[-35, 40].map((turn, i) => (
          <g key={turn} transform={`translate(${32 + i * 34} 170)`}>
            <circle r={14} fill='var(--ink)' />
            <circle cx={-1} cy={-1.5} r={11} fill='var(--ink-light)' />
            <rect
              x={-1.8}
              y={-12}
              width={3.6}
              height={12}
              rx={1.8}
              fill='#fff'
              transform={`rotate(${turn})`}
            />
          </g>
        ))}
      </Upright>
      <Upright x={200}>
        <g transform='translate(-200 0)'>
          <rect
            x={222}
            y={44}
            width={54}
            height={40}
            rx={4}
            fill='var(--ink)'
          />
          <clipPath id='nl-h-screen'>
            <rect x={222} y={44} width={54} height={40} rx={4} />
          </clipPath>
          <g clipPath='url(#nl-h-screen)'>
            <path
              ref={wave}
              d={WAVE}
              fill='none'
              stroke='#cfe6ff'
              strokeWidth={3.5}
              strokeLinejoin='round'
              strokeLinecap='round'
            />
          </g>
          {[-60, 20, 90, -10].map((turn, i) => (
            <g
              key={turn}
              transform={`translate(${234 + (i % 2) * 30} ${112 + Math.floor(i / 2) * 40})`}
            >
              <circle r={12} fill='var(--ink)' />
              <circle cx={-1} cy={-1.5} r={9.5} fill='var(--ink-light)' />
              <rect
                x={-1.7}
                y={-10}
                width={3.4}
                height={10}
                rx={1.7}
                fill='#fff'
                transform={`rotate(${turn})`}
              />
            </g>
          ))}
        </g>
      </Upright>

      <rect y={212} width={300} height={116} rx={5} fill='var(--red)' />
      <rect y={212} width={300} height={4} rx={2} fill='var(--red-light)' />
      <rect y={322} width={300} height={6} rx={3} fill='var(--red-dark)' />
      <rect
        x={X0 - 3}
        y={216}
        width={KEY_W * WHITES + 6}
        height={107}
        rx={3}
        fill='var(--ink)'
      />
      {KEYS.map(({ midi, black, x }, i) => (
        <g
          key={midi}
          ref={(node) => {
            nodes.current[i] = node
          }}
          data-key={black ? 'black' : 'white'}
          transform={`translate(${x} ${Y0})`}
        >
          {black ? (
            <>
              <rect
                x={-BLACK.w / 2}
                y={-4}
                width={BLACK.w}
                height={BLACK.h + 4}
                rx={3}
                fill='var(--ink)'
              />
              <rect
                x={-7}
                y={-4}
                width={14}
                height={BLACK.h - 7}
                rx={2}
                fill='var(--ink-light)'
              />
            </>
          ) : (
            <>
              <path
                d={`M1.5 -4h${KEY_W - 3}v${KEY_H - 2}a5 5 0 0 1 -5 5h${-(KEY_W - 13)}a5 5 0 0 1 -5 -5Z`}
                fill='var(--white)'
              />
              <rect
                ref={(node) => {
                  lips.current[i] = node
                }}
                x={1.5}
                y={KEY_H - 10}
                width={KEY_W - 3}
                height={9}
                rx={3}
                fill='var(--white-shade)'
              />
            </>
          )}
        </g>
      ))}
    </>
  )
}
