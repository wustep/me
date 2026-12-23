import Link from 'next/link'
import * as React from 'react'

import {
  siteName,
  sitePages,
  siteTagline,
  socialLinks,
  workProjects,
  writingPersonal,
  writingSoftware
} from '../content'
import { cast } from './cast'
import styles from './Strata.module.css'
import { Title } from './Title'

const vars = (props: Record<`--${string}`, string | number>) =>
  props as React.CSSProperties

const grounds = ({ world }: (typeof cast)[number]) =>
  vars({
    '--day': world.ground.day,
    '--night': world.ground.night,
    '--ink-day': world.ink.foot.day,
    '--ink-night': world.ink.foot.night
  })

/** All eleven worlds as a core sample, with a mark at this one. */
export function StrataMark({ current }: { current: number }) {
  return (
    <span className={styles.mark} aria-hidden='true'>
      {cast.map((entry, i) => (
        <span
          key={entry.id}
          style={grounds(entry)}
          data-current={i === current || undefined}
        />
      ))}
    </span>
  )
}

const under: Record<string, readonly { title: string; href: string }[]> = {
  '/projects': workProjects,
  '/writing': [...writingSoftware, ...writingPersonal],
  '/contact': socialLinks
}

type StrataProps = {
  open: boolean
  current: number
  onClose: () => void
  onDive: (index: number) => void
}

/**
 * The index: one layer to a world, as deep as it lies. A layer's name dives
 * to it, and its links go to the experiments kept there. Under them all, the
 * rest of the site.
 */
function Panel({ open, current, onClose, onDive }: StrataProps) {
  const ref = React.useRef<HTMLDialogElement>(null)

  React.useEffect(() => {
    const dialog = ref.current
    // A press beside the panel lands on the dialog itself.
    const beside = (event: MouseEvent) => {
      if (event.target === dialog) onClose()
    }
    dialog?.addEventListener('click', beside)
    return () => dialog?.removeEventListener('click', beside)
  }, [onClose])

  React.useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={styles.panel}
      aria-label='Index'
      onClose={onClose}
    >
      <div className={styles.core}>
        <header className={styles.top}>
          <p>
            <b>{siteName}</b> {siteTagline}
          </p>
          <button type='button' className={styles.close} onClick={onClose}>
            Close
          </button>
        </header>
        <ol className={styles.layers}>
          {cast.map((entry, i) => {
            const { id, title, href, lines, lodgers } = entry
            return (
              <li
                key={id}
                className={styles.layer}
                style={grounds(entry)}
                data-current={i === current || undefined}
              >
                <button
                  type='button'
                  className={styles.name}
                  aria-current={i === current ? 'location' : undefined}
                  onClick={() => onDive(i)}
                >
                  {lines.map(([line, width], n) => (
                    <React.Fragment key={line}>
                      {n > 0 && ' '}
                      <span style={vars({ '--width': width })}>{line}</span>
                    </React.Fragment>
                  ))}
                </button>
                <ul className={styles.links}>
                  <li>
                    <Link
                      href={href}
                      prefetch={false}
                      aria-label={`Open ${title}`}
                    >
                      Open
                    </Link>
                  </li>
                  {lodgers.map(({ id, title, href }) => (
                    <li key={id}>
                      <Link href={href} prefetch={false}>
                        <Title>{title}</Title>
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            )
          })}
        </ol>
        <div className={styles.bedrock}>
          {sitePages.map(({ title, href }) => (
            <section key={href}>
              <h2>
                <Link href={href} prefetch={false}>
                  {title}
                </Link>
              </h2>
              {under[href] && (
                <ul>
                  {under[href].map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} prefetch={false}>
                        {link.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    </dialog>
  )
}

/** Shut, it needn't keep up with the fall. */
export const Strata = React.memo(Panel, (was, is) => !was.open && !is.open)
