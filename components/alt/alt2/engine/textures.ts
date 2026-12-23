/**
 * The two procedural textures the paint needs: the marks bristles leave, and
 * the cloth. Both tile, and both come out the same on every visit.
 */

/** mulberry32: small, fast, and the same sequence for the same seed. */
export function createRandom(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d_2b_79_f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

export const smooth = (t: number) => t * t * (3 - 2 * t)

/** Tiling value noise with its own cell size along and across. */
function latticeNoise(
  width: number,
  height: number,
  cellU: number,
  cellV: number,
  seed: number
) {
  const random = createRandom(seed)
  const cols = Math.max(1, Math.round(width / cellU))
  const rows = Math.max(1, Math.round(height / cellV))
  const lattice = new Float32Array(cols * rows)
  for (let i = 0; i < lattice.length; i++) lattice[i] = random()
  return (u: number, v: number) => {
    const x = (((u / width) % 1) + 1) * cols
    const y = (((v / height) % 1) + 1) * rows
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = smooth(x - x0)
    const fy = smooth(y - y0)
    const at = (cx: number, cy: number) =>
      lattice[(cy % rows) * cols + (cx % cols)]!
    const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx
    const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx
    return top * (1 - fy) + bottom * fy
  }
}

/**
 * Replace each value with its rank, so a threshold of t hides t of them. Counted
 * in bins rather than sorted, which is much quicker and as good to 8 bits.
 */
function equalize(values: Float32Array) {
  let low = Infinity
  let high = -Infinity
  for (const value of values) {
    if (value < low) low = value
    if (value > high) high = value
  }
  const bins = 4096
  const scale = (bins - 1) / (high - low)
  const counts = new Uint32Array(bins)
  for (const value of values) counts[Math.floor((value - low) * scale)]!++
  let below = 0
  const ranks = Float32Array.from(counts, (count) => {
    below += count
    return (below - count / 2) / values.length
  })
  return values.map((value) => ranks[Math.floor((value - low) * scale)]!)
}

export const STREAK_WIDTH = 512
export const STREAK_HEIGHT = 256

/**
 * Bristle marks, long in u and fine in v.
 * R: how readily a bristle runs dry. G: groove relief. B: how far the two
 * loaded colours have mixed. A: broad clumps.
 */
export function createStreakTexture(seed = 7) {
  const w = STREAK_WIDTH
  const h = STREAK_HEIGHT
  const layer = (cellU: number, cellV: number, k: number) =>
    latticeNoise(w, h, cellU, cellV, seed * 101 + k)
  const wander = layer(64, 32, 1)
  const hair = layer(26, 1.5, 2)
  const bristle = layer(64, 3, 3)
  const tuft = layer(110, 8, 4)
  const clump = layer(128, 21, 5)
  const swell = layer(40, 48, 6)
  const mixA = layer(96, 5, 7)
  const mixB = layer(150, 18, 8)
  const mixC = layer(170, 44, 9)
  const n = w * h
  const dry = new Float32Array(n)
  const groove = new Float32Array(n)
  const mix = new Float32Array(n)
  const broad = new Float32Array(n)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      // Bristles splay and close a little as the brush travels.
      const v = y + (wander(x, y) - 0.5) * 7
      const a = hair(x, v)
      const b = bristle(x, v)
      const c = tuft(x, v)
      const d = clump(x, v)
      const e = swell(x, v)
      dry[i] = a * 0.5 + b * 0.95 + c * 0.9 + d * 0.75 + e * 0.35
      // Grooves are narrow and ridges round, so bend the profile.
      const ridge = 1 - Math.abs(2 * b - 1)
      groove[i] = a * 0.55 + ridge * 0.75 + c * 0.55
      mix[i] = mixA(x, v) * 0.55 + mixB(x, v) * 0.8 + mixC(x, v) * 0.6
      broad[i] = d * 0.7 + e * 0.6 + c * 0.35
    }
  }
  const channels = [
    equalize(dry),
    equalize(groove),
    equalize(mix),
    equalize(broad)
  ]
  const data = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 4; c++) data[i * 4 + c] = channels[c]![i]! * 255
  }
  return data
}

export const WEAVE_SIZE = 256
/** Threads along one side of the tile. Even, so over and under still meet. */
const THREADS = 38

/** The rounded top of a thread, seen end on. */
const round = (d: number, girth: number) =>
  Math.max(0, 1 - (d / girth) * (d / girth))

/** Height of a primed plain weave, 0 to 1, one tile. */
export function createWeaveTexture(seed = 3) {
  const n = WEAVE_SIZE
  const random = createRandom(seed)
  const pitch = n / THREADS
  const spread = (amount: number) =>
    Array.from({ length: THREADS }, () => (random() - 0.5) * 2 * amount)
  const warpShift = spread(0.16 * pitch)
  const weftShift = spread(0.16 * pitch)
  const warpGirth = spread(0.16)
  const weftGirth = spread(0.16)
  const warpLift = spread(0.12)
  const weftLift = spread(0.12)
  // Thread swells along its own length; primer pools over everything.
  const warpSlub = latticeNoise(n, n, 7, 52, seed + 11)
  const weftSlub = latticeNoise(n, n, 52, 7, seed + 12)
  const primer = latticeNoise(n, n, 15, 15, seed + 13)
  const tooth = latticeNoise(n, n, 2, 2, seed + 14)
  const bendX = latticeNoise(n, n, 60, 30, seed + 15)
  const bendY = latticeNoise(n, n, 30, 60, seed + 16)
  const values = new Float32Array(n * n)
  const wrap = (k: number) => ((k % THREADS) + THREADS) % THREADS
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + (bendX(x, y) - 0.5) * 2.6
      const py = y + (bendY(x, y) - 0.5) * 2.6
      let warp = 0
      let weft = 0
      for (let k = -1; k <= 1; k++) {
        const col = Math.floor(px / pitch) + k
        const row = Math.floor(py / pitch) + k
        const c = wrap(col)
        const r = wrap(row)
        const dx = (px - (col + 0.5) * pitch - warpShift[c]!) / pitch
        const dy = (py - (row + 0.5) * pitch - weftShift[r]!) / pitch
        const wide = 0.5 + warpGirth[c]! + (warpSlub(x, y) - 0.5) * 0.24
        const tall = 0.5 + weftGirth[r]! + (weftSlub(x, y) - 0.5) * 0.24
        const over = Math.cos(Math.PI * (py / pitch + c))
        const under = -Math.cos(Math.PI * (px / pitch + r))
        warp = Math.max(
          warp,
          round(dx, wide) * (0.84 + 0.16 * over + warpLift[c]!)
        )
        weft = Math.max(
          weft,
          round(dy, tall) * (0.84 + 0.16 * under + weftLift[r]!)
        )
      }
      // Primer fills the gaps, so the cloth is softer than bare thread.
      const thread = Math.max(warp, weft) * 0.72 + Math.min(warp, weft) * 0.34
      values[y * n + x] =
        thread * 0.78 + primer(x, y) * 0.24 + tooth(x, y) * 0.07
    }
  }
  let low = Infinity
  let high = -Infinity
  for (const value of values) {
    low = Math.min(low, value)
    high = Math.max(high, value)
  }
  const data = new Uint8Array(n * n)
  for (let i = 0; i < data.length; i++) {
    data[i] = ((values[i]! - low) / (high - low)) * 255
  }
  return data
}
