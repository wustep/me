import Link from 'next/link'
import * as React from 'react'

import { ThemeToggle } from '@/components/wustep/ThemeToggle'
import { useInView } from '@/lib/use-in-view'
import { cn } from '@/lib/utils'

import {
  type ExperimentId,
  getExperiment,
  siteName,
  sitePages,
  siteTagline,
  socialLinks,
  workHistory,
  workProjects
} from '../content'
import { useAltTheme } from '../useAltTheme'
import { jost } from './fonts'
import {
  ACROSS,
  BEATS,
  CLIMB,
  FAN,
  JOBS,
  pitchX,
  pitchY,
  PLACES,
  postsByHref,
  SHEET,
  YEAR_Y
} from './layout'
import { MARKS } from './marks'
import styles from './Score.module.css'
import { useConductor } from './useConductor'

/** Numbers for the stylesheet, which does all the arithmetic. */
const vars = (values: Record<string, number | string>) =>
  Object.fromEntries(
    Object.entries(values).map(([key, value]) => [`--${key}`, value])
  ) as React.CSSProperties

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
]

/** The first of his projects, which is what he made in the role he has now. */
const [DASHBOARDS] = workProjects

/** What is printed over what, where marks overlap. The rest lie flat. */
const LAYERS: readonly ExperimentId[] = [
  'spot-it',
  'splashpanic',
  'lenses',
  'dom-ino',
  'maths',
  'nordstage4',
  'jamming',
  'instruments',
  'ko-ii',
  'contraptions'
]

export function Score() {
  const { isDark, toggleDarkMode } = useAltTheme()
  const sheetRef = React.useRef<HTMLElement>(null)
  const { playing, sound, conductor } = useConductor(sheetRef)
  const [nameRef, nameInView] = useInView<HTMLHeadingElement>({
    once: false,
    threshold: 0.5
  })
  const busy = playing !== 'no'
  // On a phone the button comes along while it plays, and once it has been
  // used it stays by the thumb until its own place, by the name, is in view.
  const afloat = busy || (sound !== null && !nameInView)

  return (
    <main
      id='main'
      ref={sheetRef}
      className={cn(jost.variable, styles.sheet)}
      data-playing={playing}
      data-afloat={afloat || undefined}
    >
      <div className={styles.frame}>
        <header className={styles.title}>
          <h1 ref={nameRef}>
            {siteName.split(' ').map((word) => (
              <span key={word}>{word} </span>
            ))}
          </h1>
          <div className={styles.side}>
            <p>{siteTagline}</p>
            <nav aria-label='Site'>
              {sitePages.map((page) => (
                <Link key={page.href} href={page.href}>
                  {page.title}
                </Link>
              ))}
            </nav>
            <div className={styles.elsewhere}>
              {socialLinks.map((link) => (
                <a key={link.href} href={link.href}>
                  {link.title}
                </a>
              ))}
              <ThemeToggle
                isDark={isDark}
                onToggle={toggleDarkMode}
                className={styles.toggle}
              />
              <button
                type='button'
                className={styles.toggle}
                aria-label='Sound'
                aria-pressed={Boolean(sound)}
                title={sound ? 'Turn sound off' : 'Turn sound on'}
                onClick={() => conductor.current?.setSound(!sound)}
              >
                <SoundIcon on={Boolean(sound)} />
              </button>
            </div>
          </div>
        </header>
      </div>

      <button
        type='button'
        className={styles.play}
        onClick={() => {
          if (busy) conductor.current?.stop()
          else void conductor.current?.play()
        }}
      >
        <svg viewBox='0 0 80 80' aria-hidden='true'>
          <circle cx='40' cy='40' r='40' fill='var(--red)' />
          {playing === 'no' ? (
            <path d='M31 21.5L61 40L31 58.5Z' fill='var(--white)' />
          ) : (
            <path d='M26 26H54V54H26Z' fill='var(--white)' />
          )}
        </svg>
        <span>
          {playing === 'no' ? 'Play' : playing === 'yes' ? 'Stop' : 'Loading'}
        </span>
      </button>

      <div className={styles.frame}>
        <section className={styles.stage} aria-label='Score' data-stage>
          <Jobs />
          <div className={styles.printed}>
            {SHEET.map(({ year, start, entries }) => (
              <section key={year}>
                <h2
                  style={vars({
                    at: ACROSS.placeOf(start),
                    uy: YEAR_Y[year]!
                  })}
                >
                  <span className={styles.century}>20</span>
                  {year % 100}
                </h2>
                {entries.length > 0 && (
                  <ul>
                    {entries.map((entry) =>
                      entry.kind === 'mark' ? (
                        <Mark key={entry.id} id={entry.id} />
                      ) : (
                        <Post key={entry.id} {...entry} />
                      )
                    )}
                  </ul>
                )}
              </section>
            ))}
          </div>
          <Playhead conductor={conductor} />
          <p className={styles.caption} data-caption aria-hidden='true' />
        </section>
      </div>
    </main>
  )
}

/** The held notes: where he has worked. */
function Jobs() {
  const roles = workHistory
    .toReversed()
    .flatMap(({ company, roles }) =>
      roles.toReversed().map((role) => ({ company, ...role }))
    )
  return (
    <ol className={styles.jobs} aria-label='Work'>
      {JOBS.map(({ id, from, to, bands }, i) => {
        const { company, title, period } = roles[i]!
        return (
          <li
            key={id}
            data-part={id}
            style={vars({
              // The last one goes on past the end of the sheet.
              from: ACROSS.placeOf(from),
              to: to > BEATS ? to : ACROSS.placeOf(to),
              y0: to > BEATS ? 0 : CLIMB.placeOf(to),
              y1: CLIMB.placeOf(from)
            })}
          >
            {bands.map((band) => (
              <i key={band.top} data-line style={vars(band)} />
            ))}
            <p
              style={vars(bands[0]!)}
              className={cn(bands.length > 1 && styles.role)}
            >
              <b>{company}</b> <span>{title}</span>{' '}
              <span className='sr-only'>{period}</span>
              {to > BEATS && <a href={DASHBOARDS!.href}>{DASHBOARDS!.title}</a>}
            </p>
          </li>
        )
      })}
    </ol>
  )
}

function Mark({ id }: { id: ExperimentId }) {
  const { title, href, summary } = getExperiment(id)
  const { Drawing, w, h } = MARKS[id]
  const { at, dx = 0, y, scale = 1, label, wraps, up } = PLACES[id]
  const stretched = id === 'instruments'
  const place = ACROSS.placeOf(at)
  return (
    <li
      data-part={id}
      className={cn(
        styles.mark,
        y === 'floor' && styles.floor,
        stretched && styles.strings,
        PLACES[id].open && styles.open,
        PLACES[id].flush && styles.flush,
        PLACES[id].runs && styles.runs,
        wraps === 'small' && styles.tight,
        wraps === 'always' && styles.stacked,
        id === 'lenses' && 'overprint'
      )}
      style={vars({
        z: LAYERS.indexOf(id) + 1,
        w,
        h,
        at: place,
        dx,
        y: y === 'floor' ? 0 : y,
        s: scale,
        lx: label[0],
        ly: label[1],
        ux: up.x,
        uy: up.y,
        us: up.scale,
        ulx: up.label[0],
        uly: up.label[1],
        drift: up.drift,
        // How far the strings go, and how thick the barline is.
        ...(stretched && {
          bar: BEATS - FAN.across.bar,
          reach: FAN.up.foot - up.y,
          ubar: FAN.up.bar - up.y
        })
      })}
    >
      <Link
        href={href}
        prefetch={false}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-about`}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio={
            stretched ? 'none' : PLACES[id].runs ? 'xMinYMin' : undefined
          }
          aria-hidden='true'
        >
          <Drawing />
        </svg>
        <span id={`${id}-name`} className={styles.name}>
          {/* A number stays with the word before it. */}
          {title.replace(/ (?=\d+$)/, '\u00A0')}
        </span>
      </Link>
      <span id={`${id}-about`} data-about hidden>
        {summary}
      </span>
    </li>
  )
}

function Post({
  id,
  at,
  midi,
  y
}: {
  id: string
  at: number
  midi: number
  y: number
}) {
  const { title, year, month } = postsByHref.get(id)!
  // Stems turn down from the middle line up, as they do in print.
  const down = midi >= 71
  return (
    <li
      data-part={id}
      className={cn(
        styles.post,
        down && styles.down,
        title.length > 26 && styles.long
      )}
      style={vars({
        at: ACROSS.placeOf(at),
        y: pitchY(midi),
        ux: pitchX(midi),
        uy: y
      })}
    >
      <Link href={id} prefetch={false}>
        <svg viewBox='0 0 18 14' aria-hidden='true'>
          <ellipse cx='9' cy='7' rx='9' ry='6.6' transform='rotate(-20 9 7)' />
          <path d={down ? 'M2 9V41' : 'M16 5V-27'} />
        </svg>
        <span className={styles.name}>{title}</span>
      </Link>
      <span data-about hidden>
        {MONTHS[month - 1]} {year}
      </span>
    </li>
  )
}

/** The red line, which can be taken hold of anywhere along the years. */
function Playhead({
  conductor
}: {
  conductor: ReturnType<typeof useConductor>['conductor']
}) {
  const grab = (event: React.PointerEvent) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    conductor.current?.grab()
    conductor.current?.dragTo(event.clientX, event.clientY)
  }
  const drag = (event: React.PointerEvent) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      conductor.current?.dragTo(event.clientX, event.clientY)
    }
  }
  const drop = () => conductor.current?.drop()
  const holding = {
    onPointerDown: grab,
    onPointerMove: drag,
    onPointerUp: drop,
    onPointerCancel: drop
  }
  return (
    <>
      <div className={styles.strip} {...holding} />
      <div className={styles.playhead} data-head>
        <div
          role='slider'
          tabIndex={0}
          className={styles.grip}
          aria-label='Playhead'
          aria-valuemin={SHEET.at(-1)!.year}
          aria-valuemax={SHEET[0]!.year}
          aria-valuenow={SHEET.at(-1)!.year}
          {...holding}
          onKeyDown={(event) => {
            const by = {
              ArrowRight: 1,
              ArrowUp: 1,
              ArrowLeft: -1,
              ArrowDown: -1,
              PageUp: 8,
              PageDown: -8
            }[event.key]
            if (by !== undefined)
              conductor.current?.goTo(conductor.current.at() + by)
            else if (event.key === 'Home') conductor.current?.goTo(0)
            else if (event.key === 'End') conductor.current?.goTo(BEATS)
            else return
            event.preventDefault()
          }}
        />
      </div>
    </>
  )
}

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox='0 0 24 24' aria-hidden='true'>
      <path d='M2 8.5H7L13 3V21L7 15.5H2Z' fill='currentColor' />
      <path
        d={
          on
            ? 'M16.5 8.5A5 5 0 0 1 16.5 15.5M19.5 5.5A9.2 9.2 0 0 1 19.5 18.5'
            : 'M16.5 8.8L22.5 15.2M22.5 8.8L16.5 15.2'
        }
        fill='none'
        stroke='currentColor'
        strokeWidth='2.2'
      />
    </svg>
  )
}
