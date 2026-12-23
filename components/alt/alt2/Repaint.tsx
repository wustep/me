import Link from 'next/link'
import * as React from 'react'

import {
  bio,
  experiments,
  siteName,
  sitePages,
  siteTagline,
  socialLinks,
  workProjects,
  writingPersonal,
  writingSoftware
} from '@/components/alt/content'
import { useAltTheme } from '@/components/alt/useAltTheme'
import { ThemeToggle } from '@/components/wustep/ThemeToggle'
import { cn } from '@/lib/utils'

import { BELOW, SIDEWAYS, UPRIGHT } from './measure'
import { pictures, portraitId } from './pictures'
import styles from './Repaint.module.css'
import { useEasel } from './useEasel'

/** `/writing` is painted by the picture called `writing`, and so on. */
const pictureFor = (href: string) => href.slice(1)

/** A few links each for the pages that have some. */
const shelves = {
  projects: workProjects,
  writing: [...writingSoftware, ...writingPersonal],
  contact: socialLinks
}

/**
 * A painting that is never finished. Names on bare cloth; the one you point
 * at, or scroll to on a phone, is painted over whatever was there.
 */
export function Repaint() {
  const { isDark, toggleDarkMode, mounted } = useAltTheme()
  const { shown, blank, failed, canvas, frame, label, column, hands } =
    useEasel(mounted, isDark)

  /** For what is painted when pointed at. */
  const paints = (id: string) => ({
    'data-picture': id,
    'data-shown': shown === id || undefined
  })
  const toggle = (className?: string) => (
    <ThemeToggle
      isDark={isDark}
      onToggle={toggleDarkMode}
      className={cn(styles.toggle, className)}
    />
  )

  const shelf = (id: keyof typeof shelves, className?: string) => (
    <section
      className={cn(styles.atLabel, styles.shelf, className)}
      data-stop={id}
      {...paints(id)}
    >
      <h2>
        <Link href={`/${id}`} prefetch={false}>
          <Dab of={id} />
          {sitePages.find(({ href }) => pictureFor(href) === id)?.title}
        </Link>
      </h2>
      <ul>
        {shelves[id].map(({ title, href }) => (
          <li key={href}>
            <Link href={href} prefetch={false}>
              {title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )

  return (
    <main
      id='main'
      className={cn(
        styles.page,
        blank && styles.blank,
        failed && styles.failed
      )}
      {...hands}
    >
      <div className={styles.easel} aria-hidden='true'>
        <div className={styles.cover} />
        <canvas ref={canvas} className={styles.canvas} />
        <div ref={frame} className={styles.frame} />
        <div ref={label} className={styles.label} />
        <Still />
      </div>

      <div ref={column} className={styles.column}>
        <header className={styles.header} data-stop={portraitId}>
          <h1 className={styles.name} data-picture={portraitId}>
            {siteName}
          </h1>
          <p className={styles.tagline}>{siteTagline}</p>
          {toggle(styles.toggleAbove)}
        </header>

        <nav aria-label='Site'>
          <ul className={styles.pages}>
            {sitePages.map(({ title, href }) => (
              <li key={href}>
                <Link href={href} {...paints(pictureFor(href))}>
                  <Dab of={pictureFor(href)} />
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <ul className={styles.names} aria-label='Playground'>
          {experiments.map(({ id, title, href, summary, year }) => (
            <li key={id} data-stop={id}>
              <Link href={href} prefetch={false} {...paints(id)}>
                <Dab of={id} />
                {title}
              </Link>
              <p className={cn(styles.atLabel, styles.note)}>
                <span className={styles.title} aria-hidden='true'>
                  {title},{' '}
                </span>
                <span className={styles.year}>{year}</span>
                <span className={styles.summary}>{summary}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>

      {shelf('projects')}
      {shelf('writing', styles.long)}

      <p
        className={cn(styles.atLabel, styles.bio)}
        data-stop={portraitId}
        {...paints(portraitId)}
      >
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

      {/* On a phone the socials are here, on a desk under the names. */}
      {shelf('contact', styles.last)}
      <footer className={styles.footer}>
        <ul>
          {socialLinks.map(({ title, href }) => (
            <li key={href}>
              <a href={href}>{title}</a>
            </li>
          ))}
        </ul>
        {toggle()}
      </footer>
    </main>
  )
}

/** Paint of the picture's own colours. The dabs are all in one image, in order. */
function Dab({ of }: { of: string }) {
  const place = pictures.findIndex(({ id }) => id === of)
  // When it is set down, in milliseconds. A hand doesn't keep time.
  const beat = 300 + place * 88 + ((place * 7) % 5) * 22
  return (
    <span
      className={styles.dab}
      style={{ '--place': place, '--beat': beat } as React.CSSProperties}
      aria-hidden='true'
    />
  )
}

/**
 * The finished portrait as a picture, for when it can't be painted or isn't yet;
 * the styles say when, and it is only fetched then. One version has cloth where
 * the label goes; the other is whole, for when that is somewhere else.
 */
function Still() {
  return (
    <div className={styles.still}>
      <picture>
        <source
          media={[UPRIGHT, SIDEWAYS, BELOW].join(', ')}
          srcSet='/alt/alt2/portrait-whole.webp'
        />
        <img src='/alt/alt2/portrait.webp' alt='' loading='lazy' />
      </picture>
      <div className={styles.patch} />
    </div>
  )
}
