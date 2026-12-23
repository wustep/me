import * as React from 'react'

import type { ToyProps } from '../engine/toy'
import { isStill, move, Spring, useLoop } from '../engine/loop'
import { loadPiano, piano, warmPiano } from '../engine/sound'
import { clamp, r2 } from '../skeleton'

/**
 * E, for MIDI Visualizer: a piano standing on end, with three bands of notes
 * streaming out of it.
 *
 * The bars are a real recording: each one grows out of its key while the key
 * is down and then travels away from it. Every phrase ends on the same long
 * chord, and that chord, stopped, is the three arms of the E.
 */

const KEY = 36
const KEYS = 15
/** White keys counted from the top (a C) that a black one follows. */
const BLACK_AFTER = new Set([0, 1, 3, 4, 5])
/** Where the notes leave the keyboard. */
const EDGE = 100
/** Air above a bar in its row. */
const TOP = 1.5

/**
 * The nine rows in play: the key, its note, how hard, and where its arm ends.
 * The middle of each three is only brushed, so what sounds is a wide C6/9 with
 * its other notes behind it.
 */
const ROWS = [
  { key: 0, midi: 60, velocity: 0.5, end: 280 },
  { key: 1, midi: 62, velocity: 0.26, end: 280 },
  { key: 2, midi: 64, velocity: 0.44, end: 280 },
  { key: 6, midi: 71, velocity: 0.42, end: 252 },
  { key: 7, midi: 72, velocity: 0.26, end: 252 },
  { key: 8, midi: 74, velocity: 0.42, end: 252 },
  { key: 12, midi: 81, velocity: 0.42, end: 280 },
  { key: 13, midi: 83, velocity: 0.26, end: 280 },
  { key: 14, midi: 84, velocity: 0.5, end: 280 }
] as const

// Time is in eighth notes, and an eighth is 30 units of travel, so the longer
// arms are six eighths long.
const EIGHTH = 0.185
const TRAVEL = 30
const MID = 152 / TRAVEL

type Note = readonly [row: number, on: number, off: number]

/** The closing chord, counted back from the end of the phrase. */
const CLOSE: Note[] = [
  [0, -6, -3.25],
  [0, -3, 0],
  [1, -6, 0],
  [2, -6, -2.25],
  [2, -2, 0],
  [3, -MID, -2.25],
  [3, -2, 0],
  [4, -MID, -4],
  [4, -3.75, 0],
  [5, -MID, 0],
  [6, -6, 0],
  [7, -6, -4.25],
  [7, -4, 0],
  [8, -6, -1.75],
  [8, -1.5, 0]
]

/**
 * Three ways to get there, one bar each. All of them hold most of what they
 * play, so the arms stay filled in while the notes go by.
 */
const PHRASES: Note[][] = [
  // Up in steps, twice.
  [
    [0, 0, 3.7],
    [2, 0.5, 3.7],
    [3, 1, 4.7],
    [5, 1.5, 5.2],
    [6, 2, 5.7],
    [8, 2.5, 6.2],
    [0, 4, 7.7],
    [2, 4.5, 7.7],
    [4, 5, 8.6],
    [5, 5.5, 8.6],
    [7, 6, 6.7],
    [8, 6.5, 7.7],
    [6, 7, 7.7]
  ],
  // A tune over held notes.
  [
    [0, 0, 3.7],
    [2, 0, 5.7],
    [8, 0, 1.7],
    [3, 1, 3.7],
    [5, 1, 4.7],
    [7, 2, 2.7],
    [6, 3, 6.2],
    [1, 4, 5.7],
    [3, 4, 8.6],
    [8, 4, 4.7],
    [7, 5, 5.7],
    [5, 5, 8.6],
    [0, 6, 7.7],
    [2, 6, 7.7],
    [8, 6, 7.7],
    [6, 6.5, 7.7]
  ],
  // Down, and back up.
  [
    [8, 0, 4.7],
    [6, 0.5, 3.7],
    [5, 1, 4.2],
    [3, 1.5, 3.7],
    [2, 2, 4.7],
    [0, 2.5, 5.7],
    [3, 4, 8.6],
    [6, 4, 6.7],
    [4, 4.5, 8.6],
    [8, 5, 5.7],
    [2, 5, 7.7],
    [7, 6, 6.7],
    [0, 6, 7.7],
    [8, 7, 7.7],
    [6, 7, 7.7]
  ]
]
const LENGTH = 14

/** For the roll call: down the rows and into the same chord, in half a bar. */
const ANSWER: Note[] = [
  [0, 0, 2.4],
  [1, 0.4, 2],
  [2, 0.8, 2.6],
  [3, 1.2, 3.4],
  [4, 1.6, 3],
  [5, 2, 4],
  [6, 2.2, 3.4],
  [7, 2.6, 3.2],
  [8, 3, 3.8]
]
const ANSWER_LENGTH = 10

type Bar = { row: number; on: number; off: number; struck: boolean }
const rest = (): Bar[] =>
  CLOSE.map(([row, on, off]) => ({ row, on, off, struck: true }))
/** Most bars ever on show at once. */
const POOL = 34

const right = (bar: Bar, clock: number) =>
  Math.min(ROWS[bar.row]!.end, EDGE + (clock - bar.on) * TRAVEL)
const left = (bar: Bar, clock: number) =>
  EDGE + Math.max(0, clock - bar.off) * TRAVEL

/** Softer notes are a deeper green. */
const tone = (row: number) =>
  ROWS[row]!.velocity < 0.3 ? 'var(--note-soft)' : 'var(--note)'

/** A bar's four layers, each as much shorter than the bar as given here. */
const LAYERS = [
  { less: 0, y: 0, height: 33, rx: 8, fill: 'var(--note-deep)' },
  { less: 6, y: 3, height: 27, rx: 5, fill: 'var(--note-dark)' },
  { less: 6, y: 3, height: 21, rx: 5, fill: '' },
  { less: 18, y: 7, height: 4.5, rx: 2.25, fill: 'var(--note-light)' }
] as const
const FACE = 2

function Bars({ bar }: { bar?: Bar }) {
  const w = bar ? right(bar, 0) - left(bar, 0) : 0
  return LAYERS.map(({ less, fill, ...box }, i) => (
    <rect
      key={i}
      x={less / 2}
      width={r2(Math.max(0, w - less))}
      fill={fill || tone(bar?.row ?? 0)}
      {...box}
    />
  ))
}

export function Roll({ ref }: ToyProps) {
  const bars = React.useRef<(SVGGElement | null)[]>([])
  const keys = React.useRef<(SVGPathElement | null)[]>([])
  const [s] = React.useState(() => ({
    clock: 0,
    stopAt: 0,
    /** Heard, and at its own speed; the roll call is neither. */
    loud: true,
    bars: rest(),
    phrase: 0,
    nudge: ROWS.map(() => new Spring(0, 260, 13)),
    near: -1
  }))

  const wake = useLoop((dt) => {
    let busy = false
    for (const spring of s.nudge) busy = spring.step(dt) || busy
    if (s.clock < s.stopAt) {
      const pace = s.loud ? 1 : 1.9
      s.clock = Math.min(s.stopAt, s.clock + (dt / EIGHTH) * pace)
      busy = true
      for (const bar of s.bars)
        if (!bar.struck && bar.on <= s.clock) {
          bar.struck = true
          if (!s.loud) continue
          const { midi, velocity } = ROWS[bar.row]!
          // The closing chord is spread by a hair, as a hand would.
          const spread = s.stopAt - bar.on > 5 ? bar.row * 0.014 : 0
          piano(midi, velocity, (bar.off - bar.on) * EIGHTH + 0.12, spread)
        }
      if (s.clock === s.stopAt) {
        s.clock = 0
        s.stopAt = 0
        s.bars = rest()
      } else
        s.bars = s.bars.filter((bar) => left(bar, s.clock) < ROWS[bar.row]!.end)
    }
    // With reduced motion the keys still light, but the bars stay put.
    const scroll = isStill() ? 0 : POOL
    for (let i = 0; i < scroll; i++) {
      const node = bars.current[i]
      if (!node) continue
      const bar = s.bars[i]
      const a = bar ? left(bar, s.clock) : 0
      const w = bar ? right(bar, s.clock) - a : 0
      // Too short to be more than its own outline: not there yet, or gone.
      if (!bar || w < 9) {
        node.setAttribute('visibility', 'hidden')
        continue
      }
      node.setAttribute('visibility', 'visible')
      move(
        node,
        `translate(${r2(a + s.nudge[bar.row]!.x)} ${ROWS[bar.row]!.key * KEY + TOP})`
      )
      for (const [layer, { less }] of LAYERS.entries())
        node.children[layer]?.setAttribute(
          'width',
          `${r2(Math.max(0, w - less))}`
        )
      node.children[FACE]?.setAttribute('fill', tone(bar.row))
    }
    for (const [row, { key }] of ROWS.entries()) {
      const down =
        s.clock > 0 &&
        s.bars.some(
          (bar) => bar.row === row && bar.on <= s.clock && bar.off > s.clock
        )
      keys.current[key]?.setAttribute(
        'fill',
        down
          ? 'var(--note)'
          : row === s.near
            ? 'var(--note-light)'
            : 'var(--white)'
      )
    }
    return busy
  })

  React.useImperativeHandle(ref, () => {
    const play = (phrase: Note[], length: number, loud: boolean) => {
      s.loud = loud
      // Cut whatever is sounding and carry straight on.
      s.bars = s.bars
        .filter((bar) => bar.on <= s.clock)
        .map((bar) => ({ ...bar, off: Math.min(bar.off, s.clock) }))
      const from = s.clock
      const add = ([row, on, off]: Note, at: number) =>
        s.bars.push({ row, on: at + on, off: at + off, struck: false })
      for (const note of phrase) add(note, from)
      for (const note of CLOSE) add(note, from + length)
      s.stopAt = from + length
      wake()
    }
    const ripple = (row: number, by: number) => {
      for (const [i, spring] of s.nudge.entries())
        spring.v -= by / (1 + Math.abs(i - row) * 0.7)
      wake()
    }
    return {
      notice(at) {
        warmPiano(ROWS.map((row) => row.midi))
        const y = clamp((at?.y ?? 270) / KEY, 0, KEYS - 1)
        const row = ROWS.reduce(
          (best, { key }, i) =>
            Math.abs(key + 0.5 - y) < Math.abs(ROWS[best]!.key + 0.5 - y)
              ? i
              : best,
          0
        )
        if (row === s.near) return
        s.near = row
        ripple(row, 190)
      },
      leave() {
        s.near = -1
        wake()
      },
      press() {
        void loadPiano(
          ROWS.map((row) => row.midi),
          0.45
        )
        void loadPiano(
          ROWS.map((row) => row.midi),
          0.28
        )
        play(PHRASES[s.phrase++ % PHRASES.length]!, LENGTH, true)
      },
      release() {},
      answer() {
        play(ANSWER, ANSWER_LENGTH, false)
      }
    }
  }, [s, wake])

  return (
    <>
      <clipPath id='nl-e2-arms'>
        <path d='M96 -4H280V120H96ZM96 200H252V340H96ZM96 420H280V544H96Z' />
      </clipPath>
      <g clipPath='url(#nl-e2-arms)'>
        {Array.from({ length: POOL }, (_, i) => {
          const bar = rest()[i]
          return (
            <g
              key={i}
              ref={(node) => {
                bars.current[i] = node
              }}
              visibility={bar ? 'visible' : 'hidden'}
              transform={
                bar
                  ? `translate(${r2(left(bar, 0))} ${ROWS[bar.row]!.key * KEY + TOP})`
                  : undefined
              }
            >
              <Bars bar={bar} />
            </g>
          )
        })}
      </g>
      <path
        d='M10 0H97A7 7 0 0 1 104 7V533A7 7 0 0 1 97 540H10A10 10 0 0 1 0 530V10A10 10 0 0 1 10 0Z'
        fill='var(--ink)'
      />
      {Array.from({ length: KEYS }, (_, i) => (
        <g key={i} transform={`translate(0 ${i * KEY})`}>
          <path
            ref={(node) => {
              keys.current[i] = node
            }}
            d='M12 2H97V34H12A6 6 0 0 1 6 28V8A6 6 0 0 1 12 2Z'
            fill='var(--white)'
          />
          <path
            d='M12 2H17V34H12A6 6 0 0 1 6 28V8A6 6 0 0 1 12 2Z'
            fill='var(--white-shade)'
          />
        </g>
      ))}
      {Array.from({ length: KEYS - 1 }, (_, i) =>
        BLACK_AFTER.has(i % 7) ? (
          <g key={i} transform={`translate(40 ${(i + 1) * KEY})`}>
            <rect y={-11} width={60} height={22} rx={3} fill='var(--ink)' />
            <rect
              x={9}
              y={-7}
              width={48}
              height={12}
              rx={2}
              fill='var(--ink-light)'
            />
          </g>
        ) : null
      )}
    </>
  )
}
