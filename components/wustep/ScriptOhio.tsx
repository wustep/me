import * as React from 'react'

import {
  CUES,
  FIELD,
  marcherAt,
  MARCHERS,
  type Point,
  sousaphoneAt
} from '@/lib/script-ohio'
import { cn } from '@/lib/utils'

import styles from './ScriptOhio.module.css'

const line = Array.from({ length: MARCHERS }, (_, index) => index)

/** How long the word takes to fade away again; matches `.field` in the CSS. */
const FADE_MS = 350

function place(circle: SVGCircleElement | null, point: Point | undefined) {
  if (!circle) return
  if (point) {
    circle.setAttribute('cx', point.x.toFixed(2))
    circle.setAttribute('cy', point.y.toFixed(2))
  }
  circle.style.visibility = point ? 'visible' : 'hidden'
}

/**
 * The name "Ohio State", which marches Script Ohio when you press it: a line
 * of dots files out from behind the Block O beside it, writes "Ohio" in the
 * name's place, and the brass one at the front goes on to dot the i. Then the
 * name comes back. The choreography is in lib/script-ohio.ts.
 *
 * It is a button that looks like the plain text it replaces until you point at
 * it. Nothing is drawn, and no frame is requested, until it is pressed; Escape
 * sends the band home early. Under reduced motion nobody marches: the finished
 * word fades in, stays a while and fades out.
 */
export function ScriptOhio({
  children,
  className
}: {
  children: string
  className?: string
}) {
  const [show, setShow] = React.useState<'off' | 'on' | 'leaving'>('off')
  const lineRef = React.useRef<Array<SVGCircleElement | null>>([])
  const sousaphoneRef = React.useRef<SVGCircleElement>(null)

  React.useLayoutEffect(() => {
    if (show === 'off') return
    if (show === 'leaving') {
      const timer = setTimeout(() => setShow('off'), FADE_MS)
      return () => clearTimeout(timer)
    }

    const draw = (seconds: number) => {
      for (const index of line) {
        place(lineRef.current[index]!, marcherAt(index, seconds))
      }
      place(sousaphoneRef.current, sousaphoneAt(seconds))
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(CUES.end)
      const timer = setTimeout(() => setShow('leaving'), 3000)
      return () => clearTimeout(timer)
    }

    let frame = 0
    let start: number | undefined
    const step = (now: number) => {
      start ??= now
      const seconds = (now - start) / 1000
      draw(seconds)
      if (seconds < CUES.end) frame = requestAnimationFrame(step)
      else setShow('leaving')
    }
    draw(0)
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [show])

  return (
    <span className={styles.stage}>
      <button
        type='button'
        className={cn(className, styles.name)}
        aria-label={`${children}: march Script Ohio`}
        data-hidden={show === 'on' || undefined}
        onClick={() => setShow('on')}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && show === 'on') setShow('leaving')
        }}
      >
        {children}
      </button>
      {show !== 'off' && (
        <svg
          className={styles.field}
          data-leaving={show === 'leaving' || undefined}
          viewBox={`0 0 ${FIELD.width} ${FIELD.height}`}
          width={FIELD.width}
          height={FIELD.height}
          aria-hidden='true'
        >
          {line.map((index) => (
            <circle
              key={index}
              ref={(element) => {
                lineRef.current[index] = element
              }}
              className={styles.marcher}
              r='1.25'
            />
          ))}
          <circle ref={sousaphoneRef} className={styles.sousaphone} r='1.9' />
        </svg>
      )}
    </span>
  )
}
