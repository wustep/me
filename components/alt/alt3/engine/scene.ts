import type { ExperimentId } from '../../content'
import type { Point } from './curve'
import type { CanvasPen, Pen, Place, Sink } from './pen'
import {
  type Eye,
  eyeAt,
  eyeWithin,
  type Leg,
  type Portal,
  type View
} from './camera'
import { type Hand, NOBODY, type Play, type Press } from './play'

export type Scene = {
  pen: Pen
  /** Seconds, for whatever moves by itself. */
  t: number
  /** 0 at rest in this world, 1 when the next has taken over. */
  fall: number
  /**
   * How near this world is to being at rest, and all there is to see: 1 then,
   * and 0 well before it takes over or is taken over from. Whatever a hand
   * moves near the portal goes by this, so that it's in its place by then.
   */
  rest: number
  /** Device pixels per unit, to leave out what's too small to see. */
  px: number
  tall: boolean
  /**
   * Draw on a plane nearer the eye than the portal's (or, below 0, beyond
   * it), as a fraction of the way to the eye at rest. Planes line up exactly
   * as drawn when the world is at rest and slide apart in the fall.
   */
  at: (height: number, draw: () => void) => void
  /** Whether any of this circle, on the plane being drawn, is in view. */
  sees: (x: number, y: number, r: number) => boolean
  /** The nearest x that falls between two pixels, for a cut that can't show. */
  snap: (x: number) => number
  /**
   * Draw the next world in the portal, which may swell a little, or stray from
   * its place for as long as nobody is falling into it.
   */
  next: (swell?: number, stray?: { x: number; y: number }) => void
  /** Draw only by day, or only by night, where the light itself differs. */
  by: (time: 'day' | 'night', draw: () => void) => void
  /** How much a link or a toy in the picture is being pointed at, 0 to 1. */
  hot: (to: string) => number
  /** The pointer over this world. With none, it's far away and doesn't count. */
  hand: Hand
  /** The last press on a toy, if there has been one. */
  press: (toy: string) => Press | undefined
  /** A press since the last frame, for whatever is set off by one. */
  pressed: (toy: string) => Press | undefined
  /** What this world remembers from frame to frame, made when first wanted. */
  keep: <T>(make: () => T) => T
  /** Seconds since the last frame, for whatever it remembers to move by. */
  dt: number
}

/** Something in the picture that's a link: where to, and its box. */
export type Spot = {
  to: ExperimentId | `/${string}`
  x: number
  y: number
  w: number
  h: number
}

/** Something in the picture that answers a press. */
export type Toy = {
  /** No other toy, or row, in any world has it. */
  name: string
  /** Its outline, as path data, and where that's drawn. */
  d: string
  at?: Place & { x: number; y: number }
  /** A line along that this wide is what counts, not what's inside. */
  line?: number
  /** It changes something without moving, so it's there for everyone. */
  still?: true
}

/**
 * A row of keys or strings, and its box. It's pressed as soon as it's touched,
 * and a finger can run along it.
 */
export type Row = {
  name: string
  x: number
  y: number
  w: number
  h: number
  /** Its corners, if it isn't all of the box. */
  within?: readonly Point[]
}

export type World = {
  id: ExperimentId
  /** Its flat colour, for when it's only a dot and for the index. */
  ground: { day: string; night: string }
  /**
   * Its colour along the top, if that's another, for a browser to paint its
   * own bar with.
   */
  edge?: { day: string; night: string }
  /** Text over it: the links along the top, and the title at the foot. */
  ink: {
    top: { day: string; night: string }
    foot: { day: string; night: string }
  }
  portal: (tall: boolean) => Portal
  /** Where a press falls in, if that's more than the portal at rest. */
  door?: (tall: boolean) => Portal
  spots?: (tall: boolean) => readonly Spot[]
  toys?: (tall: boolean) => readonly Toy[]
  rows?: (tall: boolean) => readonly Row[]
  palette: { day: object; night: object }
  draw: (scene: Scene, colors: object) => void
}

/** A world whose drawing knows its own palette's names. */
export function world<P extends object>(
  spec: Omit<World, 'palette' | 'draw'> & {
    palette: { day: P; night: NoInfer<P> }
    draw: (scene: Scene, colors: P) => void
  }
): World {
  return spec as unknown as World
}

/** Path data for the outlines of toys. */
export const outline = {
  box: (x: number, y: number, w: number, h: number) =>
    `M${x} ${y}h${w}v${h}h${-w}Z`,
  oval: (x: number, y: number, rx: number, ry = rx) =>
    `M${x - rx} ${y}a${rx} ${ry} 0 1 1 ${2 * rx} 0a${rx} ${ry} 0 1 1 ${-2 * rx} 0Z`
}

function portalPath(p: Sink, portal: Portal, swell: number) {
  const { x, y } = portal
  if ('rx' in portal) {
    p.ellipse(x, y, portal.rx * swell, portal.ry * swell, 0, 0, Math.PI * 2)
    p.closePath()
    return
  }
  const { r = 0 } = portal
  const w = portal.w * swell
  const h = portal.h * swell
  const l = x - w / 2
  const t = y - h / 2
  p.moveTo(l + r, t)
  p.lineTo(l + w - r, t)
  p.quadraticCurveTo(l + w, t, l + w, t + r)
  p.lineTo(l + w, t + h - r)
  p.quadraticCurveTo(l + w, t + h, l + w - r, t + h)
  p.lineTo(l + r, t + h)
  p.quadraticCurveTo(l, t + h, l, t + h - r)
  p.lineTo(l, t + r)
  p.quadraticCurveTo(l, t, l + r, t)
  p.closePath()
}

function portalReach(portal: Portal): number {
  return 'rx' in portal
    ? Math.max(portal.rx, portal.ry)
    : Math.hypot(portal.w, portal.h) / 2
}

export type Painter = {
  worlds: readonly World[]
  legs: readonly Leg[]
  view: View
  /** Device pixels per CSS pixel. */
  ratio: number
  night: boolean
  hot?: (to: string) => number
  play?: Play
}

/** Worlds inside worlds inside worlds: any deeper is less than a pixel. */
const DEEPEST = 4
/** How far into a fall, or from the end of one, a world still answers. */
const AWAY = 0.24

/** Paint the fall at a depth: 0 is the first world at rest, 1 the second. */
export function paint(
  pen: CanvasPen,
  painter: Painter,
  depth: number,
  t: number
) {
  const { worlds, legs, view, ratio, night, play } = painter
  const { ctx } = pen
  const count = worlds.length
  const whole = Math.floor(depth)
  const first = ((whole % count) + count) % count
  const cx = (view.width / 2) * ratio
  const cy = view.middle * ratio
  const unit = view.scale * ratio
  const u = depth - whole

  const paintWorld = (index: number, eye: Eye, fall: number, level: number) => {
    const at = index % count
    const world = worlds[at]!
    const leg = legs[at]!
    // How the plane being drawn maps to the screen: grown by `z` around the
    // point the eye is over.
    let z = eye.z
    let near = 1

    // The same at rest whether it's the inner world or the outer, and gone
    // before the one takes over from the other.
    const away = level === 0 ? fall : level === 1 ? 1 - u : 1
    const f = Math.max(0, 1 - away / AWAY)
    const rest = f * f * (3 - 2 * f)
    const on = play ? play.on * rest : 0
    const over = (px: number, py: number) => ({
      x: eye.x + (px - view.width / 2) / (view.scale * eye.z),
      y: eye.y + (py - view.middle) / (view.scale * eye.z)
    })
    const recalled = play?.recall(world.id, t)

    const scene: Scene = {
      pen,
      t,
      fall,
      rest,
      px: unit * eye.z,
      tall: view.tall,
      at(height, draw) {
        const closeness = 1 - height * eye.z
        // It has passed the eye.
        if (closeness < 0.02) return
        const was = { z, near }
        z = eye.z / closeness
        near = 1 - height
        ctx.save()
        ctx.setTransform(
          unit * z * near,
          0,
          0,
          unit * z * near,
          cx - eye.x * unit * z,
          cy - eye.y * unit * z
        )
        draw()
        ctx.restore()
        z = was.z
        near = was.near
      },
      sees(x, y, r) {
        const sx = (x * near - eye.x) * z
        const sy = (y * near - eye.y) * z
        const sr = r * near * z
        return (
          sx + sr > -view.hw &&
          sx - sr < view.hw &&
          sy + sr > -view.above &&
          sy - sr < view.below
        )
      },
      snap(x) {
        const scale = unit * z * near
        const from = cx - eye.x * unit * z
        return (Math.round(x * scale + from) - from) / scale
      },
      next(swell = 1, stray) {
        let { portal } = leg
        if (stray)
          portal = { ...portal, x: portal.x + stray.x, y: portal.y + stray.y }
        const reach = portalReach(portal)
        if (!scene.sees(portal.x, portal.y, reach)) return
        const inner = worlds[(at + 1) % count]!
        ctx.save()
        ctx.beginPath()
        portalPath(ctx, portal, swell)
        const ground = night ? inner.ground.night : inner.ground.day
        ctx.fillStyle = ground
        ctx.fill()
        if (level < DEEPEST && reach * unit * eye.z > 1.5) {
          ctx.clip()
          paintWorld(
            index + 1,
            eyeWithin({ ...leg, portal }, eye),
            0,
            level + 1
          )
        }
        ctx.restore()
      },
      by(time, draw) {
        if (night === (time === 'night')) draw()
      },
      hot: (to) => painter.hot?.(to) ?? 0,
      hand:
        play && on > 0
          ? {
              ...over(play.x, play.y),
              on,
              over: play.over,
              down: play.down
            }
          : NOBODY,
      press(toy) {
        const press = play?.presses.get(toy)
        return press && { at: press.at, ...over(press.x, press.y) }
      },
      pressed(toy) {
        const press = scene.press(toy)
        const isNew = press && recalled && press.at >= recalled.last
        return isNew && press.at < t ? press : undefined
      },
      keep<T>(make: () => T) {
        if (!recalled) return make()
        return (recalled.memory.mine ??= make()) as T
      },
      dt: recalled ? t - recalled.last : 0
    }

    ctx.save()
    scene.at(0, () => {
      world.draw(scene, night ? world.palette.night : world.palette.day)
    })
    ctx.restore()
  }

  paintWorld(first, eyeAt(legs[first]!, u), u, 0)
}

/**
 * One world at rest, drawn with any pen and with whatever colours it's given.
 * The caller says what to do about light that differs by day and by night.
 */
export function drawStill(
  pen: Pen,
  world: World,
  tall: boolean,
  colors: object,
  by: Scene['by']
) {
  world.draw(
    {
      pen,
      t: 0,
      fall: 0,
      rest: 1,
      px: 1,
      tall,
      at: (_, draw) => draw(),
      sees: () => true,
      snap: (x) => x,
      next: () => {},
      by,
      hot: () => 0,
      hand: NOBODY,
      press: () => undefined,
      pressed: () => undefined,
      keep: (make) => make(),
      dt: 0
    },
    colors
  )
}
