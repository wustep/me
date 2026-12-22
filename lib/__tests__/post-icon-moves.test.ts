import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { ICON_MOVES, moveForIcon } from '../post-icon-moves'

const css = readFileSync(
  path.join(process.cwd(), 'styles/post-icons.css'),
  'utf8'
)

/** Every offset the keyframes of a move set, with the transform at each. */
function keyframesOf(move: string) {
  const start = css.indexOf(`@keyframes post-icon-${move} {`)
  if (start === -1) return undefined
  const end = css.indexOf('\n}', start)
  const frames = new Map<number, string>()
  for (const [, offsets, body] of css
    .slice(css.indexOf('{', start) + 1, end)
    .matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const transform = /transform:\s*([^;]+);/.exec(body!)?.[1]
    if (!transform) continue
    for (const offset of offsets!.split(',')) {
      const name = offset.trim()
      const at =
        name === 'from' ? 0 : name === 'to' ? 100 : Number.parseFloat(name)
      frames.set(at, transform)
    }
  }
  return frames
}

describe('moveForIcon', () => {
  it('gives a post icon its own move', () => {
    expect(moveForIcon('🎲')).toBe('roll')
    expect(moveForIcon('🐢')).toBe('plod')
  })

  it('ignores emoji selectors, skin tones and who is pictured', () => {
    expect(moveForIcon('▶️')).toBe('press')
    expect(moveForIcon('▶')).toBe('press')
    expect(moveForIcon('❤️‍🩹')).toBe('beat')
    expect(moveForIcon('😶‍🌫️')).toBe('drift')
    expect(moveForIcon('👋🏽')).toBe('wave')
    expect(moveForIcon('👩🏻‍💻')).toBe('type')
    expect(moveForIcon('👨‍🎓')).toBe('jump')
  })

  it('nudges anything else', () => {
    expect(moveForIcon('🦖')).toBe('nudge')
    expect(moveForIcon('')).toBe('nudge')
    expect(moveForIcon(null)).toBe('nudge')
  })
})

describe('styles/post-icons.css', () => {
  it.each(ICON_MOVES)('%s has keyframes that start and end at rest', (move) => {
    const frames = keyframesOf(move)
    expect(frames).toBeDefined()
    // A whole turn is at rest too.
    const atRest = /^none$|rotateY?\((0|360)deg\)$/
    expect(frames!.get(0)).toMatch(atRest)
    expect(frames!.get(100)).toMatch(atRest)
  })

  it.each(ICON_MOVES.filter((move) => move !== 'nudge'))(
    '%s is wired to its keyframes',
    (move) => {
      expect(css).toContain(
        `[data-move='${move}'] {\n    animation: post-icon-${move} `
      )
    }
  )
})
