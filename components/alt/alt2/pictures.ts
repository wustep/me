import type { Finish, Guide, Touch } from './engine/plan'

/** How to paint one source image. All positions are fractions of it. */
export type Picture = {
  id: string
  seed: number
  /** Direction for passages with nothing to follow, in degrees. */
  lean: number
  finish: readonly Finish[]
  guides?: readonly Guide[]
  /** Strokes placed by hand, laid last. A `shift` doesn't move them. */
  touches?: readonly Touch[]
  /** How far colours wander from the source; 1 is usual. */
  liberty?: number
  /** How much thinner the first strokes are under the last ones, 0 to 1. */
  thin?: number
  /**
   * Beside the names, words sit in the picture's lower right corner. This far
   * left and up is far enough to get what matters out from under them.
   */
  shift?: readonly [number, number]
}

/** The picture the painting comes back to. */
export const portraitId = 'stephen'

/** In the order of the dabs in `public/alt/alt2/dabs.webp`. */
export const pictures: readonly Picture[] = [
  {
    id: 'stephen',
    seed: 15,
    lean: -28,
    thin: 0.7,
    finish: [
      [0.5, 0.42, 0.27, 0.36, 1, 0.35],
      [0.5, 0.55, 0.5, 0.46, 0.66, 0.45],
      [0.452, 0.402, 0.075, 0.04, 1.5, 0.4],
      [0.6, 0.424, 0.07, 0.04, 1.5, 0.4],
      [0.52, 0.5, 0.07, 0.05, 1.3, 0.4],
      [0.512, 0.553, 0.1, 0.04, 1.5, 0.4],
      [0.462, 0.361, 0.05, 0.03, 1.35, 0.4],
      [0.61, 0.383, 0.05, 0.026, 1.35, 0.4],
      [0.62, 0.2, 0.11, 0.09, 1.07, 0.35]
    ],
    guides: [
      [0.52, 0.31, 0.13, 4],
      [0.42, 0.49, 0.075, 62],
      [0.61, 0.5, 0.075, 128],
      [0.522, 0.45, 0.045, 96],
      [0.51, 0.62, 0.09, 8],
      [0.515, 0.525, 0.05, 6]
    ],
    touches: [
      // Hair where the sky would nick it, and then the sun behind him, dragged
      // thin along its edge.
      [0.598, 0.1445, 0.622, 0.1495, 0.648, 0.1655, 0.012, '#1b202c', 0.15],
      [0.587, 0.1385, 0.618, 0.1375, 0.65, 0.1535, 0.0034, '#d8ba8e', 0.4],
      [0.646, 0.173, 0.671, 0.185, 0.691, 0.2145, 0.0034, '#cdb193', 0.45],
      [0.69, 0.24, 0.7015, 0.266, 0.705, 0.305, 0.003, '#b9b0b4', 0.45],
      // His lips close from the middle out, and the teeth run into the corner.
      [0.488, 0.5463, 0.463, 0.5402, 0.4365, 0.5318, 0.0032, '#74412f'],
      [0.545, 0.5503, 0.566, 0.5499, 0.5868, 0.5484, 0.003, '#824838'],
      [0.522, 0.5575, 0.549, 0.5562, 0.5745, 0.5516, 0.0058, '#e6d0be'],
      // The last touch in any portrait: a light in each eye.
      [0.4472, 0.4012, 0.4494, 0.4004, 0.4516, 0.3996, 0.0036, '#efe6d9'],
      [0.5922, 0.4202, 0.5944, 0.4194, 0.5966, 0.4186, 0.0036, '#efe6d9']
    ]
  },
  {
    id: 'instruments',
    seed: 11,
    lean: 24,
    finish: [
      [0.5, 0.54, 0.42, 0.36, 1.1, 0.25],
      [0.5, 0.5, 0.52, 0.5, 0.7, 0.4]
    ]
  },
  {
    id: 'jamming',
    shift: [0.02, 0.03],
    seed: 23,
    lean: 78,
    finish: [
      [0.5, 0.52, 0.44, 0.4, 1.08, 0.25],
      [0.5, 0.5, 0.52, 0.5, 0.7, 0.4],
      [0.46, 0.4, 0.2, 0.12, 1.25, 0.4],
      [0.86, 0.43, 0.13, 0.13, 1.15, 0.4]
    ]
  },
  {
    id: 'things',
    shift: [0.05, 0.09],
    seed: 31,
    lean: 14,
    finish: [
      [0.48, 0.52, 0.44, 0.36, 1.1, 0.25],
      [0.5, 0.52, 0.52, 0.46, 0.68, 0.4]
    ]
  },
  {
    id: 'nordstage4',
    shift: [0.02, 0.04],
    seed: 43,
    lean: -36,
    finish: [
      [0.5, 0.5, 0.44, 0.42, 1.08, 0.25],
      [0.5, 0.5, 0.52, 0.5, 0.72, 0.4]
    ]
  },
  {
    id: 'ko-ii',
    shift: [0.05, 0.06],
    seed: 57,
    lean: 38,
    finish: [
      [0.48, 0.52, 0.4, 0.42, 1.12, 0.22],
      [0.5, 0.52, 0.5, 0.5, 0.68, 0.4]
    ]
  },
  {
    id: 'contraptions',
    shift: [0.03, 0.08],
    seed: 61,
    lean: 22,
    finish: [
      [0.5, 0.52, 0.48, 0.32, 1.14, 0.22],
      [0.5, 0.52, 0.52, 0.44, 0.68, 0.4],
      [0.1, 0.29, 0.1, 0.1, 1.1, 0.3]
    ]
  },
  {
    id: 'jev',
    shift: [0.02, 0.04],
    seed: 71,
    lean: -24,
    finish: [
      [0.48, 0.54, 0.46, 0.38, 1.14, 0.22],
      [0.5, 0.53, 0.52, 0.47, 0.68, 0.4]
    ]
  },
  {
    id: 'maths',
    shift: [0.03, 0.06],
    seed: 83,
    lean: 30,
    finish: [
      [0.56, 0.38, 0.4, 0.3, 1.22, 0.2],
      [0.28, 0.6, 0.3, 0.32, 1.06, 0.22],
      [0.5, 0.5, 0.52, 0.5, 0.7, 0.4]
    ]
  },
  {
    id: 'splashpanic',
    shift: [0.05, 0.1],
    seed: 97,
    lean: -12,
    finish: [
      [0.52, 0.52, 0.46, 0.4, 1.08, 0.22],
      [0.5, 0.52, 0.52, 0.46, 0.7, 0.4],
      [0.32, 0.62, 0.14, 0.12, 1.25, 0.4],
      [0.76, 0.22, 0.12, 0.1, 1.12, 0.3]
    ]
  },
  {
    id: 'stagebench',
    shift: [0.03, 0.05],
    seed: 101,
    lean: 16,
    finish: [
      [0.5, 0.5, 0.46, 0.38, 1.1, 0.22],
      [0.5, 0.52, 0.5, 0.47, 0.66, 0.4]
    ]
  },
  {
    id: 'lenses',
    seed: 113,
    lean: 4,
    finish: [
      [0.5, 0.5, 0.48, 0.25, 1.05, 0.25],
      [0.5, 0.5, 0.52, 0.42, 0.7, 0.45],
      [0.5, 0.5, 0.19, 0.19, 1.2, 0.3]
    ]
  },
  {
    id: 'lenses-illustrations',
    seed: 127,
    lean: 32,
    finish: [
      [0.5, 0.5, 0.46, 0.36, 1.12, 0.22],
      [0.5, 0.52, 0.52, 0.46, 0.68, 0.4]
    ]
  },
  {
    id: 'dom-ino',
    shift: [0.05, 0.06],
    seed: 131,
    lean: -30,
    finish: [
      [0.5, 0.52, 0.42, 0.42, 1.05, 0.25],
      [0.5, 0.52, 0.5, 0.5, 0.7, 0.4]
    ]
  },
  {
    id: 'prompting',
    shift: [0.02, 0.09],
    seed: 149,
    lean: 8,
    finish: [
      [0.48, 0.52, 0.48, 0.3, 1.12, 0.22],
      [0.5, 0.55, 0.52, 0.44, 0.68, 0.4]
    ]
  },
  {
    id: 'bookshelf',
    shift: [0.05, 0.05],
    seed: 151,
    lean: 84,
    finish: [
      [0.5, 0.5, 0.46, 0.4, 1.06, 0.22],
      [0.5, 0.53, 0.52, 0.48, 0.68, 0.4]
    ]
  },
  {
    id: 'spot-it',
    shift: [0.05, 0.1],
    seed: 163,
    lean: 40,
    finish: [
      [0.52, 0.53, 0.48, 0.38, 1.25, 0.2],
      [0.5, 0.52, 0.52, 0.47, 0.68, 0.4]
    ]
  },
  {
    id: 'shadcn-physics',
    shift: [0.02, 0.09],
    seed: 173,
    lean: 10,
    finish: [
      [0.5, 0.52, 0.46, 0.4, 1.08, 0.22],
      [0.5, 0.52, 0.52, 0.47, 0.66, 0.4],
      [0.27, 0.22, 0.25, 0.16, 1.12, 0.3],
      [0.59, 0.3, 0.14, 0.14, 1.15, 0.3]
    ]
  },
  {
    id: 'midi-visualizer',
    shift: [0.04, 0],
    seed: 181,
    lean: 82,
    finish: [
      [0.54, 0.54, 0.46, 0.44, 1.04, 0.25],
      [0.5, 0.52, 0.52, 0.5, 0.7, 0.4]
    ]
  },
  {
    id: 'starry-sequencer',
    seed: 5,
    lean: -20,
    liberty: 1.3,
    finish: [[0.5, 0.48, 0.52, 0.52, 0.95, 0.35]]
  },
  {
    id: 'tbdbitl',
    shift: [0.08, 0.02],
    seed: 193,
    lean: 70,
    finish: [
      [0.48, 0.5, 0.32, 0.5, 1.12, 0.22],
      [0.5, 0.52, 0.52, 0.48, 0.68, 0.4],
      [0.25, 0.2, 0.11, 0.18, 1.1, 0.35],
      [0.5, 0.35, 0.08, 0.07, 1.4, 0.35]
    ]
  },
  {
    id: 'projects',
    shift: [0.02, 0.04],
    seed: 199,
    lean: -18,
    finish: [
      [0.46, 0.5, 0.46, 0.42, 1.05, 0.22],
      [0.5, 0.52, 0.52, 0.48, 0.66, 0.4],
      [0.12, 0.84, 0.11, 0.11, 1.08, 0.3]
    ]
  },
  {
    id: 'writing',
    shift: [0.02, 0.05],
    seed: 211,
    lean: -40,
    finish: [
      [0.54, 0.56, 0.46, 0.36, 1.12, 0.22],
      [0.5, 0.54, 0.52, 0.47, 0.68, 0.4]
    ]
  },
  {
    id: 'playground',
    shift: [0.04, 0.1],
    seed: 223,
    lean: -14,
    finish: [
      [0.47, 0.52, 0.42, 0.34, 1.1, 0.25],
      [0.5, 0.5, 0.52, 0.5, 0.7, 0.4],
      [0.68, 0.78, 0.1, 0.1, 1.15, 0.3]
    ],
    guides: [[0.36, 0.55, 0.12, -54]]
  },
  {
    id: 'contact',
    shift: [0.03, 0.04],
    seed: 227,
    lean: -34,
    finish: [
      [0.5, 0.5, 0.48, 0.33, 1.1, 0.22],
      [0.5, 0.52, 0.52, 0.46, 0.68, 0.4]
    ]
  }
]
