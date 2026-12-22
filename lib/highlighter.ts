/**
 * The pens in the pack, in the order they get picked up. Their colors are in
 * styles/highlighter.css.
 */
export const PENS = ['yellow', 'pink', 'green', 'orange', 'blue'] as const

export type Pen = (typeof PENS)[number]

/** The pen after this one, going back to the first after the last. */
export function nextPen(pen: Pen): Pen {
  return PENS[(PENS.indexOf(pen) + 1) % PENS.length]!
}

/** Any pen from the pack. */
export function anyPen(random: () => number = Math.random): Pen {
  return PENS[Math.floor(random() * PENS.length)]!
}
