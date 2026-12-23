import type { ExperimentId } from '../../content'
import {
  CONTRAPTIONS,
  Contraptions,
  INSTRUMENTS,
  Instruments,
  JAMMING,
  Jamming,
  JEV,
  Jev,
  KOII,
  Koii,
  MATHS,
  Maths,
  NORD,
  Nord,
  THINGS,
  Things
} from './autumn'
import {
  BOOKSHELF,
  Bookshelf,
  MIDI,
  Midi,
  SHADCN,
  Shadcn,
  SPOT_IT,
  SpotIt,
  STARRY,
  Starry,
  TBDBITL,
  Tbdbitl
} from './early'
import {
  DOMINO,
  Domino,
  LAB,
  Lab,
  LENSES,
  Lenses,
  PROMPTING,
  Prompting,
  SPLASH,
  Splash,
  STAGEBENCH,
  StageBench
} from './spring'

export type Mark = {
  Drawing: () => React.ReactElement
  w: number
  h: number
}

export const MARKS: Record<ExperimentId, Mark> = {
  tbdbitl: { Drawing: Tbdbitl, ...TBDBITL },
  'starry-sequencer': { Drawing: Starry, ...STARRY },
  'midi-visualizer': { Drawing: Midi, ...MIDI },
  'shadcn-physics': { Drawing: Shadcn, ...SHADCN },
  bookshelf: { Drawing: Bookshelf, ...BOOKSHELF },
  'spot-it': { Drawing: SpotIt, ...SPOT_IT },
  'dom-ino': { Drawing: Domino, ...DOMINO },
  prompting: { Drawing: Prompting, ...PROMPTING },
  lenses: { Drawing: Lenses, ...LENSES },
  'lenses-illustrations': { Drawing: Lab, ...LAB },
  stagebench: { Drawing: StageBench, ...STAGEBENCH },
  splashpanic: { Drawing: Splash, ...SPLASH },
  maths: { Drawing: Maths, ...MATHS },
  contraptions: { Drawing: Contraptions, ...CONTRAPTIONS },
  jev: { Drawing: Jev, ...JEV },
  jamming: { Drawing: Jamming, ...JAMMING },
  things: { Drawing: Things, ...THINGS },
  nordstage4: { Drawing: Nord, ...NORD },
  'ko-ii': { Drawing: Koii, ...KOII },
  instruments: { Drawing: Instruments, ...INSTRUMENTS }
}
