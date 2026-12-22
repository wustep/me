import * as Dialog from '@radix-ui/react-dialog'
import * as React from 'react'

import { type Card, deal, type Table } from '@/lib/deck'
import { cn } from '@/lib/utils'

import styles from './DealtHand.module.css'
import { Illustration } from './lenses/illustrations'

/** Card text with its *Keywords* picked out. */
function CardText({ text }: { text: string }) {
  return text
    .split('*')
    .map((part, index) =>
      index % 2 === 1 ? <strong key={index}>{part}</strong> : part
    )
}

function DealtCard({ card }: { card: Card }) {
  return (
    <a
      href={card.href}
      aria-label={`${card.title}. ${card.type}, costs ${card.cost}. ${card.text.replaceAll('*', '')}`}
      className={cn(styles.card, styles[card.type.toLowerCase()])}
    >
      <span className={styles.face}>
        <span className={styles.cost}>{card.cost}</span>
        <span className={styles.title}>{card.title}</span>
        <span className={styles.art} aria-hidden='true'>
          <Illustration
            id={card.art}
            fg='var(--card-ink)'
            bg='transparent'
            accent='var(--card-type)'
          />
        </span>
        <span className={styles.type}>{card.type}</span>
        <span className={styles.text}>
          <span>
            <CardText text={card.text} />
          </span>
        </span>
      </span>
      <span className={styles.back} aria-hidden='true' />
    </a>
  )
}

/**
 * A hand of three cards, dealt out of the phrase that was pressed and turned
 * over as they land. Each one is a link to a page. Skip (or Escape, or a click
 * anywhere else) puts them away and Reroll deals three more; cards do not
 * repeat until the whole deck has been through.
 *
 * Under reduced motion the cards are simply there, face up.
 */
export default function DealtHand({
  open,
  onOpenChange,
  onClosed,
  from,
  note
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called once the hand is gone, to put focus back where it was. */
  onClosed: () => void
  /** What the cards are dealt from. */
  from: React.RefObject<HTMLElement | null>
  note: string
}) {
  const [table, setTable] = React.useState<Table>(() => deal())
  const [deals, setDeals] = React.useState(0)
  const reroll = () => {
    setTable((last) => deal(last))
    setDeals((count) => count + 1)
  }

  // A fresh hand each time it is opened, not the one you skipped. Before
  // paint, so the old one is never seen.
  const wasOpen = React.useRef(open)
  React.useLayoutEffect(() => {
    if (open && !wasOpen.current) reroll()
    wasOpen.current = open
  }, [open])

  // Point each card's flight at the phrase. Runs before paint, as the ref of
  // each new hand, and reads offsets because the cards are already in flight.
  const aim = React.useCallback(
    (hand: HTMLUListElement | null) => {
      const origin = from.current?.getClientRects()[0]
      if (!hand || !origin) return
      const box = hand.getBoundingClientRect()
      for (const slot of hand.children) {
        if (!(slot instanceof HTMLElement)) continue
        const x = box.left + slot.offsetLeft + slot.offsetWidth / 2
        const y = box.top + slot.offsetTop + slot.offsetHeight / 2
        slot.style.setProperty(
          '--from-x',
          `${Math.round(origin.left + origin.width / 2 - x)}px`
        )
        slot.style.setProperty(
          '--from-y',
          `${Math.round(origin.top + origin.height / 2 - y)}px`
        )
      }
    },
    [from]
  )

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay}>
          <Dialog.Content
            className={styles.content}
            // Start on the hand itself: it is read out, and Tab then goes to the
            // first card. Radix would pick Reroll, passing over the links.
            onOpenAutoFocus={(event) => {
              event.preventDefault()
              if (event.currentTarget instanceof HTMLElement) {
                event.currentTarget.focus({ preventScroll: true })
              }
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              onClosed()
            }}
            // React events bubble out of a portal to whatever rendered it, and
            // the tooltip around the phrase has its own use for Escape.
            onKeyDown={(event) => event.stopPropagation()}
          >
            <Dialog.Title className={styles.heading}>
              Choose a card
            </Dialog.Title>
            <Dialog.Description className={styles.note}>
              {note}
            </Dialog.Description>
            <ul key={deals} ref={aim} className={styles.hand}>
              {table.hand.map((card) => (
                <li key={card.href} className={styles.slot}>
                  <DealtCard card={card} />
                </li>
              ))}
            </ul>
            <span className='sr-only' role='status'>
              {deals > 0 &&
                `New cards: ${table.hand.map((card) => card.title).join(', ')}`}
            </span>
            <div className={styles.actions}>
              <button type='button' className={styles.action} onClick={reroll}>
                Reroll
              </button>
              <Dialog.Close className={styles.action}>Skip</Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
