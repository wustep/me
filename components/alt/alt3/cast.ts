import type { Spot } from './engine/scene'
import {
  type AltLink,
  type ExperimentId,
  getExperiment,
  posts
} from '../content'
import { worlds } from './worlds'

/** Experiments with no world of their own, by the world they turn up in. */
export const lodgers: Partial<Record<ExperimentId, readonly ExperimentId[]>> = {
  things: ['ko-ii'],
  stagebench: ['nordstage4'],
  lenses: ['lenses-illustrations'],
  bookshelf: ['prompting', 'maths', 'jev', 'tbdbitl'],
  instruments: ['midi-visualizer'],
  'dom-ino': ['shadcn-physics']
}

/**
 * Each title's lines, with the font width that brings it to the measure: 5.83
 * ems, whatever its length.
 */
const settings: Partial<
  Record<ExperimentId, readonly (readonly [line: string, width: number])[]>
> = {
  things: [['Things', 150]],
  stagebench: [['StageBench', 81.9]],
  contraptions: [['Contraptions', 72.5]],
  splashpanic: [['Splash Panic!', 74.3]],
  'starry-sequencer': [
    ['Starry Night', 75.3],
    ['Sequencer', 89.8]
  ],
  'spot-it': [['Spot it!', 139.8]],
  lenses: [['Lenses', 141.3]],
  bookshelf: [['Bookshelf', 99]],
  jamming: [['Jamming', 109.6]],
  instruments: [['Instruments', 76.5]],
  'dom-ino': [['DOM-ino', 124.1]]
}

/** Everything that's said about a world, in the order they're fallen through. */
export const cast = worlds.map((world) => {
  const experiment = getExperiment(world.id)
  return {
    world,
    ...experiment,
    id: world.id,
    lines: settings[world.id] ?? [[experiment.title, 100] as const],
    lodgers: (lodgers[world.id] ?? []).map(getExperiment)
  }
})

/** What a link in a picture says and where it goes. */
export function linkOf(to: Spot['to']): AltLink {
  if (!to.startsWith('/')) return getExperiment(to as ExperimentId)
  return posts.find((post) => post.href === to) ?? { title: to, href: to }
}
