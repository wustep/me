import type { ExperimentId } from '../content'
import type { silhouettes } from './silhouettes'

export type ThingId = keyof typeof silhouettes & ExperimentId

/** An object lying in the text, standing for one experiment. */
export type Thing = {
  id: ThingId
  /** Heavier things push lighter ones further. 1 is a wooden toy. */
  weight: number
}

export const things: readonly Thing[] = [
  { id: 'nordstage4', weight: 1.7 },
  { id: 'jamming', weight: 1 },
  { id: 'things', weight: 1.6 },
  { id: 'instruments', weight: 1.2 },
  { id: 'contraptions', weight: 0.45 },
  { id: 'spot-it', weight: 0.6 },
  { id: 'bookshelf', weight: 1.6 },
  { id: 'ko-ii', weight: 1.3 },
  { id: 'splashpanic', weight: 0.8 },
  { id: 'lenses', weight: 1 },
  { id: 'tbdbitl', weight: 0.9 },
  { id: 'dom-ino', weight: 1.4 }
]
