/** The interface parts in the U, and how big each is to the physics. */
export const SIZES = {
  primary: { w: 76, h: 43, round: 11 },
  destructive: { w: 76, h: 43, round: 11 },
  outline: { w: 76, h: 43, round: 11 },
  secondary: { w: 69, h: 41, round: 11 },
  switchOn: { w: 72, h: 40, round: 20 },
  switchOff: { w: 72, h: 40, round: 20 },
  slider: { w: 78, h: 28, round: 14 },
  progress: { w: 76, h: 21, round: 10.5 },
  badgeGreen: { w: 60, h: 33, round: 16.5 },
  badgeBlue: { w: 54, h: 33, round: 16.5 },
  badgeViolet: { w: 66, h: 33, round: 16.5 },
  avatarA: { r: 25 },
  avatarB: { r: 25 },
  avatarC: { r: 25 },
  check: { w: 37, h: 37, round: 9 },
  icon: { w: 43, h: 43, round: 10 },
  like: { w: 43, h: 43, round: 10 }
} as const

export type Kind = keyof typeof SIZES
