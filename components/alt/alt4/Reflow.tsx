import Link from 'next/link'
import * as React from 'react'

import { ThemeToggle } from '@/components/wustep/ThemeToggle'
import { usePrefersReducedMotion } from '@/lib/use-prefers-reduced-motion'
import { cn } from '@/lib/utils'

import { getExperiment } from '../content'
import { Cutouts } from './Cutouts'
import { createReflow, type Reflow as Engine } from './engine'
import { typeClass } from './fonts'
import { Passage } from './Passage'
import styles from './Reflow.module.css'
import { spreadFor } from './spreads'
import { type ThingId, things } from './things'
import { useHands } from './useHands'

/** Longest the objects wait for their pictures, in ms. */
const PATIENCE = 2500

export function Reflow({
  isDark,
  onToggleTheme
}: {
  isDark: boolean
  onToggleTheme: () => void
}) {
  const stage = React.useRef<HTMLDivElement>(null)
  const layer = React.useRef<HTMLDivElement>(null)
  const passage = React.useRef<HTMLDivElement>(null)
  const ghosts = React.useRef<HTMLDivElement>(null)
  const tag = React.useRef<HTMLAnchorElement>(null)
  const engine = React.useRef<Engine | null>(null)
  const still = usePrefersReducedMotion()
  const [named, setNamed] = React.useState<ThingId | null>(null)

  React.useEffect(() => {
    const root = stage.current!
    const abort = new AbortController()
    const objects = things.map((thing) => ({
      thing,
      el: root.querySelector<HTMLElement>(`[data-thing='${thing.id}']`)!
    }))

    const em = Number.parseFloat(getComputedStyle(root).fontSize)
    const { placements } = spreadFor(root.clientWidth / em)
    for (const { thing, el } of objects) {
      el.hidden = !placements.some(({ id }) => id === thing.id)
    }

    void Promise.all([facesOf(root), picturesIn(root)]).then(() => {
      if (abort.signal.aborted) return
      engine.current = createReflow({
        stage: root,
        passage: passage.current!,
        ghosts: ghosts.current!,
        tag: tag.current!,
        things: objects,
        still
      })
      watchWidth(root, abort.signal, () => engine.current?.layout())
    })

    return () => {
      abort.abort()
      engine.current?.destroy()
      engine.current = null
    }
  }, [still])

  const notice = React.useCallback((id: string | null) => {
    setNamed(id as ThingId | null)
    light(stage.current, 'experiment', id)
  }, [])
  const point = React.useCallback((id: string | null) => {
    light(stage.current, 'thing', id)
  }, [])
  // The tag has to hold its new name before it can be placed.
  React.useLayoutEffect(() => engine.current?.notice(named), [named])
  useHands({ stage, layer, reflow: engine, notice, point })

  const reach = () => fetchPictures(stage.current!)
  const experiment = named && getExperiment(named)
  return (
    <main id='main' className={cn(styles.page, typeClass)}>
      <div ref={stage} className={styles.stage}>
        <div className={styles.nook} onPointerEnter={reach} onFocus={reach}>
          <ThemeToggle
            isDark={isDark}
            onToggle={onToggleTheme}
            className={styles.toggle}
          />
        </div>
        <div ref={passage} className={styles.passage}>
          <Text />
          <div ref={ghosts} className={styles.ghosts} aria-hidden='true' />
        </div>
        <div
          ref={layer}
          className={styles.things}
          role='group'
          aria-label='Playground'
        >
          <Objects />
          <Link
            ref={tag}
            href={experiment ? experiment.href : '/playground'}
            prefetch={false}
            draggable={false}
            className={cn(styles.linked, styles.tag)}
            data-tag=''
            data-word={experiment?.title}
            data-shown={experiment ? '' : undefined}
            tabIndex={-1}
            aria-hidden='true'
          >
            {experiment && experiment.title}
          </Link>
        </div>
      </div>
    </main>
  )
}

// Hundreds of words and a dozen outlines that never change.
const Text = React.memo(Passage)
const Objects = React.memo(Cutouts)

/** Light up what stands for an experiment: its link in the text, or its
 *  object. A link that is followed loses focus once the page is gone. */
function light(
  root: HTMLElement | null,
  kind: 'experiment' | 'thing',
  id: string | null
) {
  if (!root) return
  for (const el of root.querySelectorAll<HTMLElement>(`[data-${kind}]`)) {
    if (el.dataset[kind] === id) el.dataset.lit = ''
    else if (el.dataset.lit !== undefined) delete el.dataset.lit
  }
}

/** Resolves once every face the text is set in is there, so that nothing is
 *  measured in another. */
function facesOf(root: HTMLElement) {
  // The browser only asks for a face when it lays out something set in it.
  root.getBoundingClientRect()
  return document.fonts.ready
}

const isShown = (el: HTMLElement) => el.offsetParent !== null

/** Resolves once every picture in use is ready to paint, or time is up. */
function picturesIn(root: HTMLElement) {
  const pictures = [...root.querySelectorAll('img')].filter(isShown)
  return Promise.race([
    Promise.allSettled(pictures.map((picture) => picture.decode())),
    new Promise((resolve) => setTimeout(resolve, PATIENCE))
  ])
}

/** Fetch the pictures for the other theme too. They are half of the page's
 *  weight, and most people never switch. */
function fetchPictures(root: HTMLElement) {
  for (const picture of root.querySelectorAll<HTMLImageElement>(
    '[data-thing]:not([hidden]) img'
  )) {
    picture.loading = 'eager'
  }
}

/** Set the page again when its width changes, but not when a phone's toolbar
 *  comes and goes. */
function watchWidth(
  root: HTMLElement,
  signal: AbortSignal,
  onChange: () => void
) {
  let width = root.clientWidth
  let frame = 0
  const observer = new ResizeObserver(() => {
    if (root.clientWidth === width) return
    width = root.clientWidth
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(onChange)
  })
  observer.observe(root)
  signal.addEventListener('abort', () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
  })
}
