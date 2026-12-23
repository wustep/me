import Link from 'next/link'
import * as React from 'react'

import { cn } from '@/lib/utils'

import {
  bio,
  experiments,
  siteName,
  sitePages,
  siteTagline,
  socialLinks,
  workHistory,
  workProjects,
  writingPersonal,
  writingSoftware
} from '../content'
import styles from './Reflow.module.css'

/**
 * The whole page as one passage: ordinary headings, lists and links, set
 * inline so they run on. Every word sits in its own box (`data-w`), and the
 * live layout moves those boxes. The text a reader selects, searches or tabs
 * through is therefore the same text the page is made of.
 */

type WordFlags = {
  /**
   * How it sits with its neighbours. `glue` closes up to the word before it
   * (a comma after a link), `tie` never leaves the word after it, and `near`
   * would rather not.
   */
  hold?: 'glue' | 'tie' | 'near'
  /** Part of a link, so underlined. */
  linked?: boolean
  /** The link goes on, so the underline has to reach the next word. */
  joins?: boolean
}

function Word({
  children,
  hold,
  linked,
  joins
}: WordFlags & { children: string }) {
  return (
    <span
      className={cn(styles.w, linked && styles.linked)}
      data-w={hold ?? ''}
      data-word={linked ? children : undefined}
      data-joins={joins ? '' : undefined}
      aria-hidden={hold === 'glue' || undefined}
    >
      {children}
    </span>
  )
}

const HOLDS = { '~': 'tie', _: 'near' } as const

/**
 * Words of `text`, with real spaces between them. `~` ties two together and
 * `_` keeps them near each other.
 */
function Words({ text, linked }: { text: string; linked?: boolean }) {
  // Odd entries are the separators.
  const parts = text.split(/([ ~_])/)
  return parts.map((part, i) =>
    i % 2 ? (
      ' '
    ) : (
      <Word
        key={i}
        hold={HOLDS[parts[i + 1] as '~' | '_']}
        linked={linked}
        joins={linked && i < parts.length - 1}
      >
        {part}
      </Word>
    )
  )
}

/**
 * A stretch of plain prose. Its words are separate boxes, which a screen
 * reader would stop at one by one, so it reads the sentence from `data-say`
 * (generated content, which find and copy leave alone) instead.
 */
function Prose({ text }: { text: string }) {
  return (
    <>
      <span className={styles.say} data-say={text.replaceAll(/[~_]/g, ' ')} />
      <span aria-hidden='true'>
        <Words text={text} />
      </span>
    </>
  )
}

function TextLink({
  href,
  text,
  experiment
}: {
  href: string
  text: string
  experiment?: string
}) {
  const className = styles.link
  const words = <Words text={text} linked />
  return href.startsWith('/') ? (
    <Link
      href={href}
      prefetch={false}
      className={className}
      data-experiment={experiment}
    >
      {words}
    </Link>
  ) : (
    <a href={href} className={className}>
      {words}
    </a>
  )
}

/** Links in a row, set as a list and punctuated as a sentence. */
function Listing({
  items,
  className
}: {
  items: readonly { title: string; href: string; id?: string }[]
  className?: string
}) {
  return (
    <ul className={cn(styles.run, className)}>
      {items.map((item, i) => (
        <React.Fragment key={item.href}>
          {i > 0 && ' '}
          <li>
            <TextLink
              href={item.href}
              text={keepTogether(item.title)}
              experiment={item.id}
            />
            <Word hold='glue'>{i < items.length - 1 ? ',' : '.'}</Word>
          </li>
        </React.Fragment>
      ))}
    </ul>
  )
}

/** Names that would read badly broken over a line. */
function keepTogether(title: string) {
  return title
    .replace('aug ', 'aug~')
    .replace('K.O. II', 'K.O.~II')
    .replace('Stage 4', 'Stage~4')
    .replace('Spot it!', 'Spot~it!')
    .replace('+ Physics', '+~Physics')
}

/** Where a part begins: the site's own page for it, in bold. */
function Lead({ title, href }: { title: string; href?: string }) {
  return (
    <h2 className={styles.lead} data-part=''>
      {href ? <TextLink href={href} text={title} /> : <Words text={title} />}
    </h2>
  )
}

function pageHref(title: (typeof sitePages)[number]['title']) {
  return sitePages.find((page) => page.title === title)?.href
}

/** The bio with its plain runs joined up, so it alternates prose and links. */
const bioRuns = bio.reduce<{ text: string; href?: string }[]>((runs, run) => {
  const last = runs.at(-1)
  if (last && !last.href && !run.href) last.text += run.text
  else runs.push({ text: run.text, href: run.href })
  return runs
}, [])

/** A post that is also in the playground is named there. */
const writing = [...writingSoftware, ...writingPersonal].filter(
  ({ href }) => !experiments.some((experiment) => experiment.href === href)
)

/** Each place with its years, first to last. In brackets, so that a line which
 *  breaks between the two can't pair a place with somebody else's years. */
const jobs = workHistory.map(({ company, roles }) => {
  const years = roles.map((role) => role.period.split('–'))
  const from = years.at(-1)?.[0] ?? ''
  const to = years[0]?.[1] ?? ''
  return `${company.replaceAll(' ', '~')}_(${from}–${to})`
})

export function Passage() {
  return (
    <>
      <h1 className={styles.lead}>
        <Words text={siteName.replace(' ', '~')} />
      </h1>{' '}
      <p className={styles.run}>
        <Prose text={`${siteTagline}.`} />
      </p>{' '}
      <nav className={cn(styles.run, styles.lead)} aria-label='Site'>
        <Listing items={sitePages} />
      </nav>{' '}
      <p className={styles.run} data-part=''>
        {bioRuns.map(({ text, href }, i) => {
          if (href) return <TextLink key={i} href={href} text={text} />
          // A run that opens with punctuation closes up to the link before it.
          const mark = /^[,.]/.exec(text)?.[0]
          const rest = text.slice(mark?.length ?? 0).trim()
          return (
            <React.Fragment key={i}>
              {mark && <Word hold='glue'>{mark}</Word>}
              {mark && rest && ' '}
              {rest && <Prose text={rest} />}
              {text.endsWith(' ') && ' '}
            </React.Fragment>
          )
        })}
      </p>{' '}
      <section className={styles.run}>
        <Lead title='Experience' />{' '}
        <p className={styles.run}>
          <Prose text={`${jobs.join(', ')}.`} />
        </p>
      </section>{' '}
      <section className={styles.run}>
        <Lead title='Projects' href={pageHref('Projects')} />{' '}
        <Listing items={workProjects} />
      </section>{' '}
      <section className={styles.run}>
        <Lead title='Writing' href={pageHref('Writing')} />{' '}
        <Listing items={writing} className={styles.titles} />
      </section>{' '}
      <section className={styles.run}>
        <Lead title='Playground' href={pageHref('Playground')} />{' '}
        <Listing items={experiments} />
      </section>{' '}
      <section className={styles.run}>
        <Lead title='Contact' href={pageHref('Contact')} />{' '}
        <Listing items={socialLinks} />
      </section>
    </>
  )
}
