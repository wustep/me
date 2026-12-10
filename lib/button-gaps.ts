import { type Decoration, type ExtendedRecordMap } from 'notion-types'

import { mapRecordMapRichText } from './rich-text'

/**
 * Spaces beside a button keep no highlight.
 *
 * A highlighted link renders as a solid button (see "Turn links with
 * background colors into cool buttons" in styles/wustep.css). Notion often
 * carries the highlight onto a space typed after the link, so that space
 * renders as a highlight span of its own: a pale sliver stuck to the edge of
 * the button. CSS can't tell a span that holds only whitespace from one that
 * holds text, so this drops the highlight from such a space when it touches a
 * button. Highlighted text, the spaces inside it and the buttons themselves
 * keep theirs. The Notion source is left as written.
 */

type Format = NonNullable<Decoration[1]>[number]

/** Decorations react-notion-x renders as a `.notion-link`. */
const LINK_FORMATS = new Set(['a', 'p', '‣'])

function isBackground(format: Format): boolean {
  return (
    format[0] === 'h' &&
    typeof format[1] === 'string' &&
    format[1].endsWith('_background')
  )
}

function isLink(format: Format): boolean {
  return LINK_FORMATS.has(format[0])
}

function isButton(decoration: Decoration | undefined): boolean {
  const formats = decoration?.[1]
  return !!formats?.some(isBackground) && formats.some(isLink)
}

/** Whitespace with a highlight and no link: invisible but for its color. */
function isHighlightedGap(decoration: Decoration): boolean {
  const [text, formats] = decoration
  return (
    typeof text === 'string' &&
    text.trim() === '' &&
    !!formats?.some(isBackground) &&
    !formats.some(isLink)
  )
}

/**
 * Drop the highlight from whitespace that touches a button in a run of
 * Notion rich text. A run of several such spaces counts as one gap. Returns
 * the same array when there is nothing to change.
 */
export function unhighlightButtonGaps(decorations: Decoration[]): Decoration[] {
  if (!Array.isArray(decorations)) return decorations

  let next: Decoration[] | undefined
  let start = 0
  while (start < decorations.length) {
    if (!isHighlightedGap(decorations[start]!)) {
      start++
      continue
    }

    let end = start
    while (end < decorations.length && isHighlightedGap(decorations[end]!)) {
      end++
    }

    if (isButton(decorations[start - 1]) || isButton(decorations[end])) {
      next ??= [...decorations]
      for (let i = start; i < end; i++) {
        const [text, formats] = decorations[i]!
        const kept = formats!.filter((format) => !isBackground(format))
        next[i] = (kept.length ? [text, kept] : [text]) as Decoration
      }
    }

    start = end
  }

  return next ?? decorations
}

/**
 * A copy of `recordMap` without highlights on the spaces beside its buttons,
 * for rendering. Blocks without such spaces are shared with the original, and
 * the original is returned as is when no block changes.
 */
export function unhighlightRecordMapButtonGaps(
  recordMap: ExtendedRecordMap
): ExtendedRecordMap {
  return mapRecordMapRichText(recordMap, unhighlightButtonGaps)
}
