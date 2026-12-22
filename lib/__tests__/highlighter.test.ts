import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { anyPen, nextPen, type Pen, PENS } from '../highlighter'

const css = readFileSync(
  path.join(process.cwd(), 'styles/highlighter.css'),
  'utf8'
)

/** The value of `name` in the rule with exactly this selector. */
function valueIn(selector: string, name: string) {
  const start = css.indexOf(`\n${selector} {`)
  if (start === -1) return undefined
  const rule = css.slice(start, css.indexOf('}', start))
  const at = rule.indexOf(`${name}: `)
  if (at === -1) return undefined
  return rule.slice(at + name.length + 2, rule.indexOf(';', at))
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255
    return channel <= 0.040_45
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string) {
  const [dark, light] = [luminance(a), luminance(b)].toSorted((x, y) => x - y)
  return (light! + 0.05) / (dark! + 0.05)
}

/** Where a theme sets a pen. Yellow is the default, so it has no selector. */
function selectorFor(pen: Pen, theme: '' | '.dark-mode') {
  if (pen === 'yellow') return theme || ':root'
  return `:root[data-pen='${pen}'] ${theme}`.trim()
}

describe('pens', () => {
  it('goes through the whole pack before repeating', () => {
    const used: Pen[] = [PENS[0]]
    while (used.length < PENS.length) used.push(nextPen(used.at(-1)!))
    expect(new Set(used).size).toBe(PENS.length)
    expect(nextPen(used.at(-1)!)).toBe(PENS[0])
  })

  it('can start on any pen', () => {
    expect(anyPen(() => 0)).toBe(PENS[0])
    expect(anyPen(() => 0.999)).toBe(PENS.at(-1))
  })
})

describe('styles/highlighter.css', () => {
  it.each(PENS)('the %s pen keeps its text readable in both themes', (pen) => {
    for (const theme of ['', '.dark-mode'] as const) {
      const color = valueIn(selectorFor(pen, theme), '--pen')
      const ink = valueIn(theme || ':root', '--pen-ink')
      expect(color).toMatch(/^#[\da-f]{6}$/)
      expect(contrast(color!, ink!)).toBeGreaterThanOrEqual(7)
    }
  })
})
