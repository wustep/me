import * as React from 'react'

import { experiments } from '@/components/alt/content'

import { lettered, measure, type Parts, readingLine, scrolls } from './measure'
import { pictures, portraitId } from './pictures'
import { Studio } from './studio'

/** A pointer only passing over a name shouldn't start a picture. */
const DWELL = 80
/** Nor should a name flicked past the reading line. */
const PASSING = 130
/** After this long with nothing happening, the portrait comes back. */
const IDLE = 30_000
/** How soon it comes back when the pointer leaves the page. */
const LEFT = 4000
/** For this long after a scroll, names under a still pointer don't count. */
const SETTLE = 300
/** The longest the first picture waits for the font. */
const LETTERING = 700

const order = experiments.map(({ id }) => id as string)

type Timer = ReturnType<typeof setTimeout> | undefined

const pictureOf = (target: EventTarget | null) =>
  target instanceof Element
    ? target.closest<HTMLElement>('[data-picture]')?.dataset.picture
    : undefined

/** Sets up the painting, and decides what is painted and when. */
export function useEasel(mounted: boolean, isDark: boolean) {
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const frame = React.useRef<HTMLDivElement>(null)
  const label = React.useRef<HTMLDivElement>(null)
  const column = React.useRef<HTMLDivElement>(null)
  const studio = React.useRef<Studio | null>(null)
  const [shown, setShown] = React.useState<string>(portraitId)
  /** Until the first stroke is down. */
  const [blank, setBlank] = React.useState(true)
  const [failed, setFailed] = React.useState(false)

  const aimed = React.useRef<string>(portraitId)
  /** What will be painted if it is still wanted in a moment. */
  const next = React.useRef<string>(undefined)
  const night = React.useRef(false)
  const dwell = React.useRef<Timer>(undefined)
  const idle = React.useRef<Timer>(undefined)
  /** When the page last scrolled, and when a key last moved the focus. */
  const scrolledAt = React.useRef(-Infinity)
  const focusedAt = React.useRef(-Infinity)

  const paint = React.useCallback((id: string) => {
    aimed.current = id
    setShown(id)
    void studio.current?.show(id)
    if (scrolls()) {
      const after = order.indexOf(id) + 1
      studio.current?.prepare(order.slice(after, after + 3))
    }
  }, [])

  const aim = React.useCallback(
    (id: string | undefined, delay = DWELL) => {
      // Asked for again, it is no later for that.
      if (id && id === next.current) return
      clearTimeout(dwell.current)
      next.current = undefined
      if (!id || id === aimed.current) return
      next.current = id
      dwell.current = setTimeout(() => {
        next.current = undefined
        paint(id)
      }, delay)
    },
    [paint]
  )

  /** Come back to the portrait if nothing happens for a while. */
  const rest = React.useCallback(
    (delay: number) => {
      clearTimeout(idle.current)
      if (scrolls()) return
      idle.current = setTimeout(() => aim(portraitId, 0), delay)
    },
    [aim]
  )

  React.useEffect(() => {
    const surface = canvas.current
    if (!surface || !frame.current || !label.current || !column.current) return
    const parts: Parts = {
      canvas: surface,
      frame: frame.current,
      label: label.current,
      column: column.current
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    let made: Studio | null = null
    let settle: Timer
    let size = ''
    let ended = false

    const arrange = () => {
      const layout = measure(parts)
      size = `${layout.width} ${layout.height}`
      made?.arrange(layout)
    }
    const make = () => {
      made?.dispose()
      try {
        made = new Studio(surface, still.matches, () => setBlank(false))
        // It may be taking over from another: see restart.
        made.setNight(night.current)
        void made.show(aimed.current)
      } catch {
        made = null
        setFailed(true)
      }
      studio.current = made
    }
    /** For when the setting for less motion is changed. */
    const restart = () => {
      make()
      arrange()
    }
    make()
    // Paint keeps off the words, so where it goes depends on their font. If
    // that is late, start without it and make up for it afterwards.
    const late = setTimeout(arrange, LETTERING)
    void lettered(parts.column).then(() => {
      clearTimeout(late)
      if (!ended) arrange()
    })

    const watcher = new ResizeObserver(() => {
      clearTimeout(settle)
      settle = setTimeout(() => {
        const { width, height } = surface.getBoundingClientRect()
        if (size && `${width} ${height}` !== size) arrange()
      }, 140)
    })
    watcher.observe(surface)
    still.addEventListener('change', restart)

    // Get the others planned while the portrait is being looked at.
    const { connection } = navigator as Navigator & {
      connection?: { saveData?: boolean }
    }
    const ahead = setTimeout(() => {
      if (connection?.saveData) return
      made?.prepare(
        scrolls() ? order.slice(0, 3) : pictures.map(({ id }) => id)
      )
    }, 2600)

    return () => {
      ended = true
      watcher.disconnect()
      still.removeEventListener('change', restart)
      for (const timer of [late, settle, ahead, dwell.current, idle.current]) {
        clearTimeout(timer)
      }
      made?.dispose()
      studio.current = null
    }
  }, [])

  // Before the browser paints, because the theme changes in a view transition.
  React.useLayoutEffect(() => {
    night.current = mounted && isDark
    studio.current?.setNight(night.current)
  }, [mounted, isDark])

  // With nothing to point with, whatever comes up to the line is painted.
  React.useEffect(() => {
    let waiting = 0
    const read = () => {
      waiting = 0
      const main = column.current?.parentElement
      if (!main || !column.current || !scrolls()) return
      // Moving the focus scrolls too, but then the name in focus is the one.
      if (performance.now() - focusedAt.current < SETTLE) return
      const line = readingLine(column.current)
      const { scrollY, innerHeight } = window
      const { scrollHeight } = document.documentElement
      const atEnd = scrollY > 40 && scrollY + innerHeight >= scrollHeight - 4
      let found: string = portraitId
      for (const stop of main.querySelectorAll<HTMLElement>('[data-stop]')) {
        if (!atEnd && stop.getBoundingClientRect().top > line) break
        found = stop.dataset.stop!
      }
      setShown(found)
      aim(found, PASSING)
    }
    const onScroll = () => {
      scrolledAt.current = performance.now()
      waiting ||= requestAnimationFrame(read)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(waiting)
    }
  }, [aim])

  const hands = React.useMemo(() => {
    const drop = () => studio.current?.touch(null)
    return {
      onPointerOver: ({ pointerType, target }: React.PointerEvent) => {
        if (pointerType === 'touch') return
        if (performance.now() - scrolledAt.current < SETTLE) return
        aim(pictureOf(target))
      },
      onPointerMove: (event: React.PointerEvent) => {
        const { clientX, clientY, pointerType, target } = event
        rest(IDLE)
        if (target !== canvas.current) {
          drop()
          // The portrait may have come back with the pointer still on a name.
          const id = pictureOf(target)
          if (id && pointerType !== 'touch') aim(id)
          return
        }
        const cloth = canvas.current!.getBoundingClientRect()
        studio.current?.touch({ x: clientX - cloth.x, y: clientY - cloth.y })
      },
      onPointerUp: ({ pointerType }: React.PointerEvent) => {
        if (pointerType === 'touch') drop()
      },
      onPointerCancel: drop,
      onPointerLeave: () => {
        drop()
        aim(undefined)
        rest(LEFT)
      },
      onFocus: ({ target }: React.FocusEvent) => {
        // A tap focuses a link too, but only on its way somewhere else.
        if (!target.matches(':focus-visible')) return
        focusedAt.current = performance.now()
        rest(IDLE)
        const id = pictureOf(target)
        // Its label straight away, as the focus may be in it; then the paint.
        if (id) setShown(id)
        aim(id)
      }
    }
  }, [aim, rest])

  return { shown, blank, failed, canvas, frame, label, column, hands }
}
