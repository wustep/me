import type { ComponentType } from 'react'

import type { ToyProps } from './engine/toy'
import { type Experiment, experiments, getExperiment } from '../content'
import { Bookcase } from './letters/Bookcase'
import { Dominoes } from './letters/Dominoes'
import { Eye } from './letters/Eye'
import { Horn } from './letters/Horn'
import { Keys } from './letters/Keys'
import { Machine } from './letters/Machine'
import { Pool } from './letters/Pool'
import { Roll } from './letters/Roll'
import { Tube } from './letters/Tube'

export type Member = {
  /** The letter, and its place in the name when there are two of it. */
  id: 's' | 't' | 'e' | 'p' | 'h' | 'e2' | 'n' | 'w' | 'u'
  /** Which line of the name it is on, and how far along, in drawing units. */
  line: 1 | 2
  x: number
  /** Its width; all are 540 tall. */
  w: number
  /** What pressing it does, for its accessible name. */
  does: string
  /** Said when it has more to it than one press. */
  more?: string
  Toy: ComponentType<ToyProps>
  experiment: Experiment
}

/** The nine letters, each made from one experiment. */
export const CAST: readonly Member[] = [
  {
    id: 's',
    line: 1,
    x: 0,
    w: 300,
    does: 'sound the horn',
    Toy: Horn,
    experiment: getExperiment('instruments')
  },
  {
    id: 't',
    line: 1,
    x: 332,
    w: 300,
    does: 'add a ball',
    Toy: Machine,
    experiment: getExperiment('contraptions')
  },
  {
    id: 'e',
    line: 1,
    x: 664,
    w: 280,
    does: 'flick through the books',
    more: 'Arrow keys pull out one book at a time.',
    Toy: Bookcase,
    experiment: getExperiment('bookshelf')
  },
  {
    id: 'p',
    line: 1,
    x: 986,
    w: 300,
    does: 'blink to the next lens',
    more: 'Arrow keys go forward and back through the lenses.',
    Toy: Eye,
    experiment: getExperiment('lenses')
  },
  {
    id: 'h',
    line: 1,
    x: 1322,
    w: 300,
    does: 'play the keys',
    more: 'Arrow keys play one note at a time.',
    Toy: Keys,
    experiment: getExperiment('stagebench')
  },
  {
    id: 'e2',
    line: 1,
    x: 1674,
    w: 280,
    does: 'play a phrase',
    Toy: Roll,
    experiment: getExperiment('midi-visualizer')
  },
  {
    id: 'n',
    line: 1,
    x: 2000,
    w: 300,
    does: 'knock the domino',
    Toy: Dominoes,
    experiment: getExperiment('dom-ino')
  },
  {
    id: 'w',
    line: 2,
    x: 0,
    w: 480,
    does: 'drop a water balloon',
    Toy: Pool,
    experiment: getExperiment('splashpanic')
  },
  {
    id: 'u',
    line: 2,
    x: 520,
    w: 300,
    does: 'shake the tube',
    Toy: Tube,
    experiment: getExperiment('shadcn-physics')
  }
]

/** Every other experiment, for the list under the name. */
export const OTHERS: readonly Experiment[] = experiments.filter(
  ({ id }) => !CAST.some(({ experiment }) => experiment.id === id)
)
