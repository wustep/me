/**
 * What the worlds are drawn with. Every drawing goes through this small set
 * of flat marks, so the same code paints the canvas on every frame and writes
 * the SVG that the server sends as the first picture.
 */

/** The path-building calls that a canvas and an SVG path have in common. */
export type Sink = Pick<
  CanvasPath,
  | 'moveTo'
  | 'lineTo'
  | 'bezierCurveTo'
  | 'quadraticCurveTo'
  | 'arc'
  | 'ellipse'
  | 'closePath'
>

/**
 * Path data for a shape that never changes (it's parsed once and kept), or a
 * function that builds one that does.
 */
export type Shape = string | ((p: Sink) => void)

export type Place = {
  x?: number
  y?: number
  /** Uniform scale; `sx` and `sy` override it. */
  s?: number
  sx?: number
  sy?: number
  /** Radians. */
  rot?: number
}

export type Cap = 'butt' | 'round' | 'square'

/** How much of a line is drawn, how much is skipped, and where it starts. */
export type Dash = { on: number; off: number; shift?: number }

export interface Pen {
  fill(shape: Shape, color: string): void
  line(shape: Shape, color: string, width: number, cap?: Cap, dash?: Dash): void
  circle(x: number, y: number, r: number, color: string): void
  oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string,
    rot?: number
  ): void
  /** A rectangle from its top-left corner, with `r` rounding its corners. */
  box(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    r?: number
  ): void
  /** Draw in a moved, turned or scaled space. */
  put(place: Place, draw: () => void): void
  clip(shape: Shape, draw: () => void): void
}

const TAU = Math.PI * 2

export class CanvasPen implements Pen {
  private paths = new Map<string, Path2D>()

  constructor(readonly ctx: CanvasRenderingContext2D) {}

  /** Trace a built shape, or fetch a fixed one. Returns undefined if traced. */
  private trace(shape: Shape): Path2D | undefined {
    if (typeof shape === 'function') {
      this.ctx.beginPath()
      shape(this.ctx)
      return undefined
    }
    let path = this.paths.get(shape)
    if (!path) {
      path = new Path2D(shape)
      this.paths.set(shape, path)
    }
    return path
  }

  fill(shape: Shape, color: string) {
    const { ctx } = this
    ctx.fillStyle = color
    const path = this.trace(shape)
    if (path) ctx.fill(path)
    else ctx.fill()
  }

  line(
    shape: Shape,
    color: string,
    width: number,
    cap: Cap = 'round',
    dash?: Dash
  ) {
    const { ctx } = this
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineCap = cap
    ctx.lineJoin = cap === 'round' ? 'round' : 'miter'
    if (dash) {
      ctx.setLineDash([dash.on, dash.off])
      ctx.lineDashOffset = dash.shift ?? 0
    }
    const path = this.trace(shape)
    if (path) ctx.stroke(path)
    else ctx.stroke()
    if (dash) ctx.setLineDash([])
  }

  circle(x: number, y: number, r: number, color: string) {
    const { ctx } = this
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, Math.max(0, r), 0, TAU)
    ctx.fill()
  }

  oval(x: number, y: number, rx: number, ry: number, color: string, rot = 0) {
    const { ctx } = this
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU)
    ctx.fill()
  }

  box(x: number, y: number, w: number, h: number, color: string, r = 0) {
    const { ctx } = this
    ctx.fillStyle = color
    if (r <= 0) {
      ctx.fillRect(x, y, w, h)
      return
    }
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }

  put(place: Place, draw: () => void) {
    const { ctx } = this
    const { x = 0, y = 0, s = 1, sx = s, sy = s, rot = 0 } = place
    ctx.save()
    ctx.translate(x, y)
    if (rot) ctx.rotate(rot)
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy)
    draw()
    ctx.restore()
  }

  clip(shape: Shape, draw: () => void) {
    const { ctx } = this
    ctx.save()
    const path = this.trace(shape)
    if (path) ctx.clip(path)
    else ctx.clip()
    draw()
    ctx.restore()
  }
}

/** Two decimals: under a hundredth of a pixel at any size this is shown. */
const n = (v: number) => String(Math.round(v * 100) / 100)

/** Builds SVG path data from the same calls a canvas path takes. */
class PathData implements Sink {
  d = ''
  private started = false

  moveTo(x: number, y: number) {
    this.d += `M${n(x)} ${n(y)}`
    this.started = true
  }
  lineTo(x: number, y: number) {
    this.d += `${this.started ? 'L' : 'M'}${n(x)} ${n(y)}`
    this.started = true
  }
  quadraticCurveTo(ax: number, ay: number, x: number, y: number) {
    this.d += `Q${n(ax)} ${n(ay)} ${n(x)} ${n(y)}`
  }
  bezierCurveTo(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    x: number,
    y: number
  ) {
    this.d += `C${n(ax)} ${n(ay)} ${n(bx)} ${n(by)} ${n(x)} ${n(y)}`
  }
  arc(x: number, y: number, r: number, a: number, b: number, ccw?: boolean) {
    this.ellipse(x, y, r, r, 0, a, b, ccw)
  }
  ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    rot: number,
    a: number,
    b: number,
    ccw = false
  ) {
    const at = (t: number) => {
      const px = rx * Math.cos(t)
      const py = ry * Math.sin(t)
      const c = Math.cos(rot)
      const s = Math.sin(rot)
      return `${n(x + px * c - py * s)} ${n(y + px * s + py * c)}`
    }
    let sweep = ccw ? a - b : b - a
    if (sweep < TAU) sweep = ((sweep % TAU) + TAU) % TAU
    sweep = Math.min(sweep, TAU)
    const dir = ccw ? -1 : 1
    // Halves, because one SVG arc can't go all the way round.
    const steps = Math.max(1, Math.ceil(sweep / Math.PI))
    this.d += `${this.started ? 'L' : 'M'}${at(a)}`
    this.started = true
    for (let i = 1; i <= steps; i++) {
      const t = a + (dir * sweep * i) / steps
      this.d += `A${n(rx)} ${n(ry)} ${n((rot * 180) / Math.PI)} 0 ${ccw ? 0 : 1} ${at(t)}`
    }
  }
  closePath() {
    this.d += 'Z'
  }
}

/**
 * The same marks as SVG markup. Colours pass through untouched, so handing it
 * a palette of CSS variables gives a picture that follows the page's theme
 * before any script has run.
 */
export class SvgPen implements Pen {
  markup = ''
  private clips = 0

  constructor(private readonly id: string) {}

  private d(shape: Shape): string {
    if (typeof shape === 'string') return shape
    const path = new PathData()
    shape(path)
    return path.d
  }

  fill(shape: Shape, color: string) {
    this.markup += `<path d="${this.d(shape)}" fill="${color}"/>`
  }

  line(
    shape: Shape,
    color: string,
    width: number,
    cap: Cap = 'round',
    dash?: Dash
  ) {
    const join = cap === 'round' ? ' stroke-linejoin="round"' : ''
    const dashes = dash
      ? ` stroke-dasharray="${n(dash.on)} ${n(dash.off)}" stroke-dashoffset="${n(dash.shift ?? 0)}"`
      : ''
    this.markup += `<path d="${this.d(shape)}" fill="none" stroke="${color}" stroke-width="${n(width)}" stroke-linecap="${cap}"${join}${dashes}/>`
  }

  circle(x: number, y: number, r: number, color: string) {
    if (r <= 0) return
    this.markup += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${color}"/>`
  }

  oval(x: number, y: number, rx: number, ry: number, color: string, rot = 0) {
    if (rx <= 0 || ry <= 0) return
    const turn = rot
      ? ` transform="rotate(${n((rot * 180) / Math.PI)} ${n(x)} ${n(y)})"`
      : ''
    this.markup += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${color}"${turn}/>`
  }

  box(x: number, y: number, w: number, h: number, color: string, r = 0) {
    const round = r > 0 ? ` rx="${n(Math.min(r, w / 2, h / 2))}"` : ''
    this.markup += `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${color}"${round}/>`
  }

  put(place: Place, draw: () => void) {
    const { x = 0, y = 0, s = 1, sx = s, sy = s, rot = 0 } = place
    let transform = `translate(${n(x)} ${n(y)})`
    if (rot) transform += ` rotate(${n((rot * 180) / Math.PI)})`
    // Four decimals: a scale is multiplied by hundreds of units.
    if (sx !== 1 || sy !== 1) {
      transform += ` scale(${Math.round(sx * 1e4) / 1e4} ${Math.round(sy * 1e4) / 1e4})`
    }
    this.markup += `<g transform="${transform}">`
    draw()
    this.markup += '</g>'
  }

  clip(shape: Shape, draw: () => void) {
    const id = `${this.id}${this.clips++}`
    this.markup += `<clipPath id="${id}"><path d="${this.d(shape)}"/></clipPath><g clip-path="url(#${id})">`
    draw()
    this.markup += '</g>'
  }
}
