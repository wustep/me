import Link from 'next/link'
import * as React from 'react'

import { ThemeToggle } from '@/components/wustep/ThemeToggle'
import { cn } from '@/lib/utils'

import type { Point, Toy } from './engine/toy'
import {
  type AltLink,
  bio,
  siteName,
  sitePages,
  siteTagline,
  socialLinks,
  workProjects,
  writingPersonal,
  writingSoftware
} from '../content'
import { useAltTheme } from '../useAltTheme'
import { CAST, OTHERS } from './cast'
import { setStill } from './engine/loop'
import { setMuted } from './engine/sound'
import { gabarito } from './fonts'
import { Letter } from './Letter'
import styles from './NineLetters.module.css'

/** Prompting is on the playground's list too; once is enough. */
const WRITING: readonly AltLink[] = [
  ...writingSoftware,
  ...writingPersonal
].filter(({ href }) => !OTHERS.some((other) => other.href === href))

/** How long after load the roll call starts, and between its letters. */
const ROLL_CALL = 600
const BEAT = 160

export function NineLetters() {
  const { isDark, toggleDarkMode } = useAltTheme()
  const [toys] = React.useState(() => CAST.map(() => React.createRef<Toy>()))
  const [quiet, setQuiet] = React.useState(false)
  const page = React.useRef<HTMLElement>(null)

  React.useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setStill(query.matches)
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [])

  // Zoomed in, a finger on a letter has to be free to move the page about.
  React.useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const check = () =>
      page.current?.toggleAttribute('data-zoomed', view.scale > 1.01)
    view.addEventListener('resize', check)
    return () => view.removeEventListener('resize', check)
  }, [])

  // The roll call: each letter in turn does its thing once, without a sound,
  // and the eye in the P looks along the name with it. Then all is still.
  React.useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timers: ReturnType<typeof setTimeout>[] = []
    const watch = (at: Point | null) => {
      for (const toy of toys) toy.current?.watch?.(at)
    }
    const call = (i: number) => {
      toys[i]!.current?.answer()
      const box = page.current
        ?.querySelectorAll('[data-letter]')
        [i]?.getBoundingClientRect()
      if (box) watch({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
    }
    const start = () => {
      if (document.hidden) return
      document.removeEventListener('visibilitychange', start)
      for (const toy of toys) toy.current?.ready?.()
      timers = toys.map((_, i) => setTimeout(call, ROLL_CALL + i * BEAT, i))
      timers.push(setTimeout(watch, ROLL_CALL + (toys.length + 2) * BEAT, null))
    }
    const stop = () => {
      document.removeEventListener('visibilitychange', start)
      for (const timer of timers) clearTimeout(timer)
    }
    // Whoever presses a letter has the floor.
    const press = (event: Event) => {
      if (!(event.target as Element).closest?.('[data-letter]')) return
      stop()
      watch(null)
    }
    document.addEventListener('visibilitychange', start)
    start()
    window.addEventListener('pointerdown', press)
    window.addEventListener('keydown', press)
    return () => {
      stop()
      window.removeEventListener('pointerdown', press)
      window.removeEventListener('keydown', press)
    }
  }, [toys])

  // With one of them in focus, the letters answer to their own keys.
  React.useEffect(() => {
    let lastE = 0
    const down = new Map<string, Toy | null>()
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      if (!document.activeElement?.closest('[data-letter]')) return
      const key = event.key.toLowerCase()
      const matches = CAST.flatMap(({ id }, i) => (id[0] === key ? [i] : []))
      if (matches.length === 0) return
      const toy = toys[matches[key === 'e' ? lastE++ % 2 : 0]!]!.current
      down.set(key, toy)
      toy?.press(null)
    }
    const lift = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      down.get(key)?.release()
      down.delete(key)
    }
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', lift)
    return () => {
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', lift)
    }
  }, [toys])

  return (
    <main ref={page} id='main' className={cn(gabarito.variable, styles.page)}>
      <h1 className={styles.srOnly}>{siteName}</h1>
      {/* The pages come first for a keyboard or a screen reader, as they do on a
          phone; the grid puts them with the other words beside the U. */}
      <div className={styles.stage}>
        <nav aria-label='Pages' className={styles.nav}>
          {sitePages.map(({ title, href }) => (
            <Link key={href} href={href}>
              {title}
            </Link>
          ))}
        </nav>
        <ul className={styles.name}>
          {CAST.map((member, i) => (
            <Letter key={member.id} member={member} toy={toys[i]!} />
          ))}
        </ul>
        <div className={styles.about}>
          <p className={styles.tagline}>{siteTagline}</p>
          <p className={styles.bio}>
            {bio.map(({ text, href }) =>
              href ? (
                <Link key={text} href={href} prefetch={false}>
                  {text}
                </Link>
              ) : (
                text
              )
            )}
          </p>
        </div>
        <div className={styles.small}>
          {socialLinks.map(({ title, href }) => (
            <a key={href} href={href}>
              {title}
            </a>
          ))}
          <span className={styles.switches}>
            <button
              type='button'
              className={styles.sound}
              aria-label='Sound'
              aria-pressed={!quiet}
              title={quiet ? 'Turn sound on' : 'Turn sound off'}
              onClick={() => {
                setMuted(!quiet)
                setQuiet(!quiet)
              }}
            >
              <SoundIcon off={quiet} />
            </button>
            <ThemeToggle
              isDark={isDark}
              onToggle={toggleDarkMode}
              className={styles.theme}
            />
          </span>
        </div>
      </div>

      <div className={styles.rest}>
        <Shelf
          title='Playground'
          href='/playground'
          entries={OTHERS.map(({ title, href, summary }) => ({
            title,
            href,
            note: summary
          }))}
        />
        <Shelf title='Writing' href='/writing' entries={WRITING} />
        <Shelf title='Projects' href='/projects' entries={workProjects} />
      </div>
    </main>
  )
}

function Shelf({
  title,
  href,
  entries
}: {
  title: string
  href: string
  entries: readonly AltLink[]
}) {
  const id = `nl-${title.toLowerCase()}`
  return (
    <section aria-labelledby={id} className={styles.shelf}>
      <h2 id={id}>
        <Link href={href}>{title}</Link>
      </h2>
      <ul>
        {entries.map((entry) => (
          <li key={entry.href}>
            <Link href={entry.href} prefetch={false}>
              <b>{entry.title}</b> <span>{entry.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function SoundIcon({ off }: { off: boolean }) {
  return (
    <svg
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth={2}
      strokeLinejoin='round'
      strokeLinecap='round'
      aria-hidden='true'
    >
      <path d='M11 5L6.500 9H3V15H6.500L11 19Z' />
      {off ? (
        <path d='M16 9.500L21 14.500M21 9.500L16 14.500' />
      ) : (
        <path d='M15 9A4.200 4.200 0 0 1 15 15M18 6A8.500 8.500 0 0 1 18 18' />
      )}
    </svg>
  )
}
