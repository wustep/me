import Link from 'next/link'
import * as React from 'react'

import { ThemeToggle } from '@/components/wustep/ThemeToggle'
import { setThemeRevealOrigin } from '@/lib/use-dark-mode'
import { usePrefersReducedMotion } from '@/lib/use-prefers-reduced-motion'
import { cn } from '@/lib/utils'

import type { Toy } from './engine/scene'
import { AltHead } from '../AltHead'
import { siteName, sitePages, siteTagline } from '../content'
import { useAltTheme } from '../useAltTheme'
import { cast, linkOf } from './cast'
import { eyeAt, eyeWithin, SAFE, TALL_UP_TO, type View } from './engine/camera'
import { Fall, type Moment } from './engine/fall'
import { poster, posterColors } from './engine/poster'
import { Words } from './engine/words'
import styles from './FallIn.module.css'
import { anybody, anybodyTitle } from './fonts'
import { recallPlace, rememberPlace } from './place'
import { Strata, StrataMark } from './Strata'
import { Title } from './Title'
import { worlds } from './worlds'
import { starrySky } from './worlds/starry'

const first = worlds[0]!
const [posterDay, posterNight] = posterColors(first)
const posters = { wide: poster(first, false), tall: poster(first, true) }

/** What a poster shows whole, just as the canvas will. */
const frameOf = (shape: keyof typeof SAFE) => {
  const { w, top, h } = SAFE[shape]
  return `${-w / 2} ${top} ${w} ${h}`
}

/** A place in the picture, as an SVG transform. */
const placed = ({ x, y, s = 1, rot = 0 }: NonNullable<Toy['at']>) =>
  `translate(${x} ${y}) rotate(${(rot * 180) / Math.PI}) scale(${s})`

/** Custom properties, which React's types don't know. */
const vars = (props: Record<`--${string}`, string | number>) =>
  props as React.CSSProperties

/** A world's title, and what's said with it. Only the nearest one shows. */
const Caption = React.memo(function Caption({
  entry: { href, summary, lines, lodgers },
  here
}: {
  entry: (typeof cast)[number]
  here: boolean
}) {
  return (
    <section
      className={styles.caption}
      data-caption=''
      data-current={here || undefined}
    >
      <h2 className={styles.title}>
        <Link href={href} prefetch={false}>
          {lines.map(([line, width], n) => (
            <React.Fragment key={line}>
              {n > 0 && ' '}
              <span
                data-tail={/[gjpqy]$/.test(line) || undefined}
                style={vars({ '--width': width })}
              >
                {line}
              </span>
            </React.Fragment>
          ))}
        </Link>
      </h2>
      <div className={styles.about} data-fades=''>
        <p>{summary}</p>
        {lodgers.length > 0 && (
          <ul>
            {lodgers.map(({ id, title, href }) => (
              <li key={id}>
                <Link href={href} prefetch={false}>
                  <Title>{title}</Title>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
})

export function FallIn() {
  const { isDark, toggleDarkMode } = useAltTheme()
  const isStill = usePrefersReducedMotion()

  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const frameRef = React.useRef<HTMLDivElement>(null)
  const trackRef = React.useRef<HTMLDivElement>(null)
  const spotsRef = React.useRef<HTMLDivElement>(null)
  const fallRef = React.useRef<Fall | null>(null)

  /** The world that's showing, or the nearest one on the way. */
  const [current, setCurrent] = React.useState(0)
  const [view, setView] = React.useState<View | null>(null)
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    const words = new Words(frameRef.current!)
    let place = recallPlace()

    const onMoment = (moment: Moment) => {
      words.move(moment)
      const { depth, view, legs } = moment
      const count = worlds.length
      const nearest = Math.round(depth)
      setCurrent(nearest % count)
      if (nearest % count !== place) {
        place = nearest % count
        rememberPlace(place)
      }

      // Lay the links over what they're links to.
      const spots = spotsRef.current
      if (!spots) return
      const u = depth - nearest
      const near = Math.abs(u) < 0.14
      spots.style.visibility = near ? 'visible' : 'hidden'
      if (!near) return
      // Just short of a world, it's still seen through the one before.
      const before = legs[(nearest - 1 + count) % count]!
      const eye =
        u < 0
          ? eyeWithin(before, eyeAt(before, 1 + u))
          : eyeAt(legs[nearest % count]!, u)
      const k = view.scale * eye.z
      spots.style.transform = `matrix(${k}, 0, 0, ${k}, ${view.width / 2 - eye.x * k}, ${view.middle - eye.y * k})`
    }

    const fall = new Fall({
      canvas: canvasRef.current!,
      frame: frameRef.current!,
      track: trackRef.current!,
      worlds,
      start: place,
      onView: setView,
      onMoment
    })
    fallRef.current = fall

    // The sky takes a moment to lay out, so do it before anyone gets there.
    const prepare = () => {
      starrySky(window.innerWidth / window.innerHeight <= TALL_UP_TO)
    }
    // Safari only has the timer.
    const hasIdle = typeof window.requestIdleCallback === 'function'
    const idle = hasIdle
      ? window.requestIdleCallback(prepare, { timeout: 4000 })
      : setTimeout(prepare, 1200)
    return () => {
      if (hasIdle) window.cancelIdleCallback(idle as number)
      else clearTimeout(idle)
      fall.destroy()
      fallRef.current = null
    }
  }, [])

  // Before the browser paints, so the picture and the page change together.
  const mounted = React.useRef(false)
  React.useLayoutEffect(() => {
    if (mounted.current) fallRef.current?.setNight(isDark)
    mounted.current = true
  }, [isDark])

  const time = isDark ? 'night' : 'day'
  const here = worlds[current]!
  const edge = (here.edge ?? here.ground)[time]
  React.useEffect(() => {
    // What shows past the ends of the page when it's pulled.
    document.body.style.backgroundColor = edge
    return () => {
      document.body.style.backgroundColor = ''
    }
  }, [edge])

  const dive = React.useCallback((index: number) => {
    setOpen(false)
    fallRef.current?.dive(index)
  }, [])
  const close = React.useCallback(() => setOpen(false), [])
  const warm = (key: string) => ({
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType === 'mouse') fallRef.current?.warm(key, true)
    },
    onPointerLeave: () => fallRef.current?.warm(key, false)
  })

  const press = (name: string) => ({
    ...warm(name),
    onPointerDown: ({ button }: React.PointerEvent) => {
      if (button === 0) fallRef.current?.press(name, true)
    }
  })
  // A finger may be about to scroll, so toys wait to hear that it was a tap.
  const isFinger = React.useRef(false)
  const play = ({ name, still }: Toy) => ({
    ...warm(name),
    onPointerDown: (event: React.PointerEvent) => {
      isFinger.current = event.pointerType === 'touch'
      if (!isFinger.current) press(name).onPointerDown(event)
    },
    onClick: (event: React.MouseEvent) => {
      if (still) {
        // The lamp. The other light spreads from inside its shade, which is
        // the first of its outlines.
        setThemeRevealOrigin(
          event.currentTarget.parentElement!.firstElementChild
        )
        toggleDarkMode()
        setThemeRevealOrigin(null)
      } else if (isFinger.current) fallRef.current?.press(name, false)
    }
  })

  const next = (current + 1) % worlds.length
  const tall = view?.tall ?? false
  const door = (here.door ?? here.portal)(tall)
  /** Links in the picture, without what a narrow screen leaves out of it. */
  const spots = view
    ? here.spots?.(tall).filter(({ x, w }) => Math.abs(x + w / 2) < view.hw)
    : undefined
  /** What in the picture answers a hand, if it can without moving. */
  const toys = view
    ? here.toys?.(tall).filter(({ still }) => still || !isStill)
    : undefined
  const rows = view && !isStill ? here.rows?.(tall) : undefined
  /** The smallest target a thumb is asked to hit, in the picture's units. */
  const least = 44 / (view?.scale ?? 1)

  return (
    <div
      className={cn(anybody.variable, anybodyTitle.variable, styles.page)}
      style={vars({
        '--top-day': here.ink.top.day,
        '--top-night': here.ink.top.night,
        '--foot-day': here.ink.foot.day,
        '--foot-night': here.ink.foot.night
      })}
    >
      <AltHead number={3} themeColor={edge} />
      <style
        dangerouslySetInnerHTML={{
          __html: `.${styles.poster}{${posterDay}}body.dark-mode .${styles.poster}{${posterNight}}`
        }}
      />

      <main id='main' className={styles.main}>
        <div className={styles.picture} aria-hidden='true'>
          <svg
            className={cn(styles.poster, styles.wide)}
            viewBox={frameOf('wide')}
            dangerouslySetInnerHTML={{ __html: posters.wide }}
          />
          <svg
            className={cn(styles.poster, styles.tall)}
            viewBox={frameOf('tall')}
            dangerouslySetInnerHTML={{ __html: posters.tall }}
          />
          <canvas ref={canvasRef} className={styles.canvas} />
        </div>

        <div ref={frameRef} className={styles.frame}>
          <header className={styles.top} data-fades=''>
            <div className={styles.who} data-shown={current > 0 || undefined}>
              <h1 className={styles.name}>
                <button type='button' onClick={() => dive(0)}>
                  {siteName}
                </button>
              </h1>
              <p className={styles.tagline}>{siteTagline}</p>
            </div>
            <nav className={styles.nav} aria-label='Site'>
              {sitePages.map(({ title, href }) => (
                <Link key={href} href={href}>
                  {title}
                </Link>
              ))}
              <ThemeToggle
                isDark={isDark}
                onToggle={toggleDarkMode}
                className={styles.theme}
              />
            </nav>
          </header>

          <div className={styles.captions} aria-live='polite'>
            {cast.map((entry, i) => (
              <Caption key={entry.id} entry={entry} here={i === current} />
            ))}
          </div>

          <div
            className={styles.actions}
            data-fades=''
            data-first={current === 0 || undefined}
          >
            <button
              type='button'
              className={styles.down}
              aria-label={`Fall into ${cast[next]!.title}`}
              onClick={() => dive(next)}
              {...warm('portal')}
            >
              <svg viewBox='0 0 24 24' aria-hidden='true'>
                <path d='M12 3.5V20M4.5 12.5 12 20l7.5-7.5' />
              </svg>
            </button>
            <button
              type='button'
              className={styles.index}
              aria-haspopup='dialog'
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <StrataMark current={current} />
              Index
            </button>
          </div>

          <div ref={spotsRef} className={styles.spots}>
            {view && (
              <>
                {toys && (
                  <svg className={styles.toys} aria-hidden='true'>
                    {toys.map((toy) => (
                      <path
                        key={toy.name}
                        d={toy.d}
                        transform={toy.at && placed(toy.at)}
                        strokeWidth={toy.line}
                        {...play(toy)}
                      />
                    ))}
                  </svg>
                )}
                {rows?.map(({ name, x, y, w, h, within }) => (
                  <div
                    key={name}
                    aria-hidden='true'
                    className={styles.row}
                    style={{
                      left: x,
                      top: y,
                      width: w,
                      height: h,
                      clipPath:
                        within &&
                        `polygon(${within.map((p) => `${p[0] - x}px ${p[1] - y}px`).join(',')})`
                    }}
                    {...press(name)}
                  />
                ))}
                {/* The same as the button below, for whoever reaches in. */}
                <button
                  type='button'
                  tabIndex={-1}
                  aria-hidden='true'
                  className={styles.portal}
                  onClick={() => dive(next)}
                  style={
                    'rx' in door
                      ? {
                          left: door.x - door.rx,
                          top: door.y - door.ry,
                          width: door.rx * 2,
                          height: door.ry * 2,
                          borderRadius: '50%'
                        }
                      : {
                          left: door.x - door.w / 2,
                          top: door.y - door.h / 2,
                          width: door.w,
                          height: door.h
                        }
                  }
                  {...warm('portal')}
                />
                {spots?.map(({ to, x, y, w, h }) => {
                  const { title, href } = linkOf(to)
                  return (
                    <Link
                      key={to}
                      href={href}
                      prefetch={false}
                      className={styles.spot}
                      style={{
                        left: x,
                        top: y,
                        width: w,
                        height: h,
                        ...vars({
                          '--more-x': `${Math.max(0, least - w) / 2}px`,
                          '--more-y': `${Math.max(0, least - h) / 2}px`
                        })
                      }}
                      title={title}
                      {...warm(to)}
                      // A finger can't point at it without pressing.
                      onPointerDown={() => fallRef.current?.warm(to, true)}
                    >
                      <span className={styles.unseen}>{title}</span>
                    </Link>
                  )
                })}
              </>
            )}
          </div>
        </div>

        <div ref={trackRef} className={styles.track} />
        <Strata open={open} current={current} onClose={close} onDive={dive} />
      </main>
    </div>
  )
}
