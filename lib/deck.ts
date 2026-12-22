import type { IllustrationId } from '@/components/wustep/lenses/types'

/**
 * The site as a deck of cards, for the "roguelike deckbuilders" phrase in the
 * home page bio. Each card is a page here, written up the way such a game
 * would put it.
 */
export type Card = {
  title: string
  href: string
  type: 'Attack' | 'Skill' | 'Power'
  /** Energy to play it. X spends whatever you have. */
  cost: number | 'X'
  art: IllustrationId
  /** Card text. Asterisks mark the *Keywords* such a game would highlight. */
  text: string
}

export const DECK: Card[] = [
  {
    title: 'Don’t thrash the user',
    href: '/thrash',
    type: 'Power',
    cost: 3,
    art: 'interface',
    text: '*Muscle memory* is not removed at the start of your turn.'
  },
  {
    title: 'Prompting',
    href: '/prompting',
    type: 'Skill',
    cost: 1,
    art: 'communication',
    text: 'Add a random *Agent* to your hand. It costs 0 this turn.'
  },
  {
    title: 'Advice for students',
    href: '/advice-students',
    type: 'Skill',
    cost: 0,
    art: 'agency',
    text: '*Innate*. *Upgrade* a card in your hand.'
  },
  {
    title: 'Graphs of knowledge',
    href: '/cs-knowledge-graph',
    type: 'Power',
    cost: 2,
    art: 'mimetics',
    text: 'Whenever you learn something, draw 2 more things to learn.'
  },
  {
    title: 'On debugging',
    href: '/debugging',
    type: 'Attack',
    cost: 1,
    art: 'legibility',
    text: 'Reveal the bug’s *Intent*. It was a typo.'
  },
  {
    title: 'Headspace',
    href: '/headspace',
    type: 'Power',
    cost: 1,
    art: 'headspace',
    text: 'Whenever you change your mind, gain 1 *Dexterity*.'
  },
  {
    title: 'Foraging',
    href: '/foraging',
    type: 'Skill',
    cost: 0,
    art: 'dopamine',
    text: 'Draw 4 cards. Play the shiniest one first.'
  },
  {
    title: 'On philosophy',
    href: '/philosophy',
    type: 'Power',
    cost: 2,
    art: 'utility',
    text: 'Choose a *Lens*. Lose 1 *Certainty*.'
  },
  {
    title: 'On music improvisation',
    href: '/on-music-improvisation',
    type: 'Skill',
    cost: 1,
    art: 'epistemic',
    text: 'Play the top 3 notes of your draw pile.'
  },
  {
    title: 'Lenses',
    href: '/lenses',
    type: 'Skill',
    cost: 1,
    art: 'lenses-deck',
    text: '*Scry* 1. See it differently.'
  },
  {
    title: 'DOM-ino',
    href: '/playground/dom-ino',
    type: 'Attack',
    cost: 1,
    art: 'primitives',
    text: 'Deal 6 damage to a paragraph. It topples onto the next.'
  },
  {
    title: 'Contraptions',
    href: '/playground/contraptions',
    type: 'Power',
    cost: 'X',
    art: 'self-fulfilling',
    text: 'At the end of your turn, the ball keeps going.'
  },
  {
    title: 'StageBench',
    href: '/playground/stagebench',
    type: 'Skill',
    cost: 3,
    art: 'taste',
    text: 'Every model builds a Nord Stage 4. *Retain* the best one.'
  },
  {
    title: 'Splash Panic!',
    href: '/playground/splashpanic',
    type: 'Attack',
    cost: 2,
    art: 'incentives',
    text: 'Deal 8 damage to ALL players. That includes you.'
  },
  {
    title: 'Spot it!',
    href: '/playground/spot-it',
    type: 'Attack',
    cost: 0,
    art: 'osmosis',
    text: 'Any two cards share exactly 1 symbol. Find it first.'
  }
]

export const HAND_SIZE = 3

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const shuffled = [...items]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!]
  }
  return shuffled
}

export type Table = { hand: Card[]; drawPile: Card[] }

const EMPTY_TABLE: Table = { hand: [], drawPile: [] }

/**
 * Deal a new hand, discarding the last one. Every card comes up once before
 * any repeats: when the draw pile runs short the deck is reshuffled, with the
 * hand just discarded at the bottom so it never comes straight back.
 */
export function deal(
  table: Table = EMPTY_TABLE,
  random: () => number = Math.random
): Table {
  let { drawPile } = table
  if (drawPile.length < HAND_SIZE) {
    const held = new Set([...table.hand, ...drawPile])
    drawPile = [
      ...drawPile,
      ...shuffle(
        DECK.filter((card) => !held.has(card)),
        random
      ),
      ...shuffle(table.hand, random)
    ]
  }
  return {
    hand: drawPile.slice(0, HAND_SIZE),
    drawPile: drawPile.slice(HAND_SIZE)
  }
}
