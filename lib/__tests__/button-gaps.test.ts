import { type Decoration, type ExtendedRecordMap } from 'notion-types'
import { describe, expect, it } from 'vitest'

import {
  unhighlightButtonGaps,
  unhighlightRecordMapButtonGaps
} from '../button-gaps'

const box = (value: Record<string, unknown>) => ({ role: 'reader', value })
const recordMapWith = (blocks: Record<string, unknown>) =>
  ({ block: blocks }) as unknown as ExtendedRecordMap
const title = (recordMap: ExtendedRecordMap, id: string) =>
  (recordMap.block[id]!.value as any).properties.title

const run = (value: unknown) => value as Decoration[]

describe('unhighlightButtonGaps', () => {
  it('drops the highlight from the space after a button (/oct-25)', () => {
    // The Prev/Next row on /oct-25, as Notion returns it.
    const value = run([
      [
        'Prev issue',
        [
          ['a', 'https://wustep.me/april-25'],
          ['h', 'blue_background']
        ]
      ],
      [' ', [['h', 'blue_background']]],
      [' '],
      [
        'Next issue',
        [
          ['a', 'https://wustep.me/aug-26'],
          ['h', 'teal_background']
        ]
      ]
    ])

    expect(unhighlightButtonGaps(value)).toEqual([
      value[0],
      [' '],
      [' '],
      value[3]
    ])
  })

  it('drops it before a button, and with the link outside the highlight', () => {
    const value = run([
      ['see '],
      [' ', [['h', 'red_background']]],
      [
        'Demo',
        [
          ['h', 'red_background'],
          ['a', 'https://example.com']
        ]
      ]
    ])

    expect(unhighlightButtonGaps(value)[1]).toEqual([' '])
  })

  it('keeps the space’s other formatting', () => {
    const value = run([
      [
        'Go',
        [
          ['a', '/x'],
          ['h', 'blue_background']
        ]
      ],
      [' ', [['b'], ['h', 'blue_background']]]
    ])

    expect(unhighlightButtonGaps(value)[1]).toEqual([' ', [['b']]])
  })

  it('treats a run of highlighted spaces as one gap', () => {
    const value = run([
      [
        'Go',
        [
          ['a', '/x'],
          ['h', 'blue_background']
        ]
      ],
      [' ', [['h', 'blue_background']]],
      [' ', [['i'], ['h', 'teal_background']]]
    ])

    expect(unhighlightButtonGaps(value).slice(1)).toEqual([
      [' '],
      [' ', [['i']]]
    ])
  })

  it('counts page mentions as buttons', () => {
    const value = run([
      [
        '‣',
        [
          ['p', 'page-id'],
          ['h', 'gray_background']
        ]
      ],
      [' ', [['h', 'gray_background']]]
    ])

    expect(unhighlightButtonGaps(value)[1]).toEqual([' '])
  })

  it('keeps a highlighted space inside highlighted text', () => {
    // Split by bold and italic, the space between still joins one highlight.
    const value = run([
      ['bold', [['b'], ['h', 'yellow_background']]],
      [' ', [['h', 'yellow_background']]],
      ['italic', [['i'], ['h', 'yellow_background']]]
    ])

    expect(unhighlightButtonGaps(value)).toBe(value)
  })

  it('keeps highlighted text beside a button, spaces and all', () => {
    const value = run([
      [
        'Go',
        [
          ['a', '/x'],
          ['h', 'blue_background']
        ]
      ],
      [' and read on', [['h', 'blue_background']]]
    ])

    expect(unhighlightButtonGaps(value)).toBe(value)
  })

  it('keeps a highlighted space that only touches a plain link', () => {
    const value = run([
      ['link', [['a', '/x']]],
      [' ', [['h', 'blue_background']]],
      ['text', [['h', 'blue_background']]]
    ])

    expect(unhighlightButtonGaps(value)).toBe(value)
  })

  it('leaves text colors alone', () => {
    const value = run([
      [
        'Go',
        [
          ['a', '/x'],
          ['h', 'blue_background']
        ]
      ],
      [' ', [['h', 'blue']]]
    ])

    expect(unhighlightButtonGaps(value)).toBe(value)
  })

  it('returns the same array when nothing changes', () => {
    const value = run([
      [
        'Prev issue',
        [
          ['a', '/jan-25'],
          ['h', 'blue_background']
        ]
      ],
      ['  '],
      [
        'Next issue',
        [
          ['a', '/oct-25'],
          ['h', 'teal_background']
        ]
      ]
    ])

    expect(unhighlightButtonGaps(value)).toBe(value)
  })
})

describe('unhighlightRecordMapButtonGaps', () => {
  const buttons = run([
    [
      'Prev',
      [
        ['a', '/a'],
        ['h', 'blue_background']
      ]
    ],
    [' ', [['h', 'blue_background']]]
  ])

  it('fixes text blocks and simple-table cells without mutating', () => {
    const recordMap = recordMapWith({
      a: box({ id: 'a', type: 'text', properties: { title: buttons } }),
      b: box({ id: 'b', type: 'table_row', properties: { col: buttons } })
    })
    const before = JSON.stringify(recordMap)

    const fixed = unhighlightRecordMapButtonGaps(recordMap)

    expect(title(fixed, 'a')[1]).toEqual([' '])
    expect((fixed.block.b!.value as any).properties.col[1]).toEqual([' '])
    expect(JSON.stringify(recordMap)).toBe(before)
  })

  it('returns the same record map when no block changes', () => {
    const recordMap = recordMapWith({
      a: box({ id: 'a', type: 'text', properties: { title: [['plain']] } })
    })

    expect(unhighlightRecordMapButtonGaps(recordMap)).toBe(recordMap)
  })

  it('handles the doubly boxed block shape', () => {
    const recordMap = recordMapWith({
      a: {
        role: 'reader',
        value: box({ id: 'a', type: 'text', properties: { title: buttons } })
      }
    })

    const fixed = unhighlightRecordMapButtonGaps(recordMap)

    expect((fixed.block.a!.value as any).value.properties.title[1]).toEqual([
      ' '
    ])
  })
})
