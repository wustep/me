import type { Kind } from './sizes'

/**
 * The parts in the U, at rest: dropped in one at a time in the same tube as
 * tubePhysics.ts, shaken down, and left to settle. `a` is in radians.
 */
export const PILE: readonly { kind: Kind; x: number; y: number; a: number }[] =
  [
    { kind: 'switchOn', x: 95.8, y: 496.5, a: 0.486 },
    { kind: 'badgeBlue', x: 145.6, y: 503.3, a: 1.498 },
    { kind: 'destructive', x: 200.4, y: 494.4, a: -0.467 },
    { kind: 'badgeViolet', x: 182.1, y: 461.4, a: -0.474 },
    { kind: 'secondary', x: 67.5, y: 452.9, a: -0.327 },
    { kind: 'avatarB', x: 247.4, y: 452.4, a: 0.09 },
    { kind: 'outline', x: 249.6, y: 407.4, a: 0.076 },
    { kind: 'badgeViolet', x: 47.9, y: 422.1, a: -0.32 },
    { kind: 'badgeGreen', x: 260.1, y: 371.3, a: 0.065 },
    { kind: 'primary', x: 49.7, y: 383.1, a: -0.297 },
    { kind: 'switchOff', x: 254.1, y: 335.4, a: 0.05 },
    { kind: 'avatarA', x: 34.3, y: 340.8, a: 0.27 },
    { kind: 'icon', x: 69, y: 305.2, a: 0.004 },
    { kind: 'badgeBlue', x: 263.1, y: 299.9, a: 0.01 },
    { kind: 'badgeGreen', x: 239.9, y: 268.3, a: -0.067 },
    { kind: 'slider', x: 28.8, y: 277.7, a: 1.369 },
    { kind: 'primary', x: 248.4, y: 230.4, a: -0.045 },
    { kind: 'avatarC', x: 65.3, y: 259.7, a: -0.18 },
    { kind: 'badgeBlue', x: 36.7, y: 222.1, a: 0.104 },
    { kind: 'destructive', x: 248.4, y: 188.3, a: -0.042 },
    { kind: 'secondary', x: 54.8, y: 187.5, a: 0.121 },
    { kind: 'progress', x: 247.9, y: 157, a: -0.045 },
    { kind: 'badgeViolet', x: 242.9, y: 130.7, a: -0.048 },
    { kind: 'check', x: 71.2, y: 150.1, a: 0.065 },
    { kind: 'switchOn', x: 245.9, y: 94.3, a: -0.041 },
    { kind: 'like', x: 32, y: 143.3, a: 0.084 },
    { kind: 'badgeGreen', x: 60.8, y: 110.8, a: 0.356 }
  ]
