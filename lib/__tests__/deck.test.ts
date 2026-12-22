import { describe, expect, it } from 'vitest'

import { deal, DECK, HAND_SIZE, type Table } from '../deck'

/** A small repeatable generator (mulberry32). */
function seeded(seed: number) {
  return () => {
    seed = Math.trunc(seed + 0x6d_2b_79_f5)
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

describe('DECK', () => {
  it('has one card per page, all on this site', () => {
    const hrefs = DECK.map((card) => card.href)
    expect(new Set(hrefs).size).toBe(DECK.length)
    for (const href of hrefs) expect(href).toMatch(/^\/[a-z]/)
  })

  it('has card text that fits on a card, with its keywords closed', () => {
    for (const { text } of DECK) {
      expect(text.length).toBeLessThanOrEqual(64)
      expect(text.split('*').length % 2).toBe(1)
    }
  })
})

describe('deal', () => {
  it('goes through the whole deck before repeating a card', () => {
    for (let seed = 0; seed < 20; seed++) {
      const random = seeded(seed)
      const seen = new Set<string>()
      let table: Table | undefined
      for (let i = 0; i < Math.floor(DECK.length / HAND_SIZE); i++) {
        table = deal(table, random)
        for (const card of table.hand) seen.add(card.href)
      }
      expect(seen.size).toBe(Math.floor(DECK.length / HAND_SIZE) * HAND_SIZE)
    }
  })

  it('never deals a card twice in one hand or in two hands running', () => {
    for (let seed = 0; seed < 20; seed++) {
      const random = seeded(seed)
      let table = deal(undefined, random)
      for (let i = 0; i < 40; i++) {
        const next = deal(table, random)
        const both = [...table.hand, ...next.hand]
        expect(new Set(both).size).toBe(HAND_SIZE * 2)
        table = next
      }
    }
  })
})
