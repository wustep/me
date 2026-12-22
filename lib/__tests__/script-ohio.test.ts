import { describe, expect, it } from 'vitest'

import {
  CUES,
  FIELD,
  marcherAt,
  MARCHERS,
  sousaphoneAt,
  SPACING
} from '../script-ohio'

const line = Array.from({ length: MARCHERS }, (_, index) => index)

describe('Script Ohio', () => {
  it('starts with everyone behind the Block O', () => {
    expect(marcherAt(1, 0)).toBeUndefined()
    expect(sousaphoneAt(0).x).toBeLessThan(0)
  })

  it('ends with everyone on the field, inside the word', () => {
    for (const index of line) {
      const point = marcherAt(index, CUES.end)!
      expect(point.x).toBeGreaterThanOrEqual(0)
      expect(point.x).toBeLessThanOrEqual(FIELD.width)
      expect(point.y).toBeGreaterThanOrEqual(0)
      expect(point.y).toBeLessThanOrEqual(FIELD.height)
    }
  })

  it('writes the word from the first stroke of the O to the last o', () => {
    const last = marcherAt(MARCHERS - 1, CUES.halt)!
    expect(Math.hypot(last.x - 27, last.y - 6.5)).toBeLessThan(SPACING)
    const first = marcherAt(0, CUES.halt)!
    expect(first.x).toBeGreaterThan(118)
  })

  it('keeps the line evenly spaced and never jumps', () => {
    for (let t = 0; t < CUES.halt; t += 0.1) {
      for (const index of line.slice(1)) {
        const ahead = marcherAt(index - 1, t)
        const behind = marcherAt(index, t)
        if (!ahead || !behind) break
        // Less than the spacing on a bend, never more.
        expect(
          Math.hypot(ahead.x - behind.x, ahead.y - behind.y)
        ).toBeLessThanOrEqual(SPACING + 0.5)
      }
    }
    for (let t = 0; t < CUES.end; t += 1 / 60) {
      const from = sousaphoneAt(t)
      const to = sousaphoneAt(t + 1 / 60)
      expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeLessThan(3)
    }
  })

  it('dots the i, not the h or the o', () => {
    const dot = sousaphoneAt(CUES.end)
    expect(dot.x).toBeGreaterThan(80)
    expect(dot.x).toBeLessThan(87)
    // Above the top of the i's stem, at y 25.
    expect(dot.y).toBeLessThan(18)
  })

  it('is over in a few seconds', () => {
    expect(CUES.end).toBeLessThan(8)
  })
})
