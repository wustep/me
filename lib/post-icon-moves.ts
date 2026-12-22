/**
 * Which move a post's icon makes when you reach for it. Each move is a set of
 * keyframes in styles/post-icons.css named `post-icon-<move>`.
 */
export type IconMove =
  | 'beat'
  | 'chat'
  | 'dab'
  | 'dizzy'
  | 'drift'
  | 'fall'
  | 'grow'
  | 'hop'
  | 'inch'
  | 'jump'
  | 'lumber'
  | 'nod'
  | 'nudge'
  | 'open'
  | 'peek'
  | 'plod'
  | 'press'
  | 'rev'
  | 'roll'
  | 'shiver'
  | 'toot'
  | 'turn'
  | 'type'
  | 'wave'
  | 'whirr'

/** The icons of the posts, in the order /site lists them. */
const MOVES: Record<string, IconMove> = {
  '💬': 'chat',
  '🫣': 'peek',
  '🧑‍🎓': 'jump',
  '🐛': 'inch',
  '📕': 'open',
  '🤕': 'dizzy',
  '👋': 'wave',
  '🏍': 'rev',

  '📊': 'grow',
  '🎲': 'roll',
  '🎨': 'dab',
  '🧑‍💻': 'type',
  '🐢': 'plod',
  '👤': 'turn',
  '👻': 'drift',
  '🧑‍🎨': 'dab',
  '🎺': 'toot',
  '🐻': 'lumber',

  '🎧': 'nod',
  '💭': 'drift',
  '🐇': 'hop',
  '😶‍🌫': 'drift',
  '🍂': 'fall',
  '❤‍🩹': 'beat',
  '▶': 'press',

  '🪞': 'turn',
  '🤖': 'whirr',
  '☃': 'shiver',

  // Index pages
  '📔': 'open',
  '💻': 'type'
}

export const ICON_MOVES = [...new Set<IconMove>(Object.values(MOVES)), 'nudge']

/**
 * Notion stores the same picture several ways: with or without the "draw as
 * emoji" selector, in five skin tones, and as a man, a woman or a person.
 * They should all move alike.
 */
function normalizeIcon(icon: string) {
  return icon
    .replaceAll('\uFE0F', '')
    .replaceAll(/\p{Emoji_Modifier}/gu, '')
    .replace('👨', '🧑')
    .replace('👩', '🧑')
}

/**
 * The move for an icon, by its emoji. Anything without one of its own (a new
 * post, or an uploaded image such as the Notion logo) gets a small nudge.
 */
export function moveForIcon(icon: string | null | undefined): IconMove {
  return (icon && MOVES[normalizeIcon(icon)]) || 'nudge'
}
