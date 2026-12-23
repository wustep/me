import { describe, expect, it } from 'vitest'

import { worlds } from '../worlds'
import { eyeAt, eyeWithin, planFall, SAFE, viewOf } from './camera'

const windows = [
  [320, 568],
  [390, 664],
  [390, 844],
  [844, 390],
  [1024, 1366],
  [1440, 900],
  [2560, 1080]
] as const

describe('the camera', () => {
  it('keeps what matters in a picture clear of the words', () => {
    for (const [width, height] of windows) {
      const lid = 64
      const sill = 130
      const { scale, middle, tall } = viewOf(width, height, { lid, sill })
      const { w, top, h } = tall ? SAFE.tall : SAFE.wide
      expect(w * scale).toBeLessThanOrEqual(width + 1e-6)
      expect(middle + top * scale).toBeGreaterThanOrEqual(lid - 1e-6)
      expect(middle + (top + h) * scale).toBeLessThanOrEqual(
        height - sill + 1e-6
      )
    }
  })

  it('ends every fall exactly where the next world is at rest', () => {
    for (const [width, height] of windows) {
      const view = viewOf(width, height)
      const legs = planFall(
        worlds.map((world) => world.portal(view.tall)),
        view
      )
      for (const leg of legs) {
        const { z, x, y } = eyeWithin(leg, eyeAt(leg, 1))
        expect(z).toBeCloseTo(1, 9)
        expect(x).toBeCloseTo(0, 6)
        expect(y).toBeCloseTo(0, 6)
      }
    }
  })
})
