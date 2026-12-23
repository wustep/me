import type { ThingId } from './things'

type Placement = {
  id: ThingId
  /** Where its centre goes: a fraction of the page's width, and lines down. */
  x: number
  y: number
  /** Width of its picture in em, so it keeps its scale against the type. */
  width: number
  /** How far it is turned from the way it is pictured, in radians. */
  angle?: number
  /** One that is there before it, and that it runs into on its way in. */
  knocks?: ThingId
  /** How much of its lag behind a scrolling page it has room for before it
   *  would touch a letter, if not all of it. Measured on the finished page. */
  room?: number
}

type Spread = {
  /** Width of the page in em. Has to match `--columns` in the stylesheet. */
  columns: number
  /** What the typesetter charges for it. Much more means the words changed. */
  cost: number
  /** In the order they arrive. */
  placements: readonly Placement[]
}

/**
 * Where things lie at rest. The type is a fixed share of the page's width, so
 * there are only three formats, and each is laid out once like a spread in a
 * magazine: spots chosen by eye, then shifted by fractions of an em until the
 * lines around every object set tight.
 */
const spreads: readonly Spread[] = [
  // A phone held upright.
  {
    columns: 11.1,
    cost: 216,
    placements: [
      { id: 'jamming', x: 0.1342, y: 5.225, width: 4.847 },
      { id: 'things', x: 0.1373, y: 14.296, width: 3.641 },
      {
        id: 'nordstage4',
        x: 0.5689,
        y: 9.229,
        width: 11.702,
        knocks: 'jamming'
      },
      { id: 'instruments', x: 0.742, y: 24.743, width: 6.058, room: 0.55 },
      { id: 'contraptions', x: 0.0941, y: 30.773, width: 3.579, room: 0.75 },
      { id: 'splashpanic', x: 0.8342, y: 37.526, width: 3.086, room: 0.8 },
      {
        id: 'tbdbitl',
        x: 0.2001,
        y: 43.648,
        width: 3.586,
        angle: -0.104,
        room: 0.45
      },
      {
        id: 'dom-ino',
        x: 0.8418,
        y: 46.637,
        width: 2.201,
        angle: -0.37,
        room: 0.6
      }
    ]
  },
  // A tablet, or a phone on its side.
  {
    columns: 15.3,
    cost: 134,
    placements: [
      { id: 'jamming', x: 0.1134, y: 1.939, width: 5.412 },
      { id: 'nordstage4', x: 0.8017, y: 5.236, width: 9.3, room: 0.55 },
      { id: 'things', x: 0.1455, y: 9.441, width: 4.026 },
      { id: 'contraptions', x: 0.9212, y: 12.445, width: 3.13 },
      { id: 'instruments', x: 0.1773, y: 18.989, width: 5.368, room: 0.9 },
      { id: 'spot-it', x: 0.821, y: 21.418, width: 5.042, room: 0.7 },
      { id: 'bookshelf', x: 0.1159, y: 25.657, width: 4.066 },
      { id: 'splashpanic', x: 0.6549, y: 29.404, width: 2.422, room: 0.5 },
      { id: 'ko-ii', x: 0.9047, y: 29.826, width: 3.311, room: 0.6 },
      { id: 'tbdbitl', x: 0.0953, y: 33.804, width: 3.583, angle: -0.152 },
      { id: 'dom-ino', x: 0.9174, y: 34.512, width: 2.365, angle: 0.173 }
    ]
  },
  // Any laptop or desktop.
  {
    columns: 21.5,
    cost: 64,
    placements: [
      { id: 'lenses', x: 0.4909, y: 7.103, width: 1.768, room: 0.6 },
      { id: 'jamming', x: 0.1001, y: 5.407, width: 6.977 },
      { id: 'nordstage4', x: 0.8781, y: 4.29, width: 9.187, room: 0.95 },
      { id: 'instruments', x: 0.1083, y: 9.947, width: 4.765 },
      {
        id: 'things',
        x: 0.6769,
        y: 9.716,
        width: 5.73,
        knocks: 'lenses',
        room: 0.9
      },
      { id: 'contraptions', x: 0.9177, y: 10.683, width: 4.58 },
      { id: 'spot-it', x: 0.7242, y: 16.529, width: 5.309 },
      { id: 'splashpanic', x: 0.5465, y: 17.485, width: 2.541, room: 0.9 },
      { id: 'bookshelf', x: 0.0932, y: 19.936, width: 3.442, room: 0.6 },
      { id: 'ko-ii', x: 0.9207, y: 20.999, width: 4.561, room: 0.55 },
      { id: 'tbdbitl', x: 0.1185, y: 25.264, width: 4.224, angle: -0.187 },
      { id: 'dom-ino', x: 0.9323, y: 26.159, width: 2.622, angle: 0.102 }
    ]
  }
]

export function spreadFor(columns: number): Spread {
  const far = (spread: Spread) => Math.abs(spread.columns - columns)
  return spreads.reduce((best, next) => (far(next) < far(best) ? next : best))
}
