import { describe, expect, it } from 'vitest'

import { experiments } from '../content'
import { cast, linkOf, lodgers } from './cast'

describe('Fall In', () => {
  it('has a place for every experiment, and only one', () => {
    const placed = cast.flatMap((c) => [c.id, ...(lodgers[c.id] ?? [])])
    expect(placed.toSorted()).toEqual(experiments.map((e) => e.id).toSorted())
  })

  it('says each title as the playground does', () => {
    for (const { title, lines } of cast) {
      expect(lines.map(([line]) => line).join(' ')).toBe(title)
    }
  })

  // They're told apart by name, all the way down.
  it('gives every toy a name that nothing else has', () => {
    for (const tall of [false, true]) {
      const toys = cast.flatMap(({ world }) =>
        [...(world.toys?.(tall) ?? []), ...(world.rows?.(tall) ?? [])].map(
          ({ name }) => name
        )
      )
      const links = new Set<string>(
        cast.flatMap(({ world }) =>
          (world.spots?.(tall) ?? []).map(({ to }) => to)
        )
      )
      expect(new Set(toys).size).toBe(toys.length)
      expect(toys.filter((name) => links.has(name))).toEqual([])
      expect(toys).not.toContain('portal')
    }
  })

  it('knows the title of everything a picture links to', () => {
    for (const { world } of cast) {
      for (const tall of [false, true]) {
        for (const { to } of world.spots?.(tall) ?? []) {
          expect(linkOf(to).title).not.toBe(to)
        }
      }
    }
  })
})
