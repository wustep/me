/**
 * Where the eye is. Worlds are drawn in units around (0, 0); each has a portal
 * on its plane, and the next world is that portal's picture, scaled down by
 * `k`. Falling multiplies the scale by the same factor every moment, which is
 * what makes the speed feel even, and slides the eye across to the portal.
 */

/** An opening, by its centre: a rounded box, or an ellipse. */
export type Portal = { x: number; y: number } & (
  | { w: number; h: number; r?: number }
  | { rx: number; ry: number }
)

export type View = {
  /** CSS pixels. */
  width: number
  height: number
  /** CSS pixels per unit when a world is at rest. */
  scale: number
  /** And how far down the middle of the world is then. */
  middle: number
  /** What's in view, in units: to either side, and above the middle and below. */
  hw: number
  above: number
  below: number
  /** Worlds have two layouts: this one is for phones and upright tablets. */
  tall: boolean
}

/** The part of a world that's on screen whatever the shape of the window. */
export const SAFE = {
  wide: { w: 1290, top: -500, h: 1000 },
  tall: { w: 700, top: -590, h: 1048 }
}

/** CSS pixels around that part. */
export type Margins = {
  /** What the words at the top and at the foot have to themselves. */
  lid?: number
  sill?: number
  /** How much more shows at the foot once a phone's toolbar slides away. */
  under?: number
}

/** Up to this width-to-height ratio the tall layout is used. The styles agree. */
export const TALL_UP_TO = 0.9

export function viewOf(
  width: number,
  height: number,
  { lid = 0, sill = 0, under = 0 }: Margins = {}
): View {
  const tall = width / height <= TALL_UP_TO
  const safe = tall ? SAFE.tall : SAFE.wide
  const room = height - lid - sill
  const scale = Math.min(width / safe.w, room / safe.h)
  const middle = lid + room / 2 - (safe.top + safe.h / 2) * scale
  return {
    width,
    height,
    scale,
    middle,
    hw: width / 2 / scale,
    above: middle / scale,
    below: (height - middle + under) / scale,
    tall
  }
}

/**
 * How much smaller the next world is: just small enough that when it's at
 * rest, the edge of its portal is outside every corner of the view.
 */
function shrink(portal: Portal, { hw, above, below }: View): number {
  const room = 1.03
  const hh = Math.max(above, below)
  if ('rx' in portal) {
    return 1 / (room * Math.hypot(hw / portal.rx, hh / portal.ry))
  }
  // Rounded corners cut in a little, so they need a little more.
  const w = portal.w / 2 - (portal.r ?? 0) * 0.3
  const h = portal.h / 2 - (portal.r ?? 0) * 0.3
  return Math.min(w / hw, h / hh) / room
}

type Point = { x: number; y: number }

export type Leg = {
  portal: Portal
  k: number
  /** ln(1 / k): how far there is to fall. */
  length: number
  /** Where on screen the fall heads at its start and its end, and between. */
  from: Point
  to: Point
  bend: Point
}

/** ∫ vⁿ e^(−Lv) dv from 0 to u, for n from 0 to 4. */
function moments(L: number, u: number): number[] {
  const e = Math.exp(-L * u)
  const out = [(1 - e) / L]
  for (let n = 1; n <= 4; n++) {
    out.push((n * out[n - 1]! - u ** n * e) / L)
  }
  return out
}

/** Weights of a leg's three headings in how far the eye has slid by `u`. */
function weights(L: number, u: number): [number, number, number] {
  const [j0, , j2, j3, j4] = moments(L, u) as [
    number,
    number,
    number,
    number,
    number
  ]
  const turn = 3 * j2 - 2 * j3
  return [L * (j0 - turn), L * turn, 16 * L * (j2 - 2 * j3 + j4)]
}

/**
 * Plan the whole loop for a view. A fall that always headed straight for its
 * own portal would change heading with a jerk at every world, so each heading
 * turns smoothly into the next, bending just enough to still arrive.
 */
export function planFall(portals: readonly Portal[], view: View): Leg[] {
  const ks = portals.map((portal) => shrink(portal, view))
  const aims = portals.map((p, i) => ({
    x: p.x / (1 - ks[i]!),
    y: p.y / (1 - ks[i]!)
  }))
  return portals.map((portal, i) => {
    const k = ks[i]!
    const length = -Math.log(k)
    const from = aims[i]!
    const to = aims[(i + 1) % aims.length]!
    const [a, b, m] = weights(length, 1)
    return {
      portal,
      k,
      length,
      from,
      to,
      bend: {
        x: (portal.x - from.x * a - to.x * b) / m,
        y: (portal.y - from.y * a - to.y * b) / m
      }
    }
  })
}

/** The eye over one world: how magnified, and which point it's above. */
export type Eye = { z: number; x: number; y: number }

export function eyeAt(leg: Leg, u: number): Eye {
  const [a, b, m] = weights(leg.length, u)
  return {
    z: Math.exp(leg.length * u),
    x: leg.from.x * a + leg.to.x * b + leg.bend.x * m,
    y: leg.from.y * a + leg.to.y * b + leg.bend.y * m
  }
}

/** The same eye, seen from inside the portal. */
export function eyeWithin(leg: Leg, eye: Eye): Eye {
  return {
    z: eye.z * leg.k,
    x: (eye.x - leg.portal.x) / leg.k,
    y: (eye.y - leg.portal.y) / leg.k
  }
}
