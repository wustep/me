import {
  type Block,
  type Decoration,
  type ExtendedRecordMap
} from 'notion-types'
import { getBlockValue } from 'notion-utils'

/**
 * Rewrites a run of Notion rich text for display. Return the same array when
 * nothing changes, so unchanged blocks stay shared with the original.
 */
export type RichTextTransform = (
  decorations: Decoration[],
  block: Block
) => Decoration[]

/** Rich-text properties that hold a block's own text. Other properties (URLs,
 *  sources, languages, a database row's own fields) are left alone. */
const TEXT_PROPERTIES = ['title', 'caption']

function mapBlockRichText(block: Block, transform: RichTextTransform): Block {
  if (!block.properties) return block

  const properties = block.properties as Record<string, Decoration[]>
  // A simple table keeps each cell under its column's id.
  const keys =
    block.type === 'table_row' ? Object.keys(properties) : TEXT_PROPERTIES

  let next: Record<string, Decoration[]> | undefined
  for (const key of keys) {
    const value = properties[key]
    if (!value) continue
    const mapped = transform(value, block)
    if (mapped !== value) {
      next ??= { ...properties }
      next[key] = mapped
    }
  }

  return next ? ({ ...block, properties: next } as Block) : block
}

/**
 * A copy of `recordMap` with `transform` applied to every block's rich text.
 * Blocks it leaves alone are shared with the original, and the original is
 * returned as is when no block changes.
 */
export function mapRecordMapRichText(
  recordMap: ExtendedRecordMap,
  transform: RichTextTransform
): ExtendedRecordMap {
  if (!recordMap?.block) return recordMap

  let blocks: ExtendedRecordMap['block'] | undefined
  for (const [id, box] of Object.entries(recordMap.block)) {
    const block = getBlockValue(box)
    if (!block) continue
    const mapped = mapBlockRichText(block, transform)
    if (mapped === block) continue

    blocks ??= { ...recordMap.block }
    // Notion boxes a block as { role, value } or { role, value: { role, value } }.
    const inner = box.value as { value?: unknown }
    blocks[id] = (
      inner.value
        ? { ...box, value: { ...inner, value: mapped } }
        : { ...box, value: mapped }
    ) as ExtendedRecordMap['block'][string]
  }

  return blocks ? { ...recordMap, block: blocks } : recordMap
}
