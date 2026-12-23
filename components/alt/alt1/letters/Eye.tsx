import * as React from 'react'

import type { Illustration } from '@/components/wustep/lenses/illustrations'

import type { Point, ToyProps } from '../engine/toy'
import { move, Spring, useLoop } from '../engine/loop'
import { knock } from '../engine/sound'
import { clamp, lerp, r2 } from '../skeleton'
import { DECK } from './deck'

/**
 * P, for Lenses: a stack of cards from the deck, cut to a P. Its counter is
 * the deck's eye, which watches the pointer; every press blinks it on to the
 * next lens, whose drawing it looks at for a moment. The twenty-eight dots on
 * the stem are the twenty-eight cards.
 */

type Lens = { id: string; bg: string; fg: string; accent: string }

/** The deck's own mark, which the P wears until it is pressed. */
const COVER: Lens = {
  id: 'cover',
  bg: 'var(--card)',
  fg: 'var(--card-fg)',
  accent: 'var(--card-accent)'
}

const EYE = { x: 148, y: 149, w: 104, h: 57 }
const IRIS = 45

/** One card, `n` places down the stack. They step out to the lower right. */
const card = (n: number) => {
  const o = n * 4
  return `M${12 + o} ${o}H${139 + o}A149 149 0 0 1 ${139 + o} ${298 + o}H${90 + o}V${516 + o}A12 12 0 0 1 ${78 + o} ${528 + o}H${12 + o}A12 12 0 0 1 ${o} ${516 + o}V${12 + o}A12 12 0 0 1 ${12 + o} ${o}Z`
}

/**
 * The opening between the lids. `top` and `foot` run from 0, the middle line,
 * to 1, open; `round` swells the almond to a full circle, a lens.
 */
function opening(top: number, foot: number, round = 0) {
  const { x, y, w, h } = EYE
  const c = w * (0.62 + 0.38 * round)
  const tall = h * 1.333 * (1 - round) + w * 1.333 * round
  const t = r2(y - tall * top)
  const f = r2(y + tall * foot)
  return `M${x - w} ${y}C${r2(x - c)} ${t} ${r2(x + c)} ${t} ${x + w} ${y}C${r2(x + c)} ${f} ${r2(x - c)} ${f} ${x - w} ${y}Z`
}

/** What the lens drawings need, loaded the first time the eye is noticed. */
type Drawing = typeof Illustration
type DrawingId = React.ComponentProps<Drawing>['id']
const loadDrawings = () => import('@/components/wustep/lenses/illustrations')

/** Seconds a drawing is looked at. */
const LOOK = 2.3

export function Eye({ ref }: ToyProps) {
  /** Which card is on top; -1 is the cover. */
  const [at, setAt] = React.useState(-1)
  const [looking, setLooking] = React.useState(false)
  const [Picture, setPicture] = React.useState<Drawing>()
  const svg = React.useRef<SVGGElement>(null)
  const lids = React.useRef<SVGPathElement>(null)
  const clip = React.useRef<SVGPathElement>(null)
  const lash = React.useRef<SVGPathElement>(null)
  const iris = React.useRef<SVGGElement>(null)

  const [s] = React.useState(() => ({
    x: new Spring(0, 260, 26, 0.1),
    y: new Spring(0, 260, 26, 0.1),
    open: new Spring(100, 1500, 62),
    round: new Spring(0, 420, 25),
    wide: 0,
    /** Once there is a pointer to follow, nothing else gets a look. */
    following: false,
    /** What happens when the lids next meet. */
    next: undefined as (() => void) | undefined,
    timer: undefined as ReturnType<typeof setTimeout> | undefined
  }))

  const wake = useLoop((dt) => {
    let busy = s.x.step(dt)
    busy = s.y.step(dt) || busy
    busy = s.open.step(dt) || busy
    busy = s.round.step(dt) || busy
    if (s.next && s.open.x < 4) {
      s.next()
      s.next = undefined
      s.open.to = 100 + s.wide
      busy = true
    }
    move(iris.current, `translate(${r2(EYE.x + s.x.x)} ${r2(EYE.y + s.y.x)})`)
    // Shutting, the lens goes back through an almond, so the lids can meet.
    const wide = s.open.x / 100
    const round = clamp(s.round.x / 100, 0, 1.04) * clamp(wide, 0, 1)
    const open = lerp(wide, Math.min(1, wide), round)
    const d = opening(open * 1.86 - 0.86, 0.86 + 0.14 * open, round)
    lids.current?.setAttribute('d', d)
    clip.current?.setAttribute('d', d)
    lash.current?.setAttribute('d', d)
    return busy
  })

  /** Turn towards a place in the window, or look straight ahead. */
  const look = React.useCallback(
    (at: Point | null) => {
      const box = svg.current?.ownerSVGElement?.getBoundingClientRect()
      if (!box || box.bottom < 0) return
      const unit = box.width / 300
      const dx = at ? (at.x - box.left) / unit - EYE.x : 0
      const dy = at ? (at.y - box.top) / unit - EYE.y : 0
      const far = Math.hypot(dx, dy)
      const reach = far / (far + 170)
      s.x.to = far ? (dx / far) * reach * 46 : 0
      s.y.to = far ? (dy / far) * reach * 15 : 0
      wake()
    },
    [s, wake]
  )

  React.useImperativeHandle(ref, () => {
    const blink = (next: () => void) => {
      s.next = next
      s.open.to = -6
      wake()
    }
    const back = () =>
      blink(() => {
        s.round.x = 0
        s.round.to = 0
        s.round.v = 0
        setLooking(false)
      })
    const load = () =>
      void loadDrawings().then((module) =>
        setPicture(() => module.Illustration)
      )
    /** Shut, change the card, and open on its drawing for a moment. */
    const deal = (by: 1 | -1) => {
      clearTimeout(s.timer)
      knock(300, 0.16, 0.05)
      load()
      blink(() => {
        setAt((n) =>
          n < 0 && by < 0
            ? DECK.length - 1
            : (n + by + DECK.length) % DECK.length
        )
        setLooking(true)
        s.round.x = 0
        s.round.to = 100
        s.timer = setTimeout(back, LOOK * 1000)
      })
    }
    return {
      notice() {
        load()
        s.wide = 9
        if (!s.next) s.open.to = 109
        wake()
      },
      leave() {
        s.wide = 0
        if (!s.next) s.open.to = 100
        wake()
      },
      press: () => deal(1),
      arrow: deal,
      release() {},
      answer() {
        blink(() => {})
      },
      watch(at) {
        if (!s.following) look(at)
      }
    }
  }, [s, wake, look])

  // The eye follows the pointer wherever it is on the page, and on a phone
  // looks at the last thing tapped.
  React.useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    const follow = (event: PointerEvent) => {
      if (still.matches) return
      s.following = true
      look({ x: event.clientX, y: event.clientY })
    }
    window.addEventListener('pointermove', follow, { passive: true })
    window.addEventListener('pointerdown', follow, { passive: true })
    return () => {
      window.removeEventListener('pointermove', follow)
      window.removeEventListener('pointerdown', follow)
      clearTimeout(s.timer)
    }
  }, [s, look])

  const face: Lens = at < 0 ? COVER : DECK[at]!
  const under = [3, 2, 1].map((n) => ({
    n,
    color: DECK[(at + n + DECK.length) % DECK.length]!.bg
  }))

  return (
    <g ref={svg}>
      {under.map(({ n, color }) => (
        <path
          key={n}
          d={card(n)}
          fill={color}
          stroke='var(--card-gap)'
          strokeWidth={2}
        />
      ))}
      {/* The top card, with the light along its upper left edge. */}
      <clipPath id='nl-p-card'>
        <path d={card(0)} />
      </clipPath>
      <path d={card(0)} fill={face.bg} />
      <path d={card(0)} fill='#fff' opacity={0.22} />
      <g clipPath='url(#nl-p-card)'>
        <path d={card(0)} fill={face.bg} transform='translate(4.5 4.5)' />
      </g>

      {/* The lid: seen whole when the eye is shut. */}
      <path d={opening(1.24, 1.14)} fill='#000' opacity={0.22} />
      <path d={opening(1.02, 1)} fill={face.accent} />
      <clipPath id='nl-p-lids'>
        <path ref={clip} d={opening(1, 1)} />
      </clipPath>
      <path ref={lids} d={opening(1, 1)} fill={face.fg} />
      <g clipPath='url(#nl-p-lids)'>
        {looking && Picture && at >= 0 ? (
          <svg
            x={EYE.x - 95}
            y={EYE.y - 95}
            width={190}
            height={190}
            viewBox='0 0 100 100'
            fill={face.accent}
          >
            <Picture
              id={face.id as DrawingId}
              fg={face.bg}
              bg={face.fg}
              accent={face.accent}
            />
          </svg>
        ) : (
          <>
            <g ref={iris} transform={`translate(${EYE.x} ${EYE.y})`}>
              <circle r={IRIS} fill={face.bg} />
              <circle r={IRIS - 6} fill={face.accent} />
              <path
                d={`M${6 - IRIS} 0A${IRIS - 6} ${IRIS - 6} 0 0 1 ${IRIS - 6} 0A60 60 0 0 0 ${6 - IRIS} 0Z`}
                fill='#000'
                opacity={0.18}
              />
              <circle r={20} fill='#1b1420' />
              <circle cx={-13} cy={-14} r={9} fill='#fff' />
              <circle cx={13} cy={14} r={4} fill='#fff' opacity={0.8} />
            </g>
            {/* The upper lid's shadow on the eye. */}
            <path
              d={opening(1.2, 1.2)}
              fill='none'
              stroke='#000'
              strokeOpacity={0.16}
              strokeWidth={26}
            />
          </>
        )}
      </g>
      <path
        ref={lash}
        d={opening(1, 1)}
        fill='none'
        stroke={face.bg}
        strokeWidth={6}
        strokeLinejoin='round'
      />

      {/* An iris for every lens; the one in use is open. */}
      {DECK.map((lens, i) => (
        <g
          key={lens.id}
          transform={`translate(${17 + (i % 4) * 18.65} ${332 + Math.floor(i / 4) * 28.5})`}
        >
          <circle r={8.2} fill={i === at ? face.fg : lens.bg} />
          <circle
            r={i === at ? 4.4 : 3.2}
            fill={i === at ? face.bg : lens.accent}
          />
        </g>
      ))}
    </g>
  )
}
