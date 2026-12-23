import { rgb, STROKE_FLOATS, type Strokes } from './layout'
import { createRandom, smooth } from './textures'

/**
 * Decides where every stroke goes, the way a painter works: a wide brush to
 * block in the masses, then smaller ones only where the picture is still
 * wrong. Strokes run along the forms, and one is kept only if it brings the
 * painting closer to the picture.
 *
 * After Hertzmann, "Painterly rendering with curved brush strokes of multiple
 * sizes" (1998), with a trial of each stroke added.
 *
 * Pure arithmetic on arrays, so it can run in a worker.
 */

/** x, y, radius x, radius y, how finished (0 bare to 1 worked up), softness. */
export type Finish = readonly [number, number, number, number, number, number]

/** x, y, radius, degrees: which way to lay strokes on a plane with no edges. */
export type Guide = readonly [number, number, number, number]

/**
 * A stroke placed by hand once the rest is done: where it starts, what it
 * passes through, where it ends, its width, its colour as #rrggbb, and how dry
 * the brush is, 0 to 1.
 */
export type Touch = readonly [
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
  dry?: number
]

/** x, y, width, height, corner radius; may lie outside the picture. */
export type Bare = readonly [number, number, number, number, number]

/** Distance from a rounded box, negative inside it. */
function fromBox(x: number, y: number, [bx, by, bw, bh, r]: Bare) {
  const qx = Math.abs(x - bx - bw / 2) - bw / 2 + r
  const qy = Math.abs(y - by - bh / 2) - bh / 2 + r
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
    Math.min(Math.max(qx, qy), 0) -
    r
  )
}

/** A brush, and how finished a passage must be for it to come out. */
export type Brush = {
  /** As a fraction of the picture. */
  width: number
  from: number
  /** Mean error, 0 to 1, a patch may keep before this brush touches it. */
  tolerance: number
}

export type PlanOptions = {
  /** RGBA, square. */
  pixels: Uint8ClampedArray
  size: number
  /** How wide it will be on the page, in CSS pixels. */
  shown: number
  seed: number
  /** Where the picture is worked up and where the canvas is left. */
  finish: readonly Finish[]
  /** Widest first. */
  brushes: readonly Brush[]
  /** Direction for passages with nothing to follow, in degrees. */
  lean: number
  guides?: readonly Guide[]
  touches?: readonly Touch[]
  /** Cloth that must stay bare. */
  bare?: readonly Bare[]
  /** Seconds the whole painting takes. */
  seconds: number
  /** How far colours wander from the picture, 0 to 1. */
  liberty?: number
  /**
   * How much thinner the broad first strokes are where fine ones will follow,
   * 0 to 1. Their furrows, showing between the last strokes, would scar a face.
   */
  thin?: number
}

type Plane = Float32Array

/**
 * How much of its width a stroke has this far along it: a small brush is a
 * pointed round. `point` goes from 0, flat, to 1. The same as in the shader.
 */
function girth(t: number, point: number) {
  const pressed = 0.5 + 0.5 * smooth(Math.min(1, t / 0.2))
  const lifted = 0.2 + 0.8 * smooth(Math.min(1, (1 - t) / 0.5))
  return 1 + (pressed * lifted - 1) * point
}

/** One horizontal and one vertical running mean, edges held. */
function boxBlur(src: Plane, tmp: Plane, n: number, radius: number) {
  const scale = 1 / (radius * 2 + 1)
  const inside = n - radius
  for (let y = 0; y < n; y++) {
    const row = y * n
    const first = src[row]!
    const last = src[row + n - 1]!
    let sum = first * radius
    for (let x = 0; x < radius; x++) sum += src[row + Math.min(x, n - 1)]!
    let x = 0
    for (; x < n && (x < radius || x >= inside); x++) {
      sum += x < inside ? src[row + x + radius]! : last
      tmp[row + x] = sum * scale
      sum -= x < radius ? first : src[row + x - radius]!
    }
    for (; x < inside; x++) {
      sum += src[row + x + radius]!
      tmp[row + x] = sum * scale
      sum -= src[row + x - radius]!
    }
    for (; x < n; x++) {
      sum += last
      tmp[row + x] = sum * scale
      sum -= x < radius ? first : src[row + x - radius]!
    }
  }
  // Down the columns, but a whole row at a time: memory is read in order.
  const sums = new Float32Array(n)
  for (let x = 0; x < n; x++) sums[x] = tmp[x]! * radius
  for (let y = 0; y < radius; y++) {
    const row = Math.min(y, n - 1) * n
    for (let x = 0; x < n; x++) sums[x]! += tmp[row + x]!
  }
  for (let y = 0; y < n; y++) {
    const enters = Math.min(y + radius, n - 1) * n
    const leaves = Math.max(y - radius, 0) * n
    const row = y * n
    for (let x = 0; x < n; x++) {
      const sum = sums[x]! + tmp[enters + x]!
      src[row + x] = sum * scale
      sums[x] = sum - tmp[leaves + x]!
    }
  }
}

/** Two box passes stand in for a Gaussian of this sigma. */
function blurred(src: Plane, n: number, sigma: number) {
  const out = src.slice()
  const radius = Math.round(Math.sqrt(6 * sigma * sigma + 1) / 2 - 0.5)
  if (radius < 1) return out
  const tmp = new Float32Array(out.length)
  for (let i = 0; i < 2; i++) boxBlur(out, tmp, n, radius)
  return out
}

type Color = [Plane, Plane, Plane]

function smoothNoise(random: () => number, cells: number) {
  const lattice = Float32Array.from({ length: (cells + 2) ** 2 }, () =>
    random()
  )
  return (x: number, y: number) => {
    const fx = Math.min(Math.max(x, 0), 0.9999) * cells
    const fy = Math.min(Math.max(y, 0), 0.9999) * cells
    const ix = Math.floor(fx)
    const iy = Math.floor(fy)
    const tx = smooth(fx - ix)
    const ty = smooth(fy - iy)
    const at = (cx: number, cy: number) => lattice[cy * (cells + 2) + cx]!
    return (
      (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) +
      (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty
    )
  }
}

/** Average blocks of `step` pixels. */
function shrunk(src: Plane, n: number, step: number) {
  if (step === 1) return src
  const m = Math.floor(n / step)
  const out = new Float32Array(m * m)
  for (let y = 0; y < m; y++) {
    for (let x = 0; x < m; x++) {
      let sum = 0
      for (let j = 0; j < step; j++) {
        for (let i = 0; i < step; i++) {
          sum += src[(y * step + j) * n + x * step + i]!
        }
      }
      out[y * m + x] = sum / (step * step)
    }
  }
  return out
}

/** Side of the coarse grids that hold the painter's lean and the finish. */
const LEAN = 64
const FINISH = 160
/** More cells than any grid here has, to pack two numbers into one. */
const CELLS = 2 ** 20

type Field = { cos: Plane; sin: Plane; size: number; step: number }

/**
 * Unit direction of the form, as cos and sin, as seen through a brush of this
 * width: a wide brush follows the big forms and ignores the small ones.
 */
function followForms(
  full: Plane,
  fullSize: number,
  width: number,
  lean: { angle: Plane; firm: Plane }
): Field {
  const step = width > 18 ? 4 : width > 7 ? 2 : 1
  const n = Math.floor(fullSize / step)
  const luma = blurred(shrunk(full, fullSize, step), n, (width * 0.2) / step)
  const size = n * n
  const xx = new Float32Array(size)
  const yy = new Float32Array(size)
  const xy = new Float32Array(size)
  for (let y = 1; y < n - 1; y++) {
    for (let x = 1; x < n - 1; x++) {
      const i = y * n + x
      const nw = luma[i - n - 1]!
      const ne = luma[i - n + 1]!
      const sw = luma[i + n - 1]!
      const se = luma[i + n + 1]!
      const gx = 3 * (ne + se - nw - sw) + 10 * (luma[i + 1]! - luma[i - 1]!)
      const gy = 3 * (sw + se - nw - ne) + 10 * (luma[i + n]! - luma[i - n]!)
      xx[i] = gx * gx
      yy[i] = gy * gy
      xy[i] = gx * gy
    }
  }
  // Near an edge the fine scale leads; out in the flats the nearest strong
  // form does, faintly, and past that the painter's own lean.
  const near = Math.max(fullSize / 190, width * 0.5) / step
  const scales: [number, number][] = [
    [near, 1],
    [near * 2.6, 0.3],
    [near * 7, 0.08]
  ]
  const exx = new Float32Array(size)
  const eyy = new Float32Array(size)
  const exy = new Float32Array(size)
  for (const [sigma, weight] of scales) {
    const bx = blurred(xx, n, sigma)
    const by = blurred(yy, n, sigma)
    const bz = blurred(xy, n, sigma)
    for (let i = 0; i < size; i++) {
      exx[i]! += bx[i]! * weight
      eyy[i]! += by[i]! * weight
      exy[i]! += bz[i]! * weight
    }
  }
  const cos = new Float32Array(size)
  const sin = new Float32Array(size)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x
      const cell =
        Math.min(LEAN - 1, Math.floor((y / n) * LEAN)) * LEAN +
        Math.min(LEAN - 1, Math.floor((x / n) * LEAN))
      const own = lean.angle[cell]!
      const bias = lean.firm[cell]!
      // The lean enters as the gradient it would have: a right angle away.
      const sinOwn = Math.sin(own)
      const cosOwn = Math.cos(own)
      const spread =
        exx[i]! - eyy[i]! + bias * (sinOwn * sinOwn - cosOwn * cosOwn)
      const twist = 2 * (exy[i]! - bias * sinOwn * cosOwn)
      // The strongest gradient's direction, turned a quarter to run along it.
      // eslint-disable-next-line unicorn/prefer-modern-math-apis -- hypot is far slower, and this runs for every pixel
      const long = Math.sqrt(spread * spread + twist * twist)
      let gx = spread + long
      let gy = twist
      if (gx < 1e-9 * (1 + Math.abs(gy))) {
        gx = Math.abs(twist) < 1e-12 ? 0 : twist
        gy = long - spread
      }
      // eslint-disable-next-line unicorn/prefer-modern-math-apis -- as above
      const l = Math.sqrt(gx * gx + gy * gy) || 1
      cos[i] = -gy / l
      sin[i] = gx / l
    }
  }
  return { cos, sin, size: n, step }
}

/** Which cell of a field a point falls in, held to the picture's edges. */
function cellAt({ size, step }: Field, x: number, y: number) {
  const col = Math.min(size - 1, Math.max(0, Math.floor(x / step)))
  const row = Math.min(size - 1, Math.max(0, Math.floor(y / step)))
  return row * size + col
}

/** Position along a Hilbert curve, so neighbours in order are neighbours. */
function wanderingIndex(x: number, y: number, side: number) {
  let d = 0
  for (let s = side / 2; s >= 1; s /= 2) {
    const rx = (x & s) > 0 ? 1 : 0
    const ry = (y & s) > 0 ? 1 : 0
    d += s * s * ((3 * rx) ^ ry)
    x &= s - 1
    y &= s - 1
    if (ry === 0) {
      if (rx === 1) {
        x = s - 1 - x
        y = s - 1 - y
      }
      const swap = x
      x = y
      y = swap
    }
  }
  return d
}

/**
 * For the curve that is halfway from one point to another when it goes
 * `through` a third: one coordinate of its handle at either `end`.
 */
const bend = (from: number, through: number, to: number, end: number) =>
  end + ((2 * through - (from + to) / 2 - end) * 2) / 3

/** The strokes, one brush at a time, so painting can start before planning ends. */
export function* planLayers(options: PlanOptions): Generator<Strokes> {
  const { pixels, size: n, seed, finish, brushes, lean, seconds } = options
  const liberty = options.liberty ?? 1
  const thin = options.thin ?? 0
  const chance = createRandom(seed)
  const area = n * n

  const source: Color = [
    new Float32Array(area),
    new Float32Array(area),
    new Float32Array(area)
  ]
  const luma = new Float32Array(area)
  for (let i = 0; i < area; i++) {
    const r = pixels[i * 4]! / 255
    const g = pixels[i * 4 + 1]! / 255
    const b = pixels[i * 4 + 2]! / 255
    source[0][i] = r
    source[1][i] = g
    source[2][i] = b
    luma[i] = r * 0.35 + g * 0.5 + b * 0.15
  }
  const drift = smoothNoise(chance, 4)
  const leaning = {
    angle: new Float32Array(LEAN * LEAN),
    firm: new Float32Array(LEAN * LEAN)
  }
  for (let i = 0; i < LEAN * LEAN; i++) {
    const x = ((i % LEAN) + 0.5) / LEAN
    const y = (Math.floor(i / LEAN) + 0.5) / LEAN
    // Directions are averaged doubled, because a stroke has no front or back.
    const own = (lean * Math.PI) / 90 + (drift(x, y) - 0.5) * 2.6
    let cx = Math.cos(own) * 0.12
    let cy = Math.sin(own) * 0.12
    let firm = 0
    for (const [gx, gy, radius, degrees] of options.guides ?? []) {
      const pull = Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) / radius ** 2)
      cx += Math.cos((degrees * Math.PI) / 90) * pull
      cy += Math.sin((degrees * Math.PI) / 90) * pull
      firm = Math.max(firm, pull)
    }
    leaning.angle[i] = Math.atan2(cy, cx) / 2
    leaning.firm[i] = 0.012 + firm * 0.16
  }

  const edgeNoise = smoothNoise(chance, 5)
  const edgeNoiseFine = smoothNoise(chance, 19)
  const bare = options.bare ?? []
  const worked = new Float32Array(FINISH * FINISH)
  const spared = new Float32Array(FINISH * FINISH)
  for (let i = 0; i < worked.length; i++) {
    const x = ((i % FINISH) + 0.5) / FINISH
    const y = (Math.floor(i / FINISH) + 0.5) / FINISH
    let level = 0
    for (const [cx, cy, rx, ry, top, softness] of finish) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
      const t = Math.min(Math.max((1 + softness - d) / (2 * softness), 0), 1)
      level = Math.max(level, top * t * t * (3 - 2 * t))
    }
    // The outline wanders, but only where the picture is giving out anyway.
    const loose = Math.min(1, Math.max(0, 1.3 - level))
    level +=
      ((edgeNoise(x, y) - 0.5) * 0.62 + (edgeNoiseFine(x, y) - 0.5) * 0.24) *
      loose
    worked[i] = level
    for (const box of bare) {
      const far = fromBox(x, y, box)
      level = Math.min(
        level,
        far * 9 - edgeNoise(x, y) * 0.8 - edgeNoiseFine(x, y) * 0.4
      )
    }
    spared[i] = level
  }

  const levelAt = (plane: Plane, x: number, y: number) =>
    plane[Math.floor((y / n) * FINISH) * FINISH + Math.floor((x / n) * FINISH)]!

  // What the canvas looks like so far, and whether there is paint on it.
  const canvas: Color = [
    new Float32Array(area),
    new Float32Array(area),
    new Float32Array(area)
  ]
  const covered = new Uint8Array(area)

  let capacity = 1024
  let data = new Float32Array(capacity * STROKE_FLOATS)
  let count = 0

  // Scratch for one stroke's trial.
  const trialIndex = new Int32Array(area)
  const trialSide = new Float32Array(area)
  const stamp = new Int32Array(area)
  let stampId = 0

  const inPicture = (v: number) => Math.min(n - 1, Math.max(0, v))
  /** How far past the picture a stroke may run: further here, less there. */
  const slack = (x: number, y: number) =>
    n * (0.15 * edgeNoise(x / n, y / n) + 0.04 * edgeNoiseFine(x / n, y / n))
  /**
   * Would a brush of this radius touch cloth that is to be left bare? The
   * border wanders, but never into the cloth.
   */
  const keepOff = (x: number, y: number, radius: number) => {
    if (!bare.length) return false
    const wander =
      0.1 * edgeNoise(x / n, y / n) + 0.04 * edgeNoiseFine(x / n, y / n)
    return bare.some((box) => fromBox(x / n, y / n, box) < radius / n + wander)
  }

  const layers = brushes.length
  // The first wide strokes are worth watching, so they get their time.
  const shares = brushes.map((_, i) => (i === 0 ? 2.1 : i === 1 ? 1.35 : 1))
  const total = shares.reduce((a, b) => a + b, 0)
  let clock = 0

  for (const [layer, brush] of brushes.entries()) {
    const width = brush.width * n
    const wide = (brush.width * options.shown - 7) / 10
    const point = 1 - smooth(Math.min(1, Math.max(0, wide)))
    const field = followForms(luma, n, width, leaning)
    const target: Color = [
      blurred(source[0], n, width * 0.16),
      blurred(source[1], n, width * 0.16),
      blurred(source[2], n, width * 0.16)
    ]
    const cell = Math.max(width * (layer === 0 ? 0.62 : 0.7), 1.6)
    const cols = Math.ceil(n / cell)
    let side = 1
    while (side < cols) side *= 2
    // Small brushes only go where the picture is worked up. The order takes no
    // notice of bare cloth, so a face is the same whatever the words leave.
    const places: number[] = []
    for (let gy = 0; gy < cols; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const px = Math.min(n - 1, (gx + 0.5) * cell)
        const py = Math.min(n - 1, (gy + 0.5) * cell)
        if (levelAt(worked, px, py) < brush.from) continue
        places.push(wanderingIndex(gx, gy, side) * CELLS + gy * cols + gx)
      }
    }
    const order = Float64Array.from(places).toSorted()
    const hands = Math.max(3, Math.min(9, Math.round(cols / 5)))
    const chunk = Math.ceil(order.length / hands)
    const depth = layer / Math.max(1, layers - 1)
    count = 0
    // A wide brush can be tried on every second or third pixel.
    const grain = width > 26 ? 3 : width > 12 ? 2 : 1

    for (let step = 0; step < chunk; step++) {
      for (let hand = 0; hand < hands; hand++) {
        const slot = hand * chunk + step
        if (slot >= order.length) continue
        const place = order[slot]! % CELLS
        // Every spot has its own luck, for the same reason.
        const random = createRandom(seed + layer * 7919 + place * 104_729)
        const cx = ((place % cols) + 0.5 + (random() - 0.5) * 0.7) * cell
        const cy =
          (Math.floor(place / cols) + 0.5 + (random() - 0.5) * 0.7) * cell
        if (cx < 0 || cy < 0 || cx >= n || cy >= n) continue
        if (keepOff(cx, cy, width * 0.45)) continue
        const level = levelAt(spared, cx, cy)
        if (level < brush.from - 0.15) continue

        // How wrong is this patch, and where most?
        const reach = Math.max(1, Math.round(cell * 0.5))
        let wrong = 0
        let samples = 0
        let missed = 0
        let worst = -1
        let sx = Math.floor(cx)
        let sy = Math.floor(cy)
        const stride = Math.max(1, Math.floor(reach / 5))
        for (let y = sy - reach; y <= sy + reach; y += stride) {
          if (y < 0 || y >= n) continue
          for (let x = sx - reach; x <= sx + reach; x += stride) {
            if (x < 0 || x >= n) continue
            const i = y * n + x
            let e = 1.2
            if (covered[i]) {
              const dr = target[0][i]! - canvas[0][i]!
              const dg = target[1][i]! - canvas[1][i]!
              const db = target[2][i]! - canvas[2][i]!
              e = Math.sqrt(dr * dr * 0.9 + dg * dg * 1.3 + db * db * 0.6)
            }
            wrong += e
            samples++
            if (e > 0.24) missed++
            if (e > worst) {
              worst = e
              sx = x
              sy = y
            }
          }
        }
        if (!samples) continue
        if (keepOff(sx, sy, width * 0.45)) {
          sx = Math.floor(cx)
          sy = Math.floor(cy)
        }
        // Less is let pass where the picture is worked up the most.
        const strict =
          1 - 0.45 * smooth(Math.min(1, Math.max(0, level - 1.1) / 0.4))
        if (
          wrong / samples < brush.tolerance * strict &&
          !(level > 0.85 && layer > 1 && missed / samples > 0.12)
        ) {
          continue
        }

        // Trace the form both ways from the worst point.
        const longest = width * (layer === 0 ? 5.4 : 5.6 + depth * 1.4)
        const wanted = longest * (0.5 + 0.5 * random())
        const stepLength = Math.max(1, width * 0.3)
        const start = sy * n + sx
        const c0 = target[0][start]!
        const c1 = target[1][start]!
        const c2 = target[2][start]!
        const give = layer === 0 ? 0.3 : 0.2 - depth * 0.09
        // Now and then the blocking-in cuts across the form.
        const turn =
          layer === 0 && level > 0.5 && random() < 0.16
            ? random() < 0.5
              ? 0.9
              : -0.9
            : 0
        const turnCos = Math.cos(turn)
        const turnSin = Math.sin(turn)
        const path: number[] = [sx, sy]
        for (const sign of [1, -1]) {
          let x = sx
          let y = sy
          const cos0 = field.cos[cellAt(field, sx, sy)]!
          const sin0 = field.sin[cellAt(field, sx, sy)]!
          let dx = (cos0 * turnCos - sin0 * turnSin) * sign
          let dy = (cos0 * turnSin + sin0 * turnCos) * sign
          let gone = 0
          while (gone < wanted / 2) {
            x += dx * stepLength
            y += dy * stepLength
            gone += stepLength
            const px = Math.round(x)
            const py = Math.round(y)
            const past = Math.max(-px, -py, px - n + 1, py - n + 1)
            if (past > 0 && past > slack(px, py)) break
            if (keepOff(px, py, width * 0.45)) break
            const i = inPicture(py) * n + inPicture(px)
            const off =
              Math.abs(target[0][i]! - c0) +
              Math.abs(target[1][i]! - c1) +
              Math.abs(target[2][i]! - c2)
            if (off > give * 3) break
            if (sign > 0) path.push(x, y)
            else path.unshift(x, y)
            const cosHere = field.cos[cellAt(field, px, py)]!
            const sinHere = field.sin[cellAt(field, px, py)]!
            let fx = cosHere * turnCos - sinHere * turnSin
            let fy = cosHere * turnSin + sinHere * turnCos
            if (fx * dx + fy * dy < 0) {
              fx = -fx
              fy = -fy
            }
            dx = dx * 0.45 + fx * 0.55
            dy = dy * 0.45 + fy * 0.55
            const l = Math.hypot(dx, dy) || 1
            dx /= l
            dy /= l
          }
        }
        // Half the strokes are pulled the other way.
        if (random() < 0.5) {
          for (let a = 0, b = path.length - 2; a < b; a += 2, b -= 2) {
            const ax = path[a]!
            const ay = path[a + 1]!
            path[a] = path[b]!
            path[a + 1] = path[b + 1]!
            path[b] = ax
            path[b + 1] = ay
          }
        }
        let points = path.length / 2
        if (points < 2) {
          // Nowhere to go: a dab, laid along the form.
          const dx = field.cos[cellAt(field, sx, sy)]! * width * 0.55
          const dy = field.sin[cellAt(field, sx, sy)]! * width * 0.55
          path.length = 0
          path.push(sx - dx, sy - dy, sx, sy, sx + dx, sy + dy)
          points = 3
        }

        // One cubic through the traced path, run on a little at both ends
        // because the ends of a stroke are ragged.
        let length = 0
        for (let p = 2; p < path.length; p += 2) {
          length += Math.hypot(
            path[p]! - path[p - 2]!,
            path[p + 1]! - path[p - 1]!
          )
        }
        const near = Math.min(
          points - 1,
          Math.max(1, Math.round((points - 1) * 0.3))
        )
        const startX = path[0]!
        const startY = path[1]!
        const endX = path[points * 2 - 2]!
        const endY = path[points * 2 - 1]!
        let hx = path[near * 2]! - startX
        let hy = path[near * 2 + 1]! - startY
        const hl = Math.hypot(hx, hy) || 1
        hx /= hl
        hy /= hl
        let ux = endX - path[(points - 1 - near) * 2]!
        let uy = endY - path[(points - 1 - near) * 2 + 1]!
        const ul = Math.hypot(ux, uy) || 1
        ux /= ul
        uy /= ul
        const loose = Math.min(1, Math.max(0, 1.05 - level) * 1.6)
        const ragged = layer === 0 ? 1 : 0.3 + 0.7 * loose
        let lead = width * (0.14 + 0.2 * ragged)
        let trail = width * (0.12 + 0.72 * ragged)
        while (
          trail > width * 0.1 &&
          keepOff(endX + ux * trail, endY + uy * trail, width * 0.35)
        ) {
          trail *= 0.6
        }
        if (keepOff(startX - hx * lead, startY - hy * lead, width * 0.35)) {
          lead *= 0.3
        }
        const full = length + lead + trail
        const curve = [
          startX - hx * lead,
          startY - hy * lead,
          startX - hx * lead + (hx * full) / 3,
          startY - hy * lead + (hy * full) / 3,
          endX + ux * trail - (ux * full) / 3,
          endY + uy * trail - (uy * full) / 3,
          endX + ux * trail,
          endY + uy * trail
        ]
        // From here on the path is the curve itself, short of its ragged ends,
        // so that what the plan thinks is covered really will be.
        const pieces = Math.max(2, Math.min(points - 1, 10))
        const t0 = (lead * 0.6) / full
        const t1 = 1 - (trail * 0.75) / full
        path.length = 0
        for (let p = 0; p <= pieces; p++) {
          const t = t0 + ((t1 - t0) * p) / pieces
          const s = 1 - t
          const k0 = s * s * s
          const k1 = 3 * s * s * t
          const k2 = 3 * s * t * t
          const k3 = t * t * t
          path.push(
            k0 * curve[0]! + k1 * curve[2]! + k2 * curve[4]! + k3 * curve[6]!,
            k0 * curve[1]! + k1 * curve[3]! + k2 * curve[5]! + k3 * curve[7]!
          )
        }
        points = pieces + 1

        // Try it: which pixels would it cover, and is that better?
        stampId++
        let touched = 0
        const a = [0, 0, 0]
        const b = [0, 0, 0]
        let na = 0
        let nb = 0
        for (let p = 0; p < points - 1; p++) {
          const x0 = path[p * 2]!
          const y0 = path[p * 2 + 1]!
          const x1 = path[p * 2 + 2]!
          const y1 = path[p * 2 + 3]!
          const ex = x1 - x0
          const ey = y1 - y0
          const seg = Math.hypot(ex, ey) || 1e-3
          const tx = ex / seg
          const ty = ey / seg
          const along = t0 + ((t1 - t0) * (p + 0.5)) / pieces
          const half = width * 0.4 * girth(along, point)
          const minX = Math.max(
            0,
            Math.floor((Math.min(x0, x1) - half) / grain)
          )
          const maxX = Math.min(n - 1, Math.max(x0, x1) + half)
          const minY = Math.max(
            0,
            Math.floor((Math.min(y0, y1) - half) / grain)
          )
          const maxY = Math.min(n - 1, Math.max(y0, y1) + half)
          for (let y = minY * grain; y <= maxY; y += grain) {
            for (let x = minX * grain; x <= maxX; x += grain) {
              const i = y * n + x
              if (stamp[i] === stampId) continue
              const rx = x - x0
              const ry = y - y0
              const t = rx * tx + ry * ty
              if (t < -0.5 || t > seg + 0.5) continue
              const d = -rx * ty + ry * tx
              if (d < -half || d > half) continue
              stamp[i] = stampId
              trialIndex[touched] = i
              const side = d / half
              trialSide[touched++] = side
              if (side < 0) {
                a[0]! += target[0][i]!
                a[1]! += target[1][i]!
                a[2]! += target[2][i]!
                na++
              } else {
                b[0]! += target[0][i]!
                b[1]! += target[1][i]!
                b[2]! += target[2][i]!
                nb++
              }
            }
          }
        }
        if (!touched) continue
        for (let c = 0; c < 3; c++) {
          a[c] = na ? a[c]! / na : 0
          b[c] = nb ? b[c]! / nb : a[c]!
          if (!na) a[c] = b[c]!
        }
        // The halves lean toward each other; streaks do the rest.
        const wander =
          liberty * (0.06 - depth * 0.045) * (1.45 - Math.min(level, 1.2) * 0.8)
        const value = (random() - 0.5) * wander * 1.6
        const warmth = (random() - 0.5) * wander * 1.8
        const jitter = [value + warmth, value, value - warmth]
        for (let c = 0; c < 3; c++) {
          const mid = (a[c]! + b[c]!) / 2
          a[c] = Math.min(
            1,
            Math.max(0, mid + (a[c]! - mid) * 0.9 + jitter[c]!)
          )
          b[c] = Math.min(
            1,
            Math.max(0, mid + (b[c]! - mid) * 0.9 + jitter[c]!)
          )
        }
        let gain = 0
        for (let k = 0; k < touched; k++) {
          const i = trialIndex[k]!
          const mix = Math.min(1, Math.max(0, trialSide[k]! * 0.5 + 0.5))
          let after = 0
          let before = 0
          for (let c = 0; c < 3; c++) {
            const want = target[c as 0][i]!
            const made = a[c]! + (b[c]! - a[c]!) * mix
            after += (want - made) ** 2
            before += (want - canvas[c as 0][i]!) ** 2
          }
          gain += (covered[i] ? before : before + 0.35) - after
        }
        if (gain / touched < (layer === 0 ? -0.05 : 0.0006)) continue
        for (let k = 0; k < touched; k++) {
          const i = trialIndex[k]!
          const mix = Math.min(1, Math.max(0, trialSide[k]! * 0.5 + 0.5))
          const r = a[0]! + (b[0]! - a[0]!) * mix
          const g = a[1]! + (b[1]! - a[1]!) * mix
          const bl = a[2]! + (b[2]! - a[2]!) * mix
          for (let dy = 0; dy < grain; dy++) {
            for (let dx = 0; dx < grain; dx++) {
              const j = i + dy * n + dx
              if (j >= area) continue
              covered[j] = 1
              canvas[0][j] = r
              canvas[1][j] = g
              canvas[2][j] = bl
            }
          }
        }
        // The ends are ragged, and some bristles reach right to them. Where that
        // would be wrong, suppose they do, so that a later stroke puts it right.
        for (const [x0, y0, x1, y1] of [
          [curve[0]!, curve[1]!, path[0]!, path[1]!],
          [path[pieces * 2]!, path[pieces * 2 + 1]!, curve[6]!, curve[7]!]
        ] as const) {
          const seg = Math.hypot(x1 - x0, y1 - y0) || 1e-3
          const tx = (x1 - x0) / seg
          const ty = (y1 - y0) / seg
          const half = width * 0.4 * (1 - point * 0.6)
          const right = Math.min(n - 1, Math.max(x0, x1) + half)
          const bottom = Math.min(n - 1, Math.max(y0, y1) + half)
          const left = Math.max(0, Math.floor(Math.min(x0, x1) - half))
          const top = Math.max(0, Math.floor(Math.min(y0, y1) - half))
          for (let y = top; y <= bottom; y++) {
            for (let x = left; x <= right; x++) {
              const t = (x - x0) * tx + (y - y0) * ty
              const d = (y - y0) * tx - (x - x0) * ty
              const i = y * n + x
              if (t < 0 || t > seg || d < -half || d > half) continue
              if (!covered[i] || stamp[i] === stampId) continue
              const mix = (d / half) * 0.5 + 0.5
              let after = 0
              let before = 0
              for (let c = 0; c < 3; c++) {
                const want = target[c as 0][i]!
                after += (want - a[c]! - (b[c]! - a[c]!) * mix) ** 2
                before += (want - canvas[c as 0][i]!) ** 2
              }
              if (after <= before) continue
              for (let c = 0; c < 3; c++) {
                canvas[c as 0][i] = a[c]! + (b[c]! - a[c]!) * mix
              }
            }
          }
        }

        if (count === capacity) {
          capacity *= 2
          const grown = new Float32Array(capacity * STROKE_FLOATS)
          grown.set(data)
          data = grown
        }
        const lightness = (a[0]! + a[1]! + b[0]! + b[1]!) / 4
        const o = count * STROKE_FLOATS
        for (let c = 0; c < 8; c++) data[o + c] = curve[c]! / n
        data[o + 8] = width / n
        data[o + 9] = full / n
        data[o + 10] = random()
        data[o + 11] = ragged
        data[o + 12] = 0 // start and duration are set once the layer is known
        data[o + 13] = 0
        const under = Math.max(0, 1 - layer / 3)
        const scraped = thin * under * smooth(Math.min(1, level))
        data[o + 14] =
          (0.62 + lightness * 0.5) *
          (1.08 - 0.5 * Math.min(1, level)) *
          (1 - scraped)
        const crisp = random() < 0.3 ? 0.4 : 1
        data[o + 15] =
          layer === 0
            ? 0.1
            : (0.2 + 0.5 * Math.min(1, level)) * (1 - depth * 0.55) * crisp
        data[o + 16] = a[0]!
        data[o + 17] = a[1]!
        data[o + 18] = a[2]!
        data[o + 19] =
          random() * (level > 0.95 && layer > 0 ? 0.05 : 0.15) +
          loose * (0.1 + 0.5 * random())
        data[o + 20] = b[0]!
        data[o + 21] = b[1]!
        data[o + 22] = b[2]!
        data[o + 23] =
          (1.1 - depth * 0.5) * liberty * (1.25 - Math.min(level, 1.2) * 0.5)
        count++
      }
    }

    // Spread this layer's strokes over its share of the time.
    const span = (shares[layer]! / total) * seconds
    for (let k = 0; k < count; k++) {
      const o = k * STROKE_FLOATS
      data[o + 12] = clock + (k / Math.max(1, count)) * span
      data[o + 13] = Math.min(0.4, 0.05 + data[o + 9]! * 0.75)
    }
    clock += span
    yield { data: data.slice(0, count * STROKE_FLOATS), count }
  }

  const touches = options.touches ?? []
  if (!touches.length) return
  const last = new Float32Array(touches.length * STROKE_FLOATS)
  for (const [k, touch] of touches.entries()) {
    const [x0, y0, x1, y1, x2, y2, width, color, dry = 0] = touch
    const length = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1)
    const pigment = rgb(color)
    const stroke = [
      [x0, y0, bend(x0, x1, x2, x0), bend(y0, y1, y2, y0)],
      [bend(x0, x1, x2, x2), bend(y0, y1, y2, y2), x2, y2],
      [width, length, chance(), 0.2],
      [clock + k * 0.016, 0.05 + length * 0.75, 1, 0.5],
      [...pigment, dry],
      [...pigment, 0.3]
    ]
    last.set(stroke.flat(), k * STROKE_FLOATS)
  }
  yield { data: last, count: touches.length }
}
