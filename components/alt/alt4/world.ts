/**
 * The physics of things lying on a page: no gravity, a lot of drag, real
 * weight and spin. Each object is a handful of discs, which is all a bounce
 * needs, and rolls off corners more smoothly than polygons do.
 */

export type Disc = { x: number; y: number; r: number }

export type Body = {
  x: number
  y: number
  angle: number
  vx: number
  vy: number
  spin: number
  /** Discs around the centre, in px. */
  discs: Disc[]
  mass: number
  inertia: number
  /** Half the longest side, for a quick reject. */
  reach: number
  moving: boolean
  /** Edges it was already hanging over, which it may cross back freely. */
  over: { left: boolean; right: boolean; top: boolean; bottom: boolean }
}

export type Bounds = {
  left: number
  right: number
  top: number
  bottom: number
}

export type Grip = {
  body: Body
  /** Where it is held, in the body's own frame. */
  localX: number
  localY: number
  /** Where the hand is, on the page. */
  x: number
  y: number
}

const STEP = 1 / 240
/** Drag as a rate, plus a part that grows with speed: thick water. */
const DRAG = 1.55
const DRAG_FAST = 0.001_35
const SPIN_DRAG = 1.9
/** A constant pull towards stopping, so nothing creeps. px/s² and rad/s². */
const SETTLE = 70
const SPIN_SETTLE = 0.5
const BOUNCE = 0.46
const WALL_BOUNCE = 0.52
const RUB = 0.16
const TOP_SPEED = 3600
const TOP_SPIN = 14
/** How hard the hand holds on, as a spring rate. */
const GRIP = 30
/** Most a body let go beyond an edge is moved back in one step, in px. */
const RETURN = 1.5

export function createBody(
  discs: Disc[],
  weight: number,
  x: number,
  y: number,
  angle: number
): Body {
  let area = 0
  let inertia = 0
  let reach = 0
  for (const disc of discs) {
    const a = disc.r * disc.r
    area += a
    inertia += a * (disc.x * disc.x + disc.y * disc.y + a * 0.5)
    reach = Math.max(reach, Math.hypot(disc.x, disc.y) + disc.r)
  }
  const mass = area * weight
  return {
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    spin: 0,
    discs,
    mass,
    inertia: inertia * weight,
    reach,
    moving: false,
    over: { left: false, right: false, top: false, bottom: false }
  }
}

/** Remember which edges a body hangs over, so it isn't shoved back in. */
export function noteOverhang(body: Body, bounds: Bounds) {
  const cos = Math.cos(body.angle)
  const sin = Math.sin(body.angle)
  body.over.left = false
  body.over.right = false
  body.over.top = false
  body.over.bottom = false
  for (const disc of body.discs) {
    const x = body.x + disc.x * cos - disc.y * sin
    const y = body.y + disc.x * sin + disc.y * cos
    if (x - disc.r < bounds.left) body.over.left = true
    if (x + disc.r > bounds.right) body.over.right = true
    if (y - disc.r < bounds.top) body.over.top = true
    if (y + disc.r > bounds.bottom) body.over.bottom = true
  }
}

/** Push a body at a point (relative to its centre) with an impulse. */
function kick(
  body: Body,
  rx: number,
  ry: number,
  ix: number,
  iy: number,
  sign: number
) {
  body.vx += (ix * sign) / body.mass
  body.vy += (iy * sign) / body.mass
  body.spin += ((rx * iy - ry * ix) * sign) / body.inertia
}

function hitWall(
  body: Body,
  rx: number,
  ry: number,
  nx: number,
  ny: number,
  depth: number
) {
  body.x += nx * depth
  body.y += ny * depth
  const vx = body.vx - body.spin * ry
  const vy = body.vy + body.spin * rx
  const into = vx * nx + vy * ny
  if (into >= 0) return
  const lever = rx * ny - ry * nx
  const push =
    (-(1 + WALL_BOUNCE) * into) /
    (1 / body.mass + (lever * lever) / body.inertia)
  kick(body, rx, ry, nx * push, ny * push, 1)
  // Rubbing along the edge turns some of the slide into spin.
  const tx = -ny
  const ty = nx
  const slide = vx * tx + vy * ty
  const grip = rx * ty - ry * tx
  const rub = Math.max(
    -push * RUB,
    Math.min(
      push * RUB,
      -slide / (1 / body.mass + (grip * grip) / body.inertia)
    )
  )
  kick(body, rx, ry, tx * rub, ty * rub, 1)
}

function walls(body: Body, bounds: Bounds) {
  const { over } = body
  const cos = Math.cos(body.angle)
  const sin = Math.sin(body.angle)
  let left = false
  let right = false
  let top = false
  let bottom = false
  for (const disc of body.discs) {
    const dx = disc.x * cos - disc.y * sin
    const dy = disc.x * sin + disc.y * cos
    const l = bounds.left - (body.x + dx - disc.r)
    if (l > 0) {
      left = true
      if (!over.left) hitWall(body, dx - disc.r, dy, 1, 0, l)
    }
    const r = body.x + dx + disc.r - bounds.right
    if (r > 0) {
      right = true
      if (!over.right) hitWall(body, dx + disc.r, dy, -1, 0, r)
    }
    const t = bounds.top - (body.y + dy - disc.r)
    if (t > 0) {
      top = true
      if (!over.top) hitWall(body, dx, dy - disc.r, 0, 1, t)
    }
    const b = body.y + dy + disc.r - bounds.bottom
    if (b > 0) {
      bottom = true
      if (!over.bottom) hitWall(body, dx, dy + disc.r, 0, -1, b)
    }
  }
  // Once it is clear of an edge, that edge counts again.
  if (!left) over.left = false
  if (!right) over.right = false
  if (!top) over.top = false
  if (!bottom) over.bottom = false
  // Whatever it hangs over, its middle stays inside, or comes back there.
  const { x, y } = body
  const back = (depth: number) => Math.min(depth, RETURN)
  if (x < bounds.left) hitWall(body, 0, 0, 1, 0, back(bounds.left - x))
  if (x > bounds.right) hitWall(body, 0, 0, -1, 0, back(x - bounds.right))
  if (y < bounds.top) hitWall(body, 0, 0, 0, 1, back(bounds.top - y))
  if (y > bounds.bottom) hitWall(body, 0, 0, 0, -1, back(y - bounds.bottom))
}

function collide(a: Body, b: Body) {
  const far = a.reach + b.reach
  const cx = b.x - a.x
  const cy = b.y - a.y
  if (cx * cx + cy * cy > far * far) return false
  const ac = Math.cos(a.angle)
  const as = Math.sin(a.angle)
  const bc = Math.cos(b.angle)
  const bs = Math.sin(b.angle)
  let touched = false
  for (const p of a.discs) {
    const px = p.x * ac - p.y * as
    const py = p.x * as + p.y * ac
    for (const q of b.discs) {
      const qx = q.x * bc - q.y * bs
      const qy = q.x * bs + q.y * bc
      let nx = b.x + qx - (a.x + px)
      let ny = b.y + qy - (a.y + py)
      const apart = Math.hypot(nx, ny)
      const depth = p.r + q.r - apart
      if (depth <= 0) continue
      touched = true
      if (apart > 1e-6) {
        nx /= apart
        ny /= apart
      } else {
        nx = 1
        ny = 0
      }
      const share = b.mass / (a.mass + b.mass)
      a.x -= nx * depth * share
      a.y -= ny * depth * share
      b.x += nx * depth * (1 - share)
      b.y += ny * depth * (1 - share)

      const rax = px + nx * p.r
      const ray = py + ny * p.r
      const rbx = qx - nx * q.r
      const rby = qy - ny * q.r
      const vx = b.vx - b.spin * rby - (a.vx - a.spin * ray)
      const vy = b.vy + b.spin * rbx - (a.vy + a.spin * rax)
      const into = vx * nx + vy * ny
      if (into >= 0) continue
      const la = rax * ny - ray * nx
      const lb = rbx * ny - rby * nx
      const push =
        (-(1 + BOUNCE) * into) /
        (1 / a.mass +
          1 / b.mass +
          (la * la) / a.inertia +
          (lb * lb) / b.inertia)
      kick(a, rax, ray, nx * push, ny * push, -1)
      kick(b, rbx, rby, nx * push, ny * push, 1)
      const tx = -ny
      const ty = nx
      const slide = vx * tx + vy * ty
      const ta = rax * ty - ray * tx
      const tb = rbx * ty - rby * tx
      const rub = Math.max(
        -push * RUB,
        Math.min(
          push * RUB,
          -slide /
            (1 / a.mass +
              1 / b.mass +
              (ta * ta) / a.inertia +
              (tb * tb) / b.inertia)
        )
      )
      kick(a, rax, ray, tx * rub, ty * rub, -1)
      kick(b, rbx, rby, tx * rub, ty * rub, 1)
    }
  }
  return touched
}

function pull(grip: Grip) {
  const { body } = grip
  const cos = Math.cos(body.angle)
  const sin = Math.sin(body.angle)
  const rx = grip.localX * cos - grip.localY * sin
  const ry = grip.localX * sin + grip.localY * cos
  const ax = grip.x - (body.x + rx)
  const ay = grip.y - (body.y + ry)
  const vx = body.vx - body.spin * ry
  const vy = body.vy + body.spin * rx
  // A critically damped spring at the point where it is held.
  const lever = 1 / body.mass + (rx * rx + ry * ry) / body.inertia
  const fx = ((ax * GRIP - 2 * vx) * GRIP * STEP) / lever
  const fy = ((ay * GRIP - 2 * vy) * GRIP * STEP) / lever
  kick(body, rx, ry, fx, fy, 1)
  // The rest of the hand steadies it a little.
  body.spin *= Math.exp(-5 * STEP)
}

/** Move everything on by `seconds`. Returns whether anything still moves. */
export function advance(
  bodies: readonly Body[],
  seconds: number,
  grip: Grip | null,
  boundsOf: (body: Body) => Bounds
) {
  const steps = Math.max(1, Math.round(seconds / STEP))
  for (let s = 0; s < steps; s++) {
    if (grip) pull(grip)
    for (const body of bodies) {
      if (!body.moving) continue
      const held = grip?.body === body
      const speed = Math.hypot(body.vx, body.vy)
      if (!held) {
        const slowed = Math.max(
          0,
          speed * Math.exp(-(DRAG + speed * DRAG_FAST) * STEP) - SETTLE * STEP
        )
        const keep = speed > 0 ? Math.min(slowed, TOP_SPEED) / speed : 0
        body.vx *= keep
        body.vy *= keep
        const spin = Math.abs(body.spin)
        const turned = Math.max(
          0,
          spin * Math.exp(-SPIN_DRAG * STEP) - SPIN_SETTLE * STEP
        )
        body.spin = Math.sign(body.spin) * Math.min(turned, TOP_SPIN)
      }
      body.x += body.vx * STEP
      body.y += body.vy * STEP
      body.angle += body.spin * STEP
    }
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i]!
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j]!
        if (!a.moving && !b.moving) continue
        if (collide(a, b)) {
          a.moving = true
          b.moving = true
        }
      }
    }
    for (const body of bodies) {
      if (body.moving && grip?.body !== body) walls(body, boundsOf(body))
    }
  }

  let any = false
  for (const body of bodies) {
    if (!body.moving) continue
    if (
      grip?.body !== body &&
      Math.hypot(body.vx, body.vy) < 3 &&
      Math.abs(body.spin) < 0.02
    ) {
      body.vx = 0
      body.vy = 0
      body.spin = 0
      body.moving = false
    } else any = true
  }
  return any
}

/** Put a body right under the hand that holds it. */
function hold({ body, localX, localY, x, y }: Grip) {
  const cos = Math.cos(body.angle)
  const sin = Math.sin(body.angle)
  body.x = x - (localX * cos - localY * sin)
  body.y = y - (localX * sin + localY * cos)
}

/**
 * The same world for somebody who asked for less motion. What is held stays
 * under the hand, the others only make way, and nothing keeps any speed.
 */
export function place(
  bodies: readonly Body[],
  grip: Grip | null,
  boundsOf: (body: Body) => Bounds
) {
  if (grip) hold(grip)
  for (let pass = 0; pass < 8; pass++) {
    let touched = false
    for (const [i, a] of bodies.entries()) {
      for (const b of bodies.slice(i + 1)) touched = collide(a, b) || touched
    }
    if (grip) hold(grip)
    for (const body of bodies) {
      if (grip?.body !== body) walls(body, boundsOf(body))
      body.vx = 0
      body.vy = 0
      body.spin = 0
      body.moving = false
    }
    if (!touched) break
  }
}
