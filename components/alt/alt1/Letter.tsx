import Link from 'next/link'
import * as React from 'react'

import { useInView } from '@/lib/use-in-view'
import { cn } from '@/lib/utils'

import type { Member } from './cast'
import type { Point, Toy } from './engine/toy'
import { unlock } from './engine/sound'
import styles from './NineLetters.module.css'
import { CAP } from './skeleton'

/** A finger that stays put this long, or lifts sooner, meant to press. */
const TOUCH_WAIT = 70
const TOUCH_SLOP = 9

/**
 * One letter: a button that plays, and under it a link to the experiment it
 * is made from. The button turns a mouse, a finger or the keyboard into the
 * handful of things a Toy knows how to do.
 */
export function Letter({
  member,
  toy
}: {
  member: Member
  toy: React.RefObject<Toy | null>
}) {
  const { id, line, x, w, does, more, experiment, Toy: Art } = member
  const [ref, onScreen] = useInView<HTMLLIElement>({
    once: false,
    threshold: 0
  })
  const svg = React.useRef<SVGSVGElement>(null)
  /** The press under way: which pointer, where it began, and if it took. */
  const hand = React.useRef<
    | {
        id: number
        x: number
        y: number
        on: boolean
        timer?: ReturnType<typeof setTimeout>
      }
    | undefined
  >(undefined)
  /** Set while a pointer has already done the work of the coming click. */
  const handled = React.useRef(false)

  const at = (event: React.PointerEvent): Point => {
    const box = svg.current!.getBoundingClientRect()
    return {
      x: ((event.clientX - box.left) / box.width) * w,
      y: ((event.clientY - box.top) / box.height) * CAP
    }
  }

  const finish = (event: React.PointerEvent, pressed: boolean) => {
    const press = hand.current
    if (!press || press.id !== event.pointerId) return
    clearTimeout(press.timer)
    hand.current = undefined
    if (pressed && !press.on) toy.current?.press(at(event))
    unlock()
    toy.current?.release()
    if (event.pointerType === 'touch')
      setTimeout(() => toy.current?.leave(), 250)
  }

  return (
    <li
      ref={ref}
      data-letter={id}
      className={cn(styles.letter, line === 2 && styles.second)}
      style={{ '--x': x, '--w': w } as React.CSSProperties}
    >
      <button
        type='button'
        className={styles.toy}
        aria-label={`${id[0]!.toUpperCase()}: ${does}`}
        aria-describedby={more && `nl-${id}-more`}
        onPointerMove={(event) => {
          const press = hand.current
          if (press && !press.on) {
            // Still deciding: a finger that travels is scrolling the page.
            if (
              Math.hypot(event.clientX - press.x, event.clientY - press.y) >
              TOUCH_SLOP
            ) {
              clearTimeout(press.timer)
              hand.current = undefined
            }
            return
          }
          if (event.pointerType === 'touch' && !press) return
          toy.current?.notice(at(event))
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'touch' && !hand.current)
            toy.current?.leave()
        }}
        onPointerDown={(event) => {
          if (event.button !== 0 || hand.current) return
          handled.current = true
          const place = at(event)
          const press = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            on: false,
            timer: undefined as ReturnType<typeof setTimeout> | undefined
          }
          hand.current = press
          const go = () => {
            press.on = true
            toy.current?.press(place)
          }
          if (event.pointerType === 'touch')
            press.timer = setTimeout(go, TOUCH_WAIT)
          else {
            event.currentTarget.setPointerCapture(event.pointerId)
            go()
          }
        }}
        onPointerUp={(event) => finish(event, true)}
        onPointerCancel={(event) => finish(event, false)}
        onClick={() => {
          // Assistive tech clicks without a pointer or a key.
          if (handled.current) {
            handled.current = false
            return
          }
          toy.current?.press(null)
          setTimeout(() => toy.current?.release(), 320)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            if (!event.repeat) toy.current?.press(null)
          } else if (
            toy.current?.arrow &&
            (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
          ) {
            event.preventDefault()
            toy.current.arrow(event.key === 'ArrowRight' ? 1 : -1)
          }
        }}
        onKeyUp={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          toy.current?.release()
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible'))
            toy.current?.notice(null)
        }}
        onBlur={() => toy.current?.leave()}
      >
        <svg
          ref={svg}
          viewBox={`0 0 ${w} ${CAP}`}
          className={styles.art}
          aria-hidden='true'
        >
          <Art ref={toy} onScreen={onScreen} />
        </svg>
      </button>
      {more && (
        <span id={`nl-${id}-more`} hidden>
          {more}
        </span>
      )}
      <Link href={experiment.href} prefetch={false} className={styles.caption}>
        {experiment.title}
      </Link>
    </li>
  )
}
