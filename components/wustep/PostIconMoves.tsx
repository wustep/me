import * as React from 'react'

import { moveForIcon } from '@/lib/post-icon-moves'

// A row in a list of posts, or the large icon at the top of one.
const HOST = '.notion-list-item, .notion-page-icon-hero.notion-page-icon-span'
const ICON =
  '.notion-page-icon-inline, .notion-page-icon-hero.notion-page-icon-span'

function hostOf(target: EventTarget | null) {
  return target instanceof Element ? target.closest(HOST) : null
}

function play(host: Element) {
  const icon = host.matches(ICON) ? host : host.querySelector(ICON)
  // Let a move that is under way finish rather than restarting it.
  if (!(icon instanceof HTMLElement) || icon.dataset.move) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  icon.dataset.move = moveForIcon(
    icon.querySelector('[role="img"]')?.getAttribute('aria-label')
  )
}

/**
 * Gives each post's icon a move of its own: point at (or tab to) a row in a
 * list of posts and its die rolls, its caterpillar inches along, its leaf
 * falls. The large icon at the top of a post does the same when you point at
 * or tap it. Which icon does what is in lib/post-icon-moves.ts and the moves
 * themselves are in styles/post-icons.css.
 *
 * It listens for the pointer rather than using `:hover` so that a move always
 * plays to the end: sweep down the list and the icons go off one after
 * another behind you, instead of snapping back as you leave each row.
 *
 * Renders nothing. Reduced motion plays nothing.
 */
export function PostIconMoves() {
  React.useEffect(() => {
    const onPointerOver = (event: PointerEvent) => {
      const host = hostOf(event.target)
      // Only on the way in, not between a row's own children.
      if (host && host !== hostOf(event.relatedTarget)) play(host)
    }
    const onFocusIn = (event: FocusEvent) => {
      const host = hostOf(event.target)
      if (host && event.target instanceof Element) {
        if (event.target.matches(':focus-visible')) play(host)
      }
    }
    const onAnimationEnd = (event: AnimationEvent) => {
      if (!event.animationName.startsWith('post-icon-')) return
      if (event.target instanceof HTMLElement) delete event.target.dataset.move
    }

    document.addEventListener('pointerover', onPointerOver)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('animationend', onAnimationEnd)
    document.addEventListener('animationcancel', onAnimationEnd)
    return () => {
      document.removeEventListener('pointerover', onPointerOver)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('animationend', onAnimationEnd)
      document.removeEventListener('animationcancel', onAnimationEnd)
    }
  }, [])

  return null
}
