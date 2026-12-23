import type { Box, Layout } from './studio'

/**
 * As in Repaint.module.css: the painting above the names, or beside them where
 * there is nothing to point with or a label would cut into his face.
 */
export const UPRIGHT = '(max-width: 1100px) and (max-aspect-ratio: 1/1)'
export const SIDEWAYS =
  '(hover: none) and (min-aspect-ratio: 1001/1000), ' +
  '(max-width: 1240px) and (max-height: 730px) and (min-aspect-ratio: 1001/1000)'

/** On a desk, labels go under the painting in windows squarer than this. */
export const BELOW = '(max-aspect-ratio: 13/9)'

const matches = (query: string) => window.matchMedia(query).matches

/** Whether names are scrolled past the painting rather than pointed at. */
export const scrolls = () => matches(UPRIGHT) || matches(SIDEWAYS)

/** Below this many pixels across, a picture gets fewer, larger strokes. */
const SMALL = 560

export type Parts = {
  canvas: HTMLElement
  /** The square the picture is painted in, and the label beside it. */
  frame: HTMLElement
  label: HTMLElement
  column: HTMLElement
}

/** How far down the window a name is painted when it is scrolled there. */
export function readingLine(column: HTMLElement) {
  if (matches(UPRIGHT)) return column.offsetTop + 46
  // Beside the painting it is where the first name starts out.
  return column.querySelector<HTMLElement>('nav + ul')!.offsetTop - 2
}

/** Settles when the words are in their own font, and so their final size. */
export function lettered(column: HTMLElement) {
  const { fontFamily } = getComputedStyle(column)
  return Promise.allSettled(
    [400, 600].map((weight) =>
      document.fonts.load(`${weight} 1em ${fontFamily}`)
    )
  )
}

/** Read from the page where the picture goes and where it must not. */
export function measure({ canvas, frame, label, column }: Parts): Layout {
  const cloth = canvas.getBoundingClientRect()
  const within = (rect: DOMRect): Box => ({
    x: rect.x - cloth.x,
    y: rect.y - cloth.y,
    width: rect.width,
    height: rect.height
  })
  const far = 4000
  const { x, y, width: size } = within(frame.getBoundingClientRect())
  const layout: Layout = {
    width: cloth.width,
    height: cloth.height,
    place: { x, y, size },
    bare: [],
    small: size < SMALL,
    corner: false
  }
  if (matches(UPRIGHT)) {
    // Below the picture there are only names.
    layout.bare.push({ x: -far, y: y + size, width: far * 2, height: far })
    return layout
  }
  if (matches(SIDEWAYS)) {
    const { right } = column.getBoundingClientRect()
    const edge = right - cloth.x + 12
    layout.bare.push({ x: -far, y: -far, width: edge + far, height: far * 3 })
    return layout
  }

  // Paint may come as close as the words let it, and no closer.
  let names = 0
  let above = 0
  for (const word of column.querySelectorAll('h1, header p, li a')) {
    const text = document.createRange()
    text.selectNodeContents(word)
    const edge = text.getBoundingClientRect().right - cloth.x
    if (word.closest('header, nav')) above = Math.max(above, edge)
    else names = Math.max(names, edge)
  }
  const pages = within(column.querySelector('nav')!.getBoundingClientRect())
  const words = within(label.getBoundingClientRect())
  const gap = 50
  layout.corner = !matches(BELOW)
  layout.bare.push(
    { x: -far, y: -far, width: names + 40 + far, height: far * 3 },
    {
      x: -far,
      y: -far,
      width: above + 34 + far,
      height: pages.y + pages.height + 10 + far,
      round: 40
    },
    layout.corner
      ? {
          x: words.x - gap,
          y: words.y - gap,
          width: far,
          height: far,
          round: 90
        }
      : { x: -far, y: words.y - 18, width: far * 2, height: far }
  )
  return layout
}
