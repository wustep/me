import * as React from 'react'

import type { Reflow } from './engine'

/** Pixels a press may wander before it counts as a drag. */
const SLOP = { mouse: 4, touch: 9 }

/** What gives an object to a finger: to go so far sideways, in px, just before
 *  a browser would begin to scroll, or to rest on it so long, in ms, moving
 *  less than so many px. */
const SIDEWAYS = 6
const REST = 200
const STILL = 3

/** A touch longer than this is no tap, and one this soon after the page last
 *  scrolled is only there to stop it. In ms. */
const TAP = 500
const GLIDE = 100

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
}

type Press = {
  el: HTMLElement
  id: string
  pointer: number
  touch: boolean
  x: number
  y: number
  since: number
  /** The object is in the hand. Until then a finger may be out to scroll. */
  held: boolean
  dragging: boolean
  /** Its name was already showing, so a tap opens it. */
  named: boolean
}

const closest = (target: EventTarget | null, selector: string) =>
  target instanceof Element ? target.closest<HTMLElement>(selector) : null
const aboutOf = (target: EventTarget | null) =>
  closest(target, '[data-experiment]')?.dataset.experiment ?? null

/** What the keyboard is on. */
function focused() {
  const el = document.activeElement
  return el?.matches(':focus-visible') ? el : null
}

/**
 * Picking the objects up. A mouse has one as soon as it presses it: a drag
 * throws, a click opens the experiment. A finger may just as well be out to
 * scroll the page, so what goes up or down straight away does that, wherever it
 * starts, and an object is picked up by going sideways or by resting on it for
 * a moment. The first tap shows its name and the second opens it.
 *
 * `notice` is told which object to name; `point` which one a link in the text
 * is about.
 */
export function useHands({
  stage,
  layer,
  reflow,
  notice,
  point
}: {
  stage: React.RefObject<HTMLElement | null>
  /** What the objects lie in. */
  layer: React.RefObject<HTMLElement | null>
  reflow: React.RefObject<Reflow | null>
  notice: (id: string | null) => void
  point: (id: string | null) => void
}) {
  React.useEffect(() => {
    const root = stage.current!
    const objects = layer.current!
    const abort = new AbortController()
    const { signal } = abort
    let press: Press | null = null
    /** Where a finger lies still, and the wait until it has rested there. */
    let rest = { x: 0, y: 0, timer: 0 }
    let scrolledAt = -Infinity
    let named: string | null = null
    let ignoreClick = false
    /** What the mouse was pressed and let go on without moving. */
    let clicked: HTMLElement | null = null

    /** The object there. The name on an object is part of it. */
    const thingAt = (target: EventTarget | null) =>
      closest(target, '[data-thing]') ??
      (named && closest(target, '[data-tag]')
        ? root.querySelector<HTMLElement>(`[data-thing='${named}']`)
        : null)
    const nameOf = (target: EventTarget | null) =>
      thingAt(target)?.dataset.thing ?? null

    const show = (id: string | null) => {
      if (id === named) return
      named = id
      notice(id)
    }

    const pickUp = () => {
      if (!press) return
      window.clearTimeout(rest.timer)
      press.held = true
      if (press.touch) press.el.dataset.held = ''
      reflow.current?.grab(press.id, rest.x, rest.y)
    }

    const restAt = (x: number, y: number) => {
      window.clearTimeout(rest.timer)
      rest = { x, y, timer: window.setTimeout(pickUp, REST) }
    }

    const letGo = () => {
      if (!press) return
      const { el, held } = press
      press = null
      window.clearTimeout(rest.timer)
      delete el.dataset.held
      delete root.dataset.dragging
      if (held) reflow.current?.release()
    }

    /** The touch is the browser's now, to scroll the page as a rule. */
    const drop = () => {
      if (!press) return
      letGo()
      show(null)
    }

    const down = (event: PointerEvent) => {
      if (press && press.pointer !== event.pointerId) {
        // A second finger, so this is a pinch.
        if (!press.held) drop()
        return
      }
      letGo()
      ignoreClick = false
      clicked = null
      const { pointerType, clientX: x, clientY: y, timeStamp: since } = event
      const touch = pointerType !== 'mouse'
      const el = thingAt(event.target)
      if (!el) {
        if (touch) show(null)
        return
      }
      if (event.button !== 0 || event.ctrlKey || event.metaKey) return
      ignoreClick = touch && since - scrolledAt < GLIDE
      if (ignoreClick) return
      const id = el.dataset.thing!
      press = {
        el,
        id,
        pointer: event.pointerId,
        touch,
        x,
        y,
        since,
        held: false,
        dragging: false,
        named: named === id
      }
      if (pointerType === 'touch') {
        reflow.current?.stop(id)
        restAt(x, y)
        return
      }
      rest = { x, y, timer: 0 }
      pickUp()
      show(id)
      // Stops a text selection from starting under the object.
      if (!touch) event.preventDefault()
    }

    const move = (event: PointerEvent) => {
      if (press?.pointer !== event.pointerId) return
      const { clientX: x, clientY: y } = event
      const far = Math.hypot(x - press.x, y - press.y)
      const slop = press.touch ? SLOP.touch : SLOP.mouse
      if (!press.held) {
        const sideways = Math.abs(x - press.x) > Math.abs(y - press.y)
        if (sideways && far > SIDEWAYS) pickUp()
        else if (far > slop) return drop()
        else {
          if (Math.hypot(x - rest.x, y - rest.y) > STILL) restAt(x, y)
          return
        }
      }
      if (!press.dragging) {
        if (far < slop) return
        press.dragging = true
        root.dataset.dragging = ''
        // In flight its name would only flap about over the words.
        show(null)
      }
      reflow.current?.pull(x, y)
    }

    const up = (event: PointerEvent) => {
      if (press?.pointer !== event.pointerId) return
      const { el, id, touch, since, dragging, named: again } = press
      letGo()
      ignoreClick = touch || dragging
      if (dragging) return
      reflow.current?.poke(id, event.clientX)
      if (!touch) clicked = el
      // The page keeps its touches from becoming clicks, so make one.
      else if (again && event.timeStamp - since < TAP) el.click()
      else show(id)
    }

    const click = (event: MouseEvent) => {
      const el = clicked
      clicked = null
      if (!thingAt(event.target)) {
        // If the name turned up under the pointer in the middle of a click, the
        // browser takes that for a click on neither.
        el?.click()
      } else if (ignoreClick && event.detail > 0) {
        // A click made by a key or by the page itself has no detail.
        event.preventDefault()
        event.stopPropagation()
      }
    }

    const over = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || press) return
      const { target } = event
      point(aboutOf(target) ?? aboutOf(focused()))
      show(nameOf(target) ?? nameOf(focused()))
    }

    const leave = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || press) return
      point(aboutOf(focused()))
      show(nameOf(focused()))
    }

    const focus = () => {
      const target = focused()
      point(aboutOf(target))
      show(nameOf(target))
      // The browser scrolled to where the words were before they moved.
      target?.querySelector('[data-w]')?.scrollIntoView({ block: 'nearest' })
    }

    const blur = () => {
      show(null)
      point(null)
    }

    const key = (event: KeyboardEvent) => {
      const el = thingAt(event.target)
      const arrow = ARROWS[event.key]
      if (!el || !arrow || event.altKey || event.ctrlKey || event.metaKey) {
        return
      }
      event.preventDefault()
      reflow.current?.nudge(el.dataset.thing!, ...arrow)
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }

    const search = (event: KeyboardEvent) => {
      const find = event.key === 'f' && (event.metaKey || event.ctrlKey)
      if (find || event.key === 'F3') reflow.current?.searching(true)
    }
    const searched = () => reflow.current?.searching(false)

    // Once an object is in the hand, the page stays where it is.
    const hold = (event: TouchEvent) => {
      if (press?.held && event.cancelable) event.preventDefault()
    }

    // What a tap on an object does is settled in `up`. A screen reader may make
    // a touch that has no pointer, and that one is left to be a click.
    const end = (event: TouchEvent) => {
      if (ignoreClick && event.cancelable) event.preventDefault()
      ignoreClick = false
    }

    // Resting on an object picks it up, and doesn't ask for a menu.
    const menu = (event: MouseEvent) => {
      const kind = event instanceof PointerEvent && event.pointerType
      if (press?.touch || kind === 'touch') event.preventDefault()
    }

    const active = { passive: false, signal }
    objects.addEventListener('touchmove', hold, active)
    objects.addEventListener('touchend', end, active)
    objects.addEventListener('contextmenu', menu, { signal })
    root.addEventListener('pointerdown', down, { signal })
    root.addEventListener('pointerover', over, { signal })
    root.addEventListener('pointerleave', leave, { signal })
    root.addEventListener('click', click, { capture: true, signal })
    root.addEventListener('focusin', focus, { signal })
    root.addEventListener('focusout', blur, { signal })
    root.addEventListener('keydown', key, { signal })
    window.addEventListener('keydown', search, { signal })
    window.addEventListener('focus', searched, { signal })
    window.addEventListener('pointermove', move, { signal })
    window.addEventListener('pointerup', up, { signal })
    window.addEventListener('blur', letGo, { signal })
    window.addEventListener(
      'pointercancel',
      (event) => {
        if (press?.pointer === event.pointerId) drop()
      },
      { signal }
    )
    window.addEventListener(
      'scroll',
      (event) => {
        scrolledAt = event.timeStamp
        reflow.current?.scrolled()
      },
      { passive: true, signal }
    )
    return () => {
      letGo()
      abort.abort()
    }
  }, [stage, layer, reflow, notice, point])
}
