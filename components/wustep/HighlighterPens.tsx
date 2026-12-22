import * as React from 'react'

import { anyPen, nextPen, type Pen } from '@/lib/highlighter'

/**
 * Selecting text on the site marks it with a highlighter (see
 * styles/highlighter.css), and this picks up a different pen for each
 * selection. The swap happens when a selection is let go, so the next one is
 * already the right color when it starts and the one on screen never changes
 * under you, however far you extend it.
 *
 * The first pen is random, because most visits to a page only select once.
 * Renders nothing. Without JavaScript every selection is yellow.
 */
export function HighlighterPens() {
  React.useEffect(() => {
    const root = document.documentElement
    let pen: Pen = anyPen()
    let marking = false
    root.dataset.pen = pen

    const onSelectionChange = () => {
      const selected = document.getSelection()?.isCollapsed === false
      if (marking && !selected) {
        pen = nextPen(pen)
        root.dataset.pen = pen
      }
      marking = selected
    }

    document.addEventListener('selectionchange', onSelectionChange)
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange)
      delete root.dataset.pen
    }
  }, [])

  return null
}
