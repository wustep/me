import {
  type Placement,
  type Sketch,
  STROKE_FLOATS,
  type Strokes
} from './layout'
import {
  DRAG_FRAGMENT,
  DRAG_VERTEX,
  MASK_FRAGMENT,
  SCREEN_VERTEX,
  STROKE_FRAGMENT,
  STROKE_VERTEX,
  VARNISH_FRAGMENT
} from './shaders'
import {
  createStreakTexture,
  createWeaveTexture,
  STREAK_HEIGHT,
  STREAK_WIDTH,
  WEAVE_SIZE
} from './textures'

/** Each stroke is a small sheet: so many cells along it, so many across. */
const SEGMENTS = 12
const HAIRS = 6
const SHEET = SEGMENTS * HAIRS * 6
/** CSS pixels covered by one weave tile; the page's background matches. */
const WEAVE_TILE = 128
/** The mask of what needs repair is this much coarser than the paint. */
const MASK_STEP = 6
/** One stroke's step in the depth buffer; room for 12,000 in a picture. */
const RANK = 1 / 12_000

type Program = {
  program: WebGLProgram
  at: (name: string) => WebGLUniformLocation | null
}

type Rect = { x0: number; y0: number; x1: number; y1: number }

/** One layer of a sketch, on the graphics card. */
type Batch = {
  strokes: Strokes
  buffer: WebGLBuffer
  array: WebGLVertexArrayObject
  /** How many strokes of the picture come before it. */
  before: number
}

type Job = {
  kind: 'picture' | 'repair'
  sketch: Sketch
  batches: Batch[]
  place: Placement
  clock: number
  /** How fast its clock runs. */
  rate: number
  /** No stroke that starts after this is painted. */
  cutoff: number
  /** When the last known stroke starts, and when all of them are done. */
  known: number
  end: number
}

/** When a sketch's last stroke is done, by its own clock. */
function endOf({ layers }: Sketch) {
  let end = 0
  for (const { data, count } of layers) {
    for (let at = 0; at < count * STROKE_FLOATS; at += STROKE_FLOATS) {
      end = Math.max(end, data[at + 12]! + data[at + 13]!)
    }
  }
  return end
}

function compile(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string
): Program {
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment]
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'shader failed')
    }
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'program failed')
  }
  const cache = new Map<string, WebGLUniformLocation | null>()
  return {
    program,
    at: (name) => {
      if (!cache.has(name)) {
        cache.set(name, gl.getUniformLocation(program, name))
      }
      return cache.get(name)!
    }
  }
}

/**
 * Wet paint on a transparent surface. Strokes go into a colour texture and a
 * relief texture and stay there; `render` lights the two and puts them on the
 * page, bare cloth left clear so the page's own background shows.
 */
export class Painter {
  private gl: WebGL2RenderingContext
  private stroke: Program
  private varnish: Program
  private drag: Program
  private smudge: Program
  private sheet: WebGLBuffer
  private screenArray: WebGLVertexArrayObject
  private streaks: WebGLTexture
  private weave: WebGLTexture
  private paint: WebGLTexture | null = null
  private relief: WebGLTexture | null = null
  private under: WebGLTexture | null = null
  private underRelief: WebGLTexture | null = null
  private mask: WebGLTexture | null = null
  /** Which stroke is on top at each point. */
  private order: WebGLRenderbuffer | null = null
  private wet: WebGLFramebuffer
  private before: WebGLFramebuffer
  private maskBuffer: WebGLFramebuffer
  private width = 0
  private height = 0
  private dpr = 1
  private dim = 1
  private jobs: Job[] = []
  /** What has been smeared and not yet put right. */
  private damage: Rect | null = null
  /** Whether this frame's copy of the paint has been made. */
  private copied = false

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false
    })
    if (
      !gl ||
      !(
        gl.getExtension('EXT_color_buffer_float') ||
        gl.getExtension('EXT_color_buffer_half_float')
      )
    ) {
      throw new Error('This browser cannot hold the paint')
    }
    this.gl = gl
    this.stroke = compile(gl, STROKE_VERTEX, STROKE_FRAGMENT)
    this.varnish = compile(gl, SCREEN_VERTEX, VARNISH_FRAGMENT)
    this.drag = compile(gl, DRAG_VERTEX, DRAG_FRAGMENT)
    this.smudge = compile(gl, DRAG_VERTEX, MASK_FRAGMENT)

    const sheet: number[] = []
    for (let i = 0; i < SEGMENTS; i++) {
      for (let j = 0; j < HAIRS; j++) {
        const [x0, x1] = [i / SEGMENTS, (i + 1) / SEGMENTS]
        const [y0, y1] = [(j / HAIRS) * 2 - 1, ((j + 1) / HAIRS) * 2 - 1]
        sheet.push(x0, y0, x1, y0, x0, y1, x0, y1, x1, y0, x1, y1)
      }
    }
    this.sheet = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sheet)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sheet), gl.STATIC_DRAW)

    this.screenArray = gl.createVertexArray()!
    gl.bindVertexArray(this.screenArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    )
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindVertexArray(null)

    this.streaks = this.tile(
      gl.RGBA8,
      gl.RGBA,
      STREAK_WIDTH,
      STREAK_HEIGHT,
      createStreakTexture()
    )
    this.weave = this.tile(
      gl.R8,
      gl.RED,
      WEAVE_SIZE,
      WEAVE_SIZE,
      createWeaveTexture()
    )
    this.wet = gl.createFramebuffer()!
    this.before = gl.createFramebuffer()!
    this.maskBuffer = gl.createFramebuffer()!
  }

  private tile(
    internal: number,
    format: number,
    w: number,
    h: number,
    data: Uint8Array
  ) {
    const gl = this.gl
    const texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      internal,
      w,
      h,
      0,
      format,
      gl.UNSIGNED_BYTE,
      data
    )
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR
    )
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic')
    if (sharp) {
      gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8)
    }
    return texture
  }

  private target(
    internal: number,
    format: number,
    type: number,
    w: number,
    h: number
  ) {
    const gl = this.gl
    const texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null)
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
    ] as const) {
      gl.texParameteri(gl.TEXTURE_2D, name, value)
    }
    return texture
  }

  private attach(buffer: WebGLFramebuffer, ...textures: WebGLTexture[]) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    const slots = textures.map((texture, i) => {
      const slot = gl.COLOR_ATTACHMENT0 + i
      gl.framebufferTexture2D(gl.FRAMEBUFFER, slot, gl.TEXTURE_2D, texture, 0)
      return slot
    })
    gl.drawBuffers(slots)
  }

  /** Fresh canvas at a new size, in CSS pixels. */
  resize(width: number, height: number, dpr: number) {
    const gl = this.gl
    this.width = width
    this.height = height
    this.dpr = dpr
    const w = Math.max(1, Math.round(width * dpr))
    const h = Math.max(1, Math.round(height * dpr))
    const canvas = gl.canvas as HTMLCanvasElement
    canvas.width = w
    canvas.height = h
    for (const texture of [
      this.paint,
      this.relief,
      this.under,
      this.underRelief,
      this.mask
    ]) {
      gl.deleteTexture(texture)
    }
    const byte = gl.UNSIGNED_BYTE
    this.paint = this.target(gl.RGBA8, gl.RGBA, byte, w, h)
    this.relief = this.target(gl.RG16F, gl.RG, gl.HALF_FLOAT, w, h)
    this.under = this.target(gl.RGBA8, gl.RGBA, byte, w, h)
    this.underRelief = this.target(gl.RG16F, gl.RG, gl.HALF_FLOAT, w, h)
    this.mask = this.target(
      gl.R8,
      gl.RED,
      byte,
      Math.ceil(width / MASK_STEP),
      Math.ceil(height / MASK_STEP)
    )
    gl.deleteRenderbuffer(this.order)
    this.order = gl.createRenderbuffer()!
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.order)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h)
    this.attach(this.wet, this.paint, this.relief)
    gl.framebufferRenderbuffer(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.RENDERBUFFER,
      this.order
    )
    this.attach(this.before, this.under, this.underRelief)
    this.attach(this.maskBuffer, this.mask)
    for (const job of this.jobs) this.release(job)
    this.jobs = []
    this.damage = null
    this.clear(this.wet)
    this.forgetOrder()
    this.clear(this.maskBuffer)
  }

  /** Let the next strokes go over everything there is. */
  private forgetOrder() {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.wet)
    gl.depthMask(true)
    gl.clearDepth(0)
    gl.clear(gl.DEPTH_BUFFER_BIT)
  }

  /** Lamps down a little at night. */
  setDim(dim: number) {
    this.dim = dim
  }

  private clear(buffer: WebGLFramebuffer) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  private scissor(rect: Rect | null) {
    const gl = this.gl
    if (!rect) {
      gl.disable(gl.SCISSOR_TEST)
      return
    }
    const x = Math.floor(rect.x0 * this.dpr)
    const y = Math.floor(rect.y0 * this.dpr)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(
      x,
      y,
      Math.max(0, Math.ceil(rect.x1 * this.dpr) - x),
      Math.max(0, Math.ceil(rect.y1 * this.dpr) - y)
    )
  }

  private hire(
    kind: Job['kind'],
    sketch: Sketch,
    place: Placement,
    rate: number
  ) {
    const job: Job = {
      kind,
      sketch,
      place,
      rate,
      batches: [],
      clock: 0,
      cutoff: Infinity,
      known: 0,
      end: 0
    }
    this.jobs.push(job)
    return job
  }

  /** Take in the layers that have been planned since the last look. */
  private stock(job: Job) {
    const gl = this.gl
    for (const strokes of job.sketch.layers.slice(job.batches.length)) {
      const previous = job.batches.at(-1)
      const array = gl.createVertexArray()!
      const buffer = gl.createBuffer()!
      gl.bindVertexArray(array)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sheet)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, strokes.data, gl.STATIC_DRAW)
      for (let i = 1; i <= 6; i++) {
        gl.enableVertexAttribArray(i)
        gl.vertexAttribDivisor(i, 1)
      }
      gl.bindVertexArray(null)
      job.batches.push({
        strokes,
        buffer,
        array,
        before: previous ? previous.before + previous.strokes.count : 0
      })
      if (strokes.count) {
        const last = (strokes.count - 1) * STROKE_FLOATS
        job.known = Math.max(job.known, strokes.data[last + 12]!)
        job.end = Math.max(
          job.end,
          endOf({ layers: [strokes], complete: true })
        )
      }
    }
  }

  private release(job: Job) {
    for (const { buffer, array } of job.batches) {
      this.gl.deleteBuffer(buffer)
      this.gl.deleteVertexArray(array)
    }
    job.batches = []
  }

  /**
   * Start a picture over whatever is there. Strokes already moving are
   * finished; the old picture starts no new ones.
   */
  begin(sketch: Sketch, place: Placement, rate = 1) {
    this.dropRepairs()
    for (const job of this.jobs) job.cutoff = Math.min(job.cutoff, job.clock)
    if (this.damage) {
      this.damage = null
      this.clear(this.maskBuffer)
    }
    this.forgetOrder()
    this.hire('picture', sketch, place, rate)
  }

  /** Paint what falls due in the next `seconds`. True while there is more. */
  advance(seconds: number) {
    this.copied = false
    for (const job of this.jobs) {
      this.stock(job)
      // A repair rushes the broad strokes and takes its time over the rest.
      const haste =
        job.kind === 'picture' ? 1 : job.clock < job.end * 0.42 ? 3 : 0.68
      let to = job.clock + seconds * job.rate * haste
      // Wait for the next layer rather than run past it.
      if (!job.sketch.complete)
        to = Math.max(job.clock, Math.min(to, job.known))
      if (to > job.clock) {
        const passes = job.kind === 'repair' ? 'color' : 'both'
        for (const batch of job.batches) {
          this.layDown(job, batch, job.clock, to, passes)
        }
      }
      job.clock = to
    }
    this.jobs = this.jobs.filter((job) => {
      const last = Math.min(job.end, job.cutoff + 0.45)
      if (job.clock < last || !(job.sketch.complete || job.cutoff < Infinity)) {
        return true
      }
      if (job.kind === 'repair') this.settle(job)
      this.release(job)
      return false
    })
    return this.jobs.length > 0
  }

  get painting() {
    return this.jobs.some((job) => job.kind === 'picture')
  }

  /** Everything still to come, at once, in a few passes so wet stays wet. */
  finish() {
    let guard = 0
    while (this.advance(0.16) && guard < 60) guard++
  }

  /** The part of each stroke in a batch that falls between two moments. */
  private layDown(
    job: Job,
    batch: Batch,
    from: number,
    to: number,
    passes: 'both' | 'color' | 'order' = 'both'
  ) {
    const gl = this.gl
    const { data, count } = batch.strokes
    let first = 0
    while (first < count) {
      const at = first * STROKE_FLOATS
      if (data[at + 12]! + data[at + 13]! > from) break
      first++
    }
    const limit = Math.min(to, job.cutoff)
    let last = first
    while (last < count && data[last * STROKE_FLOATS + 12]! <= limit) last++
    if (last <= first) return

    const repair = job.kind === 'repair'
    if (!this.copied) this.remember(null)
    this.copied = true
    const { program, at } = this.stroke
    gl.useProgram(program)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.wet)
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    if (repair) this.scissor(this.damage)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.GEQUAL)
    // What is left of an interrupted picture goes underneath the new one.
    const rank = job.cutoff === Infinity ? RANK : 0
    gl.uniform2f(at('uOrder'), (batch.before + first + 1) * rank, rank)
    this.surface(at)
    gl.uniform3f(at('uPlace'), job.place.size, job.place.x, job.place.y)
    gl.uniform2f(at('uSpan'), from, to)
    gl.uniform1f(at('uMasked'), repair ? 1 : 0)
    this.bind(at, {
      uStreaks: this.streaks,
      uWeave: this.weave,
      uUnder: this.under!,
      uMask: this.mask!
    })
    gl.bindVertexArray(batch.array)
    gl.bindBuffer(gl.ARRAY_BUFFER, batch.buffer)
    const stride = STROKE_FLOATS * 4
    for (let i = 0; i < 6; i++) {
      gl.vertexAttribPointer(
        i + 1,
        4,
        gl.FLOAT,
        false,
        stride,
        first * stride + i * 16
      )
    }
    const draw = () =>
      gl.drawArraysInstanced(gl.TRIANGLES, 0, SHEET, last - first)
    // Colour first, then a note of which stroke is on top. Soft edges are
    // left out of the note, or a halo of old paint would stay around them.
    if (passes !== 'order') {
      gl.depthMask(false)
      gl.uniform1f(at('uSolid'), 0)
      draw()
      gl.depthMask(true)
    }
    if (passes !== 'color') {
      gl.colorMask(false, false, false, false)
      gl.uniform1f(at('uSolid'), 1)
      draw()
      gl.colorMask(true, true, true, true)
    }
    gl.bindVertexArray(null)
    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)
    this.scissor(null)
  }

  private surface(at: Program['at']) {
    const gl = this.gl
    gl.uniform2f(at('uSurface'), this.width, this.height)
    gl.uniform1f(at('uDpr'), this.dpr)
    gl.uniform1f(at('uWeaveScale'), 1 / WEAVE_TILE)
  }

  private bind(at: Program['at'], textures: Record<string, WebGLTexture>) {
    const gl = this.gl
    for (const [unit, [name, texture]] of Object.entries(textures).entries()) {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1i(at(name), unit)
    }
  }

  /** Copy the paint as it is now, so strokes can read what they cross. */
  private remember(rect: Rect | null) {
    const gl = this.gl
    const w = gl.drawingBufferWidth
    const h = gl.drawingBufferHeight
    const x0 = rect ? Math.max(0, Math.floor(rect.x0 * this.dpr)) : 0
    const y0 = rect ? Math.max(0, Math.floor(rect.y0 * this.dpr)) : 0
    const x1 = rect ? Math.min(w, Math.ceil(rect.x1 * this.dpr)) : w
    const y1 = rect ? Math.min(h, Math.ceil(rect.y1 * this.dpr)) : h
    if (x1 <= x0 || y1 <= y0) return
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.wet)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.before)
    const slots = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]
    for (const [i, slot] of slots.entries()) {
      // Strokes only look at colour; a drag moves the relief too.
      if (i === 1 && !rect) break
      gl.readBuffer(slot)
      gl.drawBuffers(i === 0 ? [slot, gl.NONE] : [gl.NONE, slot])
      const box = [x0, y0, x1, y1] as const
      gl.blitFramebuffer(...box, ...box, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    }
    gl.drawBuffers(slots)
    gl.readBuffer(gl.COLOR_ATTACHMENT0)
  }

  /**
   * Drag a dry brush through the wet paint from one point to the next.
   * `strength` is how much paint it carries along.
   */
  smear(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    radius: number,
    strength: number
  ) {
    const gl = this.gl
    const length = Math.hypot(x1 - x0, y1 - y0)
    if (length < 0.5) return
    const steps = Math.min(24, Math.ceil(length / (radius * 0.3)))
    const dx = (x1 - x0) / steps
    const dy = (y1 - y0) / steps
    for (let i = 1; i <= steps; i++) {
      const x = x0 + dx * i
      const y = y0 + dy * i
      const reach = radius * 1.5 + Math.hypot(dx, dy)
      this.remember({
        x0: x - reach,
        y0: y - reach,
        x1: x + reach,
        y1: y + reach
      })
      const { program, at } = this.drag
      gl.useProgram(program)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.wet)
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      this.surface(at)
      gl.uniform4f(at('uBrush'), x, y, radius, strength)
      gl.uniform2f(at('uTravel'), dx, dy)
      this.bind(at, {
        uUnder: this.under!,
        uUnderRelief: this.underRelief!,
        uStreaks: this.streaks
      })
      gl.bindVertexArray(this.screenArray)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

      gl.useProgram(this.smudge.program)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskBuffer)
      gl.viewport(
        0,
        0,
        Math.ceil(this.width / MASK_STEP),
        Math.ceil(this.height / MASK_STEP)
      )
      gl.enable(gl.BLEND)
      gl.blendEquation(gl.MAX)
      this.surface(this.smudge.at)
      gl.uniform4f(this.smudge.at('uBrush'), x, y, radius * 1.45, 1)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.blendEquation(gl.FUNC_ADD)
      gl.disable(gl.BLEND)
      gl.bindVertexArray(null)
    }
    const reach = radius * 1.5 + 2
    const d = this.damage
    this.damage = {
      x0: Math.max(0, Math.min(d?.x0 ?? Infinity, x0 - reach, x1 - reach)),
      y0: Math.max(0, Math.min(d?.y0 ?? Infinity, y0 - reach, y1 - reach)),
      x1: Math.min(this.width, Math.max(d?.x1 ?? 0, x0 + reach, x1 + reach)),
      y1: Math.min(this.height, Math.max(d?.y1 ?? 0, y0 + reach, y1 + reach))
    }
    // A repair under way is out of date; the next one starts over.
    this.dropRepairs()
  }

  private dropRepairs() {
    this.jobs = this.jobs.filter((job) => {
      if (job.kind !== 'repair') return true
      this.release(job)
      return false
    })
  }

  /**
   * Paint the smeared part again with the strokes it was made of. Which of
   * them ends on top at each point is noted first, so only what will still be
   * seen at the end is painted, straight over the smear, and none of the
   * underpainting shows on the way.
   */
  repair(sketch: Sketch, place: Placement, seconds: number) {
    if (!this.damage || !sketch.complete) return
    this.scissor(this.damage)
    this.forgetOrder()
    this.scissor(null)
    const job = this.hire('repair', sketch, place, endOf(sketch) / seconds)
    this.stock(job)
    for (const batch of job.batches) {
      this.layDown(job, batch, 0, job.end, 'order')
    }
  }

  /**
   * What a repair leaves, faint traces at the soft edges of strokes, goes under
   * the same passage painted in one go from the bottom up, as it first was.
   */
  private settle(job: Job) {
    const { damage } = this
    if (damage) {
      this.scissor(damage)
      this.forgetOrder()
      this.scissor(null)
      this.remember(null)
      const step = 0.12
      for (let from = 0; from < job.end; from += step) {
        this.remember(damage)
        this.copied = true
        for (const batch of job.batches) {
          this.layDown(job, batch, from, from + step)
        }
      }
      this.copied = false
    }
    this.damage = null
    this.clear(this.maskBuffer)
  }

  render() {
    const gl = this.gl
    const { program, at } = this.varnish
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.disable(gl.BLEND)
    gl.useProgram(program)
    this.surface(at)
    gl.uniform1f(at('uDim'), this.dim)
    this.bind(at, {
      uPaint: this.paint!,
      uRelief: this.relief!,
      uWeave: this.weave
    })
    gl.bindVertexArray(this.screenArray)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.bindVertexArray(null)
  }

  dispose() {
    const gl = this.gl
    for (const job of this.jobs) this.release(job)
    this.jobs = []
    for (const texture of [
      this.paint,
      this.relief,
      this.under,
      this.underRelief,
      this.mask,
      this.streaks,
      this.weave
    ]) {
      gl.deleteTexture(texture)
    }
    for (const buffer of [this.wet, this.before, this.maskBuffer]) {
      gl.deleteFramebuffer(buffer)
    }
    for (const { program } of [
      this.stroke,
      this.varnish,
      this.drag,
      this.smudge
    ]) {
      gl.deleteProgram(program)
    }
    gl.deleteRenderbuffer(this.order)
    gl.deleteBuffer(this.sheet)
    gl.deleteVertexArray(this.screenArray)
  }
}
