import dynamic from 'next/dynamic'
import * as React from 'react'

import { cn } from '@/lib/utils'

import styles from './DeckPhrase.module.css'

const loadHand = () => import('./DealtHand')
const DealtHand = dynamic(loadHand, { ssr: false })

/**
 * "roguelike deckbuilders" in the home page bio, which deals you a hand when
 * you press it: three pages of this site as cards from such a game, to choose
 * one of (see lib/deck.ts and DealtHand).
 *
 * Like PianoPhrase it stays ordinary inline text, so it is a `span` with a
 * button role rather than a `<button>`, which could not wrap across lines.
 * The cards are not part of the page's own bundle. They are fetched when you
 * point at the phrase, or when you press it.
 */
export function DeckPhrase({
  children,
  className,
  note,
  ...props
}: {
  children: React.ReactNode
  /** A line to show above the cards. */
  note: string
} & React.HTMLAttributes<HTMLSpanElement>) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const [open, setOpen] = React.useState(false)
  // Stays true after the first hand, so closing can animate and the draw pile
  // carries on where it left off.
  const [dealt, setDealt] = React.useState(false)
  const byKeyboard = React.useRef(false)

  const press = (withKeyboard: boolean) => {
    byKeyboard.current = withKeyboard
    setDealt(true)
    setOpen(true)
  }

  // Tab carries on from the phrase either way. Focus itself is only left there
  // for someone on the keyboard, since it holds the phrase's tooltip open.
  const returnFocus = () => {
    ref.current?.focus({ preventScroll: true })
    if (!byKeyboard.current) ref.current?.blur()
  }

  return (
    <>
      <span
        {...props}
        ref={ref}
        role='button'
        tabIndex={0}
        aria-haspopup='dialog'
        aria-expanded={open}
        className={cn(className, styles.phrase)}
        onPointerEnter={() => void loadHand()}
        onFocus={() => void loadHand()}
        onClick={() => press(false)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            // Space would otherwise scroll the page.
            event.preventDefault()
            if (!event.repeat) press(true)
          }
        }}
      >
        {children}
      </span>
      {dealt && (
        <DealtHand
          open={open}
          onOpenChange={setOpen}
          onClosed={returnFocus}
          from={ref}
          note={note}
        />
      )}
    </>
  )
}
