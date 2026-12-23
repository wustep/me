import type * as React from 'react'
import Link from 'next/link'

import { getExperiment } from '../content'
import styles from './Reflow.module.css'
import { silhouettes } from './silhouettes'
import { type Thing, things } from './things'

/**
 * The objects. Each is a link to its experiment, pictured twice (by day and
 * by night) over its own outline, which takes the pointer and carries the
 * ring, so both follow the true shape rather than a box.
 *
 * They start hidden. Until the live layout runs there is nowhere for them to
 * lie, and the ones a phone leaves out are then never downloaded. Nor is the
 * picture for the theme that is off, until somebody reaches for the switch.
 */
export function Cutouts() {
  return things.map((thing) => <Cutout key={thing.id} thing={thing} />)
}

function Cutout({ thing: { id } }: { thing: Thing }) {
  const { title, href } = getExperiment(id)
  const { ratio, centre, outline } = silhouettes[id]
  const points = outline.join(' ')
  const picture = {
    alt: '',
    width: 1000,
    height: Math.round(1000 * ratio),
    loading: 'lazy',
    // Or one picture could go a frame before the other is drawn.
    decoding: 'sync',
    draggable: false,
    onLoad: note
  } as const
  return (
    <Link
      href={href}
      prefetch={false}
      hidden
      draggable={false}
      className={styles.thing}
      data-thing={id}
      aria-label={title}
      aria-keyshortcuts='ArrowUp ArrowDown ArrowLeft ArrowRight'
    >
      <svg
        viewBox={`${-centre[0]} ${-centre[1]} 1 ${ratio}`}
        className={styles.contour}
        aria-hidden='true'
      >
        <polygon className={styles.ring} points={points} />
        <polygon className={styles.ringGap} points={points} />
        <polygon className={styles.hit} points={points} />
      </svg>
      <img className={styles.day} src={`/alt/alt4/${id}.webp`} {...picture} />
      <img
        className={styles.night}
        src={`/alt/alt4/${id}-night.webp`}
        {...picture}
      />
    </Link>
  )
}

/** Note on the object which of its pictures are there: day, night or both. */
function note({ currentTarget: picture }: React.SyntheticEvent<HTMLElement>) {
  const { dataset } = picture.parentElement!
  const light = picture.className === styles.day ? 'day' : 'night'
  dataset.has = dataset.has && dataset.has !== light ? 'both' : light
}
