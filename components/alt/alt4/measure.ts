import type { Words } from './typeset'
import { whiteAround } from './ink'

/** One element of a word. “philosophy” and the full stop after it are two. */
export type Piece = {
  el: HTMLElement
  /** The word it belongs to, and how far into it this piece starts. */
  word: number
  inset: number
  width: number
  /** Where the browser's own layout put it, inside the passage. */
  naturalX: number
  naturalY: number
  /** Width of the unseen stop that carries its underline to the next word. */
  joint: number
  /** Underline runs on into the next word. */
  joins: boolean
  /** Its style, for a copy that has left its heading or list. */
  weight: string
  slant: string
  /** What was last written to the element. */
  x: number
  y: number
  scale: number
  join: number
}

export type Measured = {
  words: Words
  pieces: Piece[]
  /** First piece of each word, with one extra entry at the end. */
  start: Int16Array
  em: number
  line: number
  /** Top of the passage in the document. */
  top: number
  /** All the words in a row, with their spaces. */
  length: number
  /** Where the browser's plain layout had each word, as a line and an x. */
  from: { line: Int16Array; x: Float64Array }
}

/** Points and commas hang into the margin so the edge looks straight. */
const HANG: Record<string, number> = { '.': 0.8, ',': 0.8, '!': 0.15 }

/** Room before a part of the page begins, in spaces, so it can be found at a
 *  glance. */
const PART_SPACE = 2.4

/** Line height and letter spacing in em, the same as in the stylesheet. */
const LINE = 0.96
const TRACKING = -0.012

/** Words are measured this large, in px, where no rounding shows. */
const SAMPLE = 1000
/** A word drawn this much wider or narrower than it measures, in em, is really
 *  another width: tracked type has no “fi”, but a canvas joins them. */
const MISFIT = 0.02

/**
 * Note where every word is, turn them all into boxes that can be moved, and
 * work out their sizes. There must be no transforms on them.
 *
 * The sizes come from the font, not from the boxes. Each browser rounds those
 * in its own way, and a hair either way can break a line somewhere else and
 * so set the rest of the page differently.
 */
export function measure(passage: HTMLElement, em: number): Measured {
  const elements = [...passage.querySelectorAll<HTMLElement>('[data-w]')]
  const plain =
    passage.dataset.live === undefined
      ? [passage, ...elements].map((el) => el.getBoundingClientRect())
      : null
  passage.dataset.live = ''
  const line = LINE * em
  // The browser rounds a word's own place to whole pixels before it moves the
  // word, so its lines have to be whole pixels apart. The page's needn't be.
  const density = window.devicePixelRatio || 1
  const grid = Number.isInteger(density) ? 1 : density
  passage.style.lineHeight = `${Math.round(line * grid) / grid}px`
  const box = passage.getBoundingClientRect()

  const context = document.createElement('canvas').getContext('2d')!
  const widthOf = (text: string) =>
    (context.measureText(text).width / SAMPLE + TRACKING * text.length) * em

  const count = elements.filter((el) => el.dataset.w !== 'glue').length
  const words: Words = {
    count,
    width: new Float64Array(count),
    space: new Float64Array(count),
    bearing: new Float64Array(count),
    hang: new Float64Array(count),
    tied: new Uint8Array(count),
    weak: new Float64Array(count)
  }
  const pieces: Piece[] = []
  const start = new Int16Array(count + 1)
  const from = { line: new Int16Array(count), x: new Float64Array(count) }

  let word = -1
  for (const [e, el] of elements.entries()) {
    const text = el.textContent ?? ''
    const glued = el.dataset.w === 'glue'
    const rect = el.getBoundingClientRect()
    const part = el.closest('[data-part]')
    const style = getComputedStyle(el)
    const face = `${style.fontStyle} ${style.fontWeight}`
    context.font = `${face} ${SAMPLE}px ${style.fontFamily}`

    // As the browser made it, whose idea of an em may be a hair off.
    const own = (rect.width / Number.parseFloat(style.fontSize)) * em
    const wide = widthOf(text)
    const width = Math.abs(wide - own) < MISFIT * em ? wide : own
    const space = widthOf(' ')

    const previous = pieces.at(-1)
    let inset = 0
    if (glued) {
      // Boxes don't kern with each other, so tuck the stop under a “y” here.
      const whole = previous?.el.textContent ?? ''
      const kern = widthOf(whole + text) - widthOf(whole) - wide
      inset = words.width[word]! + kern
    } else {
      word++
      start[word] = pieces.length
      words.space[word] = space
      words.bearing[word] = whiteAround(face, text).before * em
      if (plain) {
        const was = plain[e + 1]!
        from.x[word] = was.left - plain[0]!.left
        from.line[word] = Math.round((was.top - plain[1]!.top) / line)
      }
      if (part && word > 0 && part.querySelector('[data-w]') === el) {
        words.space[word - 1] = space * PART_SPACE
      }
    }
    words.width[word] = inset + width

    const last = text.at(-1) ?? ''
    const hang = HANG[last]
    words.hang[word] =
      hang === undefined
        ? whiteAround(face, text).after * em
        : (widthOf(last) - TRACKING * em) * hang
    words.tied[word] = el.dataset.w === 'tie' ? 1 : 0
    words.weak[word] =
      el.dataset.w === 'near' ? 14 : /^(I|a|&|\+)$/.test(text) ? 4 : 0

    pieces.push({
      el,
      word,
      inset,
      width,
      naturalX: rect.left - box.left,
      naturalY: rect.top - box.top,
      joint: widthOf('.'),
      joins: el.dataset.joins !== undefined,
      weight: style.fontWeight,
      slant: style.fontStyle,
      x: Number.NaN,
      y: Number.NaN,
      scale: Number.NaN,
      join: Number.NaN
    })
  }
  start[count] = pieces.length

  let length = 0
  for (let i = 0; i < count; i++) length += words.width[i]! + words.space[i]!
  return {
    words,
    pieces,
    start,
    em,
    line,
    top: box.top + window.scrollY,
    length,
    from
  }
}
