import type { World } from '../engine/scene'
import { bookshelf } from './bookshelf'
import { contraptions } from './contraptions'
import { domino } from './domino'
import { instruments } from './instruments'
import { jamming } from './jamming'
import { lenses } from './lenses'
import { splashpanic } from './splashpanic'
import { spotit } from './spotit'
import { stagebench } from './stagebench'
import { starry } from './starry'
import { things } from './things'

/** In the order you fall through them. The last one holds the first. */
export const worlds: readonly World[] = [
  things,
  stagebench,
  contraptions,
  splashpanic,
  starry,
  spotit,
  lenses,
  bookshelf,
  jamming,
  instruments,
  domino
]
