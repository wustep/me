import type { Measured, Piece } from './measure'
import type { Setting } from './typeset'

/** Spring for a word that glides to its new place. */
const RATE = 27
const DAMPING = 0.92

/** How far the underline between two words runs in under both, in em. The same
 *  as in the stylesheet. */
const LAP = 0.02

/** Most words that can be crossing the page's edge at once. */
const GHOSTS = 48

export type Flow = ReturnType<typeof createFlow>

/**
 * Moves the page's own words to where the setting wants them.
 *
 * A word's place is a distance along one endless line that wraps at the edges
 * of the page. A word that changes lines therefore slides off the right edge
 * and back in one line down, the way the text reads, rather than flying
 * across the page.
 */
export function createFlow(
  text: Measured,
  width: number,
  passage: HTMLElement,
  ghosts: HTMLElement
) {
  const { words, pieces, start, line, em, top } = text
  const { count } = words

  // The page is set to exact proportions but drawn on whole pixels, so that
  // every line is as crisp as the next.
  const grid = window.devicePixelRatio || 1
  const rowTop = (row: number) =>
    Math.round((top + row * line) * grid) / grid - top

  // Where each word is headed, and how far it still has to go.
  const goal = new Float64Array(count)
  const offset = new Float64Array(count)
  const speed = new Float64Array(count)
  const stretch = new Float64Array(count).fill(1)

  const pool: { el: HTMLElement; piece: Piece | null; join: number }[] = []
  let used = 0
  let loose = false

  for (let i = 0; i < count; i++) {
    goal[i] = text.from.line[i]! * width + text.from.x[i]!
  }

  /**
   * Give every word a new goal. While something moves they go straight there,
   * so that every frame is a clean page. Once all is still they may glide, and
   * a word that is gliding goes on doing so unless its goal moves again.
   */
  function aim(setting: Setting, glide: boolean) {
    for (let m = 0; m < setting.count; m++) {
      const last = setting.last[m]!
      const gap = setting.gap[m]!
      const scale = setting.scale[m]!
      let i = setting.first[m]!
      let at = setting.line[m]! * width + setting.left[m]! + setting.indent[m]!
      if (i < last) at -= words.bearing[i]! * scale
      for (; i < last; i++) {
        if (glide) offset[i] = offset[i]! + goal[i]! - at
        else if (Math.abs(goal[i]! - at) > 0.01) {
          offset[i] = 0
          speed[i] = 0
        }
        goal[i] = at
        stretch[i] = scale
        at += words.width[i]! * scale + words.space[i]! * gap
      }
    }
  }

  /** How much of the words of a line lies between two points of it, in px. */
  function inkOn(row: number, from: number, to: number) {
    let sum = 0
    for (let i = 0; i < count; i++) {
      const left = goal[i]! - row * width
      const right = left + words.width[i]! * stretch[i]!
      if (left < width) {
        sum += Math.max(0, Math.min(right, to) - Math.max(left, from))
      }
    }
    return sum
  }

  /** Where the words of a link are headed, if that is all one line. */
  function placeOf(link: Element | null) {
    const own = pieces.filter(({ el }) => link?.contains(el))
    const rows = own.map(({ word }) => Math.floor(goal[word]! / width))
    const row = rows[0]
    if (row === undefined || rows.some((other) => other !== row)) return null
    const leftOf = ({ word, inset }: Piece) =>
      goal[word]! - row * width + inset * stretch[word]!
    const last = own.at(-1)!
    return {
      row,
      left: leftOf(own[0]!),
      right: leftOf(last) + last.width * stretch[last.word]!
    }
  }

  /** Bring every word a little closer to its goal. */
  function advance(seconds: number) {
    let busy = false
    const steps = Math.max(1, Math.ceil(seconds * 120))
    const dt = seconds / steps
    for (let i = 0; i < count; i++) {
      let o = offset[i]!
      let v = speed[i]!
      if (o === 0 && v === 0) continue
      for (let s = 0; s < steps; s++) {
        v += (-RATE * RATE * o - 2 * DAMPING * RATE * v) * dt
        o += v * dt
      }
      if (Math.abs(o) < 0.15 && Math.abs(v) < 6) {
        o = 0
        v = 0
      } else busy = true
      offset[i] = o
      speed[i] = v
    }
    return busy
  }

  /** Draw a word a second time, for the half that has crossed the edge. */
  function haunt(piece: Piece, x: number, y: number, scale: number) {
    if (used >= GHOSTS) return
    let ghost = pool[used]
    if (!ghost) {
      ghost = { el: document.createElement('span'), piece: null, join: 0 }
      ghosts.append(ghost.el)
      pool.push(ghost)
    }
    used++
    const { el } = ghost
    if (ghost.piece !== piece) {
      ghost.piece = piece
      el.textContent = piece.el.textContent
      el.className = piece.el.className
      el.toggleAttribute('data-joins', piece.joins)
      el.style.fontWeight = piece.weight
      el.style.fontStyle = piece.slant
    }
    if (ghost.join !== piece.join) {
      ghost.join = piece.join
      el.style.setProperty('--join', String(piece.join))
    }
    el.style.transform = matrix(x, y, scale)
    el.style.display = 'block'
  }

  /** Carry the underline over to the next word while that is beside it. */
  function join(piece: Piece, next: Piece, gap: number, scale: number) {
    const near = gap > 0 && gap < em * 0.5
    const reach = near ? gap / scale + 2 * LAP * em : 0
    const rounded = Math.round((reach / piece.joint) * 100) / 100
    if (rounded === piece.join) return
    piece.join = rounded
    piece.el.style.setProperty('--join', String(rounded))
    next.el.toggleAttribute('data-joined', near)
  }

  /**
   * Browsers look for a phrase within one box of text, and here every word has
   * its own. While somebody searches, the words are therefore plain inline text
   * again, each shifted to where it already was.
   */
  function loosen() {
    if (loose) return
    loose = true
    passage.dataset.loose = ''
    const box = passage.getBoundingClientRect()
    const row = Number.parseFloat(passage.style.lineHeight)
    const rects = pieces.map(({ el }) => el.getBoundingClientRect())
    for (const [p, { el, x, y }] of pieces.entries()) {
      const { left, top, height } = rects[p]!
      el.style.left = `${x - (left - box.left)}px`
      el.style.top = `${y + (row - height) / 2 - (top - box.top)}px`
    }
  }

  function tighten() {
    if (!loose) return
    loose = false
    delete passage.dataset.loose
    for (const { el } of pieces) {
      el.style.left = ''
      el.style.top = ''
    }
  }

  /** Put every word where it is now. */
  function draw() {
    tighten()
    const shown = used
    used = 0
    for (let i = 0; i < count; i++) {
      const at = goal[i]! + offset[i]!
      const scale = stretch[i]!
      const row = Math.floor(at / width)
      const x = at - row * width
      const y = rowTop(row)
      for (let p = start[i]!; p < start[i + 1]!; p++) {
        const piece = pieces[p]!
        if (piece.joins) {
          const next = goal[i + 1]! + offset[i + 1]!
          const same = next < (row + 1) * width
          const gap = same ? next - at - words.width[i]! * scale : 0
          join(piece, pieces[p + 1]!, gap, scale)
        }
        const left = x + piece.inset * scale
        write(piece, left, y, scale)
        // Crossing the edge: the rest of the word comes in a line further on.
        if (left + piece.width * scale > width) {
          haunt(piece, left - width, rowTop(row + 1), scale)
        } else if (left < 0) {
          haunt(piece, left + width, rowTop(row - 1), scale)
        }
      }
    }
    for (let g = used; g < shown; g++) pool[g]!.el.style.display = 'none'
  }

  function destroy() {
    tighten()
    for (const { el } of pool) el.remove()
    for (const { el } of pieces) {
      el.style.transform = ''
      el.style.removeProperty('--join')
      delete el.dataset.joined
    }
  }

  return {
    aim,
    advance,
    draw,
    rowTop,
    inkOn,
    placeOf,
    loosen,
    tighten,
    destroy
  }
}

function matrix(x: number, y: number, scale: number) {
  return `matrix(${scale.toFixed(4)},0,0,1,${x.toFixed(2)},${y.toFixed(2)})`
}

function write(piece: Piece, x: number, y: number, scale: number) {
  if (piece.x === x && piece.y === y && piece.scale === scale) return
  piece.x = x
  piece.y = y
  piece.scale = scale
  piece.el.style.transform = matrix(
    x - piece.naturalX,
    y - piece.naturalY,
    scale
  )
}
