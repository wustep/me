import type { ExperimentId } from '../content'
import { range } from './geometry'
import { HOPS, linePath, REST, stringPath } from './marks/autumn'
import { TOPPLE } from './marks/spring'
import { BOUNCES, FIGURES } from './music'

/**
 * How each mark moves when it sounds: the way the thing itself would. Every
 * move ends where the drawing rests, so nothing has to be put back.
 */

export type Mover = {
  /** Shapes in the drawing, by selector. */
  all: (selector: string) => SVGElement[]
  /** Milliseconds from now until a beat of the mark's figure. */
  ms: (beat: number) => number
  /**
   * Animate a shape. `origin` is the point it turns or grows from: a share of
   * its own box, or in pixels, a point in the drawing.
   */
  go: (
    shape: Element | undefined,
    frames: Keyframe[],
    options: KeyframeAnimationOptions & { origin?: string }
  ) => void
  /**
   * Shake a string: `draw` gives its path when it is so far out of line, and
   * `pull` how far that is after so many ms, till it's still.
   */
  shake: (
    shape: Element | undefined,
    draw: (bow: number) => string,
    pull: (ms: number) => number | undefined
  ) => void
}

export type Move = {
  /** Beats it needs beforehand, to stand its tiles up or gather its drops. */
  lead: number
  /** Ms to a beat when it has to answer at once, with everything else. */
  quick: number
  play: (mover: Mover) => void
}

const OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'
const IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)'
const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)'
// Exactly the two halves of a parabola: a thing thrown, and a thing falling.
const RISE = 'cubic-bezier(0.333, 0.667, 0.667, 1)'
const FALL = 'cubic-bezier(0.333, 0, 0.667, 0.333)'

/** The first beat each numbered shape sounds on. */
function beats(id: ExperimentId) {
  const first = new Map<number, number>()
  for (const { n, at } of FIGURES[id]) {
    if (n !== undefined && !first.has(n)) first.set(n, at)
  }
  return first
}

/**
 * Keyframes against the clock: [milliseconds from now, pose, easing to the
 * next]. Moments already gone by are folded into the start.
 */
function timeline(
  poses: readonly (readonly [ms: number, pose: Keyframe, easing?: string])[]
) {
  const end = Math.max(1, poses.at(-1)![0])
  let offset = 0
  return {
    duration: end,
    frames: poses.map(([ms, pose, easing]) => {
      offset = Math.max(offset, Math.min(1, ms / end))
      return { ...pose, offset, ...(easing && { easing }) }
    })
  }
}

const move = (x: number, y: number) => `translate(${x}px, ${y}px)`

/** A little jump, for things that are plucked or pressed. */
function hop(
  { all, ms, go }: Mover,
  id: ExperimentId,
  height: number,
  duration = 380
) {
  for (const [n, at] of beats(id)) {
    for (const shape of all(`[data-n="${n}"]`)) {
      go(
        shape,
        [
          { transform: move(0, 0), easing: RISE },
          { transform: move(0, -height), offset: 0.3, easing: FALL },
          { transform: move(0, 0), offset: 0.7, easing: RISE },
          { transform: move(0, -height * 0.15), offset: 0.85, easing: FALL },
          { transform: move(0, 0) }
        ],
        { duration, delay: ms(at) }
      )
    }
  }
}

/** The last note of all. */
const LAST = FIGURES.instruments.at(-1)!

/** How far along the ball's nth landing is from where it comes to rest. */
const landing = (n: number) => (HOPS[n]?.x ?? REST.x) - REST.x

export const MOVES: Record<ExperimentId, Move> = {
  // One slow turn, quickest as the middle goes by.
  'starry-sequencer': {
    lead: 1.5,
    quick: 165,
    play({ all, ms, go }) {
      go(
        all('[data-whole=spin]')[0],
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
        {
          duration: ms(8.5),
          easing: 'cubic-bezier(0.5, 0.05, 0.5, 0.95)',
          origin: '150px 150px'
        }
      )
    }
  },

  // In step: left, right, and the one who is sounding lifts highest.
  tbdbitl: {
    lead: 0,
    quick: 105,
    play({ all, ms, go }) {
      const beat = ms(1.5) - ms(0.5)
      for (const [i, leg] of all('[data-leg]').entries()) {
        const other = i % 2 ? 18 / 29 : 29 / 18
        go(
          leg,
          [
            { transform: 'scaleY(1)', easing: 'steps(1)' },
            { transform: `scaleY(${other})`, offset: 0.5, easing: 'steps(1)' },
            { transform: 'scaleY(1)' }
          ],
          {
            duration: beat,
            delay: ms(0),
            iterations: 9,
            origin: '50% 0%'
          }
        )
      }
      for (const i of range(9)) {
        go(
          all(`[data-n="${i}"]`)[0],
          [
            { transform: move(0, 0) },
            { transform: move(0, -9), offset: 0.3 },
            { transform: move(0, 0) }
          ],
          { duration: beat * 0.7, delay: ms(i + 0.5), easing: OUT }
        )
      }
    }
  },

  // The roll clears, and is played in again.
  'midi-visualizer': {
    lead: 0.5,
    quick: 52,
    play({ all, ms, go }) {
      for (const [n, at] of beats('midi-visualizer')) {
        const { duration, frames } = timeline([
          [0, { transform: 'scaleX(1)' }, OUT],
          [Math.min(160, ms(at)), { transform: 'scaleX(0)' }],
          [
            ms(at),
            { transform: 'scaleX(0)' },
            'cubic-bezier(0.2, 0.6, 0.4, 1)'
          ],
          [ms(at) + 420, { transform: 'scaleX(1)' }]
        ])
        go(all(`[data-n="${n}"]`)[0], frames, { duration, origin: '0% 50%' })
      }
    }
  },

  // Someone bumps the table: up they all go, and land from the bottom up.
  'shadcn-physics': {
    lead: 0.9,
    quick: 640,
    play({ all, ms, go }) {
      const landings = beats('shadcn-physics')
      for (const n of range(9)) {
        const land = ms(landings.get(8 - n)!)
        const height = 34 + (8 - n) * 15
        const turn = (n % 2 ? -1 : 1) * (14 + ((n * 37) % 40))
        for (const shape of all(`[data-n="${n}"]`)) {
          const { duration, frames } = timeline([
            [0, { transform: 'none' }, RISE],
            [
              land / 2,
              { transform: `translateY(${-height}px) rotate(${turn}deg)` },
              FALL
            ],
            [land, { transform: 'none' }, RISE],
            [land + 70, { transform: 'translateY(-4px)' }, FALL],
            [land + 140, { transform: 'none' }]
          ])
          go(shape, frames, { duration })
        }
      }
    }
  },

  bookshelf: {
    lead: 0,
    quick: 70,
    play: (mover) => hop(mover, 'bookshelf', 13)
  },

  // Each card is turned a little to look at it, and there it is.
  'spot-it': {
    lead: 0,
    quick: 300,
    play({ all, ms, go }) {
      for (const [n, turn] of [
        [0, -38],
        [1, 38]
      ] as const) {
        go(
          all(`[data-n="${n}"]`)[0],
          [
            { transform: 'rotate(0deg)' },
            { transform: `rotate(${turn}deg)`, offset: 0.35 },
            { transform: 'rotate(0deg)' }
          ],
          { duration: 620, delay: ms(n / 2), easing: IN_OUT }
        )
      }
      go(
        all('[data-n="2"]')[0],
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.55) rotate(36deg)', offset: 0.25, easing: OUT },
          { transform: 'scale(1) rotate(72deg)' }
        ],
        { duration: 900, delay: ms(1) }
      )
    }
  },

  // Stood up again from the far end, then over they go.
  'dom-ino': {
    lead: 1.1,
    quick: 150,
    play({ all, ms, go }) {
      const falls = beats('dom-ino')
      for (const [i, angle] of TOPPLE.entries()) {
        const tile = all(`[data-n="${i}"]`)[0]
        const at = ms(falls.get(i)!)
        const up = Math.min(at, 60 + (TOPPLE.length - i) * 22)
        const { duration, frames } = timeline([
          [0, { transform: `rotate(${angle}deg)` }, OUT],
          [up, { transform: 'rotate(0deg)' }],
          [at, { transform: 'rotate(0deg)' }, FALL],
          // Down onto the next one, and on with it as far as they lean.
          [at + 130, { transform: `rotate(${angle * 0.55}deg)` }, OUT],
          [at + 420, { transform: `rotate(${angle}deg)` }]
        ])
        go(tile, frames, { duration, origin: '0px 0px' })
      }
    }
  },

  prompting: {
    lead: 0.25,
    quick: 110,
    play({ all, ms, go }) {
      go(
        all('[data-n="0"]')[0],
        [
          { transform: move(0, 0) },
          { transform: move(13, 0), offset: 0.2, easing: OUT },
          { transform: move(0, 0) }
        ],
        { duration: 420, delay: ms(0) }
      )
      for (const n of [1, 2, 3]) {
        const at = ms(n / 2)
        const { duration, frames } = timeline([
          [0, { transform: 'scaleX(1)' }, OUT],
          [Math.min(140, at), { transform: 'scaleX(0)' }],
          // It arrives a few words at a time.
          [at, { transform: 'scaleX(0)' }, 'steps(6)'],
          [at + 360, { transform: 'scaleX(1)' }]
        ])
        go(all(`[data-n="${n}"]`)[0], frames, { duration, origin: '0% 50%' })
      }
      go(
        all('[data-n="4"]')[0],
        [
          { opacity: 1, easing: 'steps(1)' },
          { opacity: 0, offset: 0.5, easing: 'steps(1)' },
          { opacity: 1 }
        ],
        { duration: ms(2.5) - ms(2), delay: ms(2), iterations: 3 }
      )
    }
  },

  // Each blinks at its own chord.
  'lenses-illustrations': {
    lead: 0,
    quick: 90,
    play({ all, ms, go }) {
      for (const n of range(6)) {
        go(
          all(`[data-n="${n}"]`)[0],
          [
            { transform: 'scaleY(1)', easing: IN_OUT },
            { transform: 'scaleY(0.07)', offset: 0.4, easing: OUT },
            { transform: 'scaleY(1)' }
          ],
          { duration: 460, delay: ms(n / 2) }
        )
      }
    }
  },

  // Ring by ring it comes into focus, and then the light gets through.
  lenses: {
    lead: 0.4,
    quick: 75,
    play({ all, ms, go }) {
      const rings = beats('lenses')
      for (const n of range(6)) {
        go(
          all(`[data-n="${n}"]`)[0],
          [
            { transform: 'rotate(0deg)' },
            { transform: `rotate(${n % 2 ? -360 : 360}deg)` }
          ],
          {
            duration: Math.max(560, ms(1.7) - ms(0)),
            delay: ms(rings.get(n)!),
            easing: IN_OUT
          }
        )
      }
      const focus = ms(rings.get(6)!)
      const { duration, frames } = timeline([
        [0, { transform: 'scaleX(1)' }, IN_OUT],
        [Math.min(300, focus), { transform: 'scaleX(0)' }],
        [focus, { transform: 'scaleX(0)' }, OUT],
        [focus + 700, { transform: 'scaleX(1)' }]
      ])
      go(all('[data-whole=beam]')[0], frames, { duration, origin: '0% 50%' })
      go(
        all('[data-n="6"]')[0],
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.7)', offset: 0.2, easing: OUT },
          { transform: 'scale(1)' }
        ],
        { duration: 800, delay: focus }
      )
    }
  },

  // The bars press down as keys, a little further each try.
  stagebench: {
    lead: 0,
    quick: 170,
    play({ all, ms, go }) {
      for (const [n, at] of beats('stagebench')) {
        go(
          all(`[data-n="${n}"]`)[0],
          [
            { transform: 'scaleY(1)' },
            {
              transform: `scaleY(${1.12 + Math.floor(n / 3) * 0.05})`,
              offset: 0.25,
              easing: OUT
            },
            { transform: 'scaleY(1)' }
          ],
          { duration: 460, delay: ms(at), origin: '50% 0%' }
        )
      }
    }
  },

  // The drops are drawn back into the balloon, and it goes off.
  splashpanic: {
    lead: 0.8,
    quick: 75,
    play({ all, ms, go }) {
      const pop = ms(0)
      const balloon = timeline([
        [0, { transform: 'scale(1)' }, IN_OUT],
        [pop, { transform: 'scale(1.28)' }, 'steps(1)'],
        [pop + 30, { transform: 'scale(0)' }],
        [pop + 900, { transform: 'scale(0)' }, SPRING],
        [pop + 1350, { transform: 'scale(1)' }]
      ])
      go(all('[data-whole=balloon]')[0], balloon.frames, {
        duration: balloon.duration
      })
      for (const [i, drop] of all('[data-drop]').entries()) {
        const home = move(
          124 - Number(drop.getAttribute('cx')),
          124 - Number(drop.getAttribute('cy'))
        )
        const gather = Math.max(0, pop - 60) * (0.55 + 0.45 * (i / 66))
        const flight = 380 + i * 11
        const { duration, frames } = timeline([
          [0, { transform: move(0, 0) }, 'cubic-bezier(0.6, 0, 0.9, 0.5)'],
          [gather, { transform: home }],
          [pop, { transform: home }, OUT],
          [pop + flight, { transform: move(0, 0) }]
        ])
        go(drop, frames, { duration })
      }
    }
  },

  // Wiped back to nought, then counted up a column at a time.
  maths: {
    lead: 0.4,
    quick: 62,
    play({ all, ms, go }) {
      for (const n of range(15)) {
        const at = ms(n / 4)
        for (const dot of all(`[data-n="${n}"] circle`)) {
          if (Number(dot.getAttribute('r')) < 3) continue
          const { duration, frames } = timeline([
            [0, { transform: 'scale(1)' }, OUT],
            [Math.min(140, at), { transform: 'scale(0.31)' }],
            [at, { transform: 'scale(0.31)' }, SPRING],
            [at + 260, { transform: 'scale(1)' }]
          ])
          go(dot, frames, { duration })
        }
      }
    }
  },

  // One label is pulled out; the notes are written after it.
  jev: {
    lead: 0.3,
    quick: 190,
    play({ all, ms, go }) {
      go(
        all('[data-n="1"]')[0],
        [
          { transform: move(0, 0) },
          { transform: move(-14, 0), offset: 0.2, easing: OUT },
          { transform: move(-14, 0), offset: 0.7, easing: IN_OUT },
          { transform: move(0, 0) }
        ],
        { duration: ms(1.4) - ms(0), delay: ms(0) }
      )
      const written = timeline([
        [0, { transform: 'scaleX(1)' }, OUT],
        [Math.min(120, ms(0.25)), { transform: 'scaleX(0)' }],
        [ms(0.25), { transform: 'scaleX(0)' }],
        [ms(1), { transform: 'scaleX(1)' }]
      ])
      go(all('[data-whole=beam]')[0], written.frames, {
        duration: written.duration,
        origin: '0% 50%'
      })
      for (const [n, at] of beats('jev')) {
        if (n < 3) continue
        const { duration, frames } = timeline([
          [0, { transform: 'scaleY(1)' }, OUT],
          [Math.min(120, ms(at)), { transform: 'scaleY(0)' }],
          [ms(at), { transform: 'scaleY(0)' }, SPRING],
          [ms(at) + 260, { transform: 'scaleY(1)' }]
        ])
        go(all(`[data-n="${n}"]`)[0], frames, { duration, origin: '100% 0%' })
      }
    }
  },

  // Dropped in from above the first bounce, and followed to the last.
  contraptions: {
    lead: 0.45,
    quick: 270,
    play({ all, ms, go }) {
      const along = timeline([
        [0, { transform: move(landing(0), 0) }],
        ...BOUNCES.map(
          ({ at, n }) => [ms(at), { transform: move(landing(n), 0) }] as const
        ),
        [ms(BOUNCES.at(-1)!.at) + 90, { transform: move(0, 0) }]
      ])
      go(all('[data-whole=along]')[0], along.frames, {
        duration: along.duration
      })
      const height = timeline([
        [0, { transform: move(0, -170) }, FALL],
        ...BOUNCES.flatMap(({ at, n }) => {
          const next = BOUNCES[n + 1]
          const land = [ms(at), { transform: move(0, 0) }, RISE] as const
          return next
            ? [
                land,
                [
                  (ms(at) + ms(next.at)) / 2,
                  { transform: move(0, -HOPS[n]!.h) },
                  FALL
                ] as const
              ]
            : [land]
        }),
        [ms(BOUNCES.at(-1)!.at) + 90, { transform: move(0, 0) }]
      ])
      go(all('[data-whole=ball]')[0], height.frames, {
        duration: height.duration
      })
    }
  },

  'ko-ii': {
    lead: 0,
    quick: 210,
    play({ all, ms, go }) {
      // Pads can be hit more than once, so every note gets its press.
      for (const { at, n } of FIGURES['ko-ii']) {
        go(
          all(`[data-n="${n}"]`)[0],
          [{ transform: 'scale(0.55)' }, { transform: 'scale(1)' }],
          { duration: 300, delay: ms(at), easing: OUT }
        )
      }
      go(
        all('[data-whole=dial]')[0],
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
        { duration: ms(2) - ms(0), delay: ms(0) }
      )
    }
  },

  // Pushed in, then pulled out one after another.
  nordstage4: {
    lead: 0.4,
    quick: 210,
    play({ all, ms, go }) {
      for (const [n, at] of beats('nordstage4')) {
        const bar = all(`[data-n="${n}"]`)[0] as SVGGElement | undefined
        if (!bar) continue
        const { y, height } = bar.getBBox()
        const inside = { transform: move(0, 28 - y - height) }
        const { duration, frames } = timeline([
          [0, { transform: move(0, 0) }, IN_OUT],
          [ms(0) - 40, inside],
          [ms(at), inside, SPRING],
          [ms(at) + 520, { transform: move(0, 0) }]
        ])
        go(bar, frames, { duration })
      }
    }
  },

  things: {
    lead: 0,
    quick: 130,
    play({ all, ms, go }) {
      const sway = (n: number, at: number, degrees: number) =>
        go(
          all(`[data-n="${n}"]`)[0],
          [0, -1, 0.7, -0.4, 0.2, 0].map((share) => ({
            transform: `rotate(${share * degrees}deg)`
          })),
          {
            duration: 900,
            delay: ms(at),
            easing: 'ease-out',
            origin: '50% 100%'
          }
        )
      sway(0, 0, 9)
      sway(1, 0.5, 4)
      sway(3, 1.5, 8)
      for (const [n, at] of [
        [2, 1],
        [4, 1.75]
      ] as const) {
        go(
          all(`[data-n="${n}"]`)[0],
          [
            { transform: move(0, 0), easing: RISE },
            { transform: move(0, -14), offset: 0.4, easing: FALL },
            { transform: move(0, 0) }
          ],
          { duration: 420, delay: ms(at) }
        )
      }
    }
  },

  // Heads nod on the notes; the lines they play shake like strings.
  jamming: {
    lead: 0,
    quick: 290,
    play({ all, ms, go, shake }) {
      for (const { at, n } of FIGURES.jamming) {
        go(
          all(`[data-n="${n}"]`)[0],
          [
            { transform: 'none' },
            {
              transform: `translateY(4px) rotate(${n! % 2 ? 9 : -9}deg)`,
              offset: 0.25,
              easing: OUT
            },
            { transform: 'none' }
          ],
          { duration: 300, delay: ms(at) }
        )
      }
      for (const [n, shape] of all('[data-line]').entries()) {
        const swing = [115, 170, 260, 400][n]!
        // There and back, however often fits.
        const end = ms(0) + 2 * swing * Math.round(ms(4) / 2 / swing)
        shake(
          shape,
          (turned) => linePath(n, turned),
          (now) => {
            if (now >= end) return undefined
            return 1 - Math.cos((Math.PI * Math.max(0, now - ms(0))) / swing)
          }
        )
      }
    }
  },

  // Each string shakes as it's swept, and all of them at the last chord: the
  // bass wide and slow, the treble narrow and quick.
  instruments: {
    lead: 0,
    quick: 600,
    play({ all, ms, shake }) {
      const strum = beats('instruments')
      const chord = ms(strum.get(19)!)
      for (const n of range(19)) {
        const swept = ms(strum.get(n)!)
        const swing = 175 - n * 3
        const plucks = [
          { at: swept, reach: 7, lasts: 700 },
          { at: chord, reach: 26 - n * 0.8, lasts: 3600 - n * 90 },
          // The one that plays the piece's first note again.
          ...(n === 9 ? [{ at: ms(LAST.at), reach: 6, lasts: 1500 }] : [])
        ]
        shake(
          all(`[data-n="${n}"]`)[0],
          (bow) => stringPath(n, bow),
          (now) => {
            const pluck = plucks.findLast(({ at }) => at <= now)
            if (!pluck) return 0
            const gone = (now - pluck.at) / pluck.lasts
            if (gone >= 1) return pluck === plucks.at(-1) ? undefined : 0
            const left = pluck.reach * (1 - gone) ** 1.8
            return left * Math.sin((Math.PI * (now - pluck.at)) / swing)
          }
        )
      }
    }
  }
}
