import type { Placement } from './engine/layout'
import type { Bare, Brush } from './engine/plan'
import { Painter } from './engine/painter'
import { type Draft, Planner } from './engine/planner'
import { type Picture, pictures, portraitId } from './pictures'

/** A rectangle in CSS pixels, from the canvas's top left corner. */
export type Box = {
  x: number
  y: number
  width: number
  height: number
  /** Corner radius. */
  round?: number
}

export type Layout = {
  width: number
  height: number
  place: Placement
  /** Cloth to leave for the words. */
  bare: Box[]
  /** Fewer, larger strokes. */
  small: boolean
  /** Words take the picture's lower right corner. */
  corner: boolean
}

/** Widest first. A small picture skips the finest. */
const BRUSHES: readonly Brush[] = [
  { width: 0.085, from: 0.2, tolerance: 0.1 },
  { width: 0.054, from: 0.3, tolerance: 0.075 },
  { width: 0.034, from: 0.5, tolerance: 0.06 },
  { width: 0.021, from: 0.72, tolerance: 0.05 },
  { width: 0.013, from: 0.88, tolerance: 0.045 },
  { width: 0.0078, from: 1.05, tolerance: 0.04 },
  { width: 0.005, from: 1.2, tolerance: 0.035 }
]
const SMALL_BRUSHES: readonly Brush[] = [
  { width: 0.115, from: 0.2, tolerance: 0.1 },
  { width: 0.068, from: 0.32, tolerance: 0.08 },
  { width: 0.041, from: 0.55, tolerance: 0.065 },
  { width: 0.025, from: 0.78, tolerance: 0.055 },
  { width: 0.0155, from: 0.95, tolerance: 0.05 },
  { width: 0.0095, from: 1.1, tolerance: 0.042 },
  // Only for eyes and mouths.
  { width: 0.0066, from: 1.3, tolerance: 0.036 }
]
/** Seconds a picture takes. */
const PACE = 2.2
const SMALL_PACE = 1.9
/** The first goes a little faster, because the page is waiting for it. */
const ARRIVAL = 1.25

/** Most pixels a small picture is planned from, across; a face needs more. */
const SMALL_DETAIL = 320
const SMALL_FACE = 440
/** Keep the canvas under this many pixels, whatever the screen. */
const MOST_PIXELS = 6_400_000
/** Lamps down a little at night. */
const NIGHT = 0.95

const byId = new Map(pictures.map((picture) => [picture.id, picture]))

type Point = { x: number; y: number }

/**
 * Runs the painting: gets pictures planned, paints them over each other, lets
 * a hand smear the wet paint and then puts it right. Draws only while
 * something is moving.
 */
export class Studio {
  private painter: Painter
  private planner: Planner
  private layout: Layout | null = null
  /** Plans by picture; null for one that could not be fetched. */
  private drafts = new Map<string, Promise<Draft | null>>()
  private wanted = portraitId
  /** The picture on the cloth, once its painting has begun. */
  private shown: { picture: Picture; draft: Draft } | null = null
  private frame = 0
  private last = 0
  private hand: Point | null = null
  private drags: [Point, Point][] = []
  private healing: ReturnType<typeof setTimeout> | undefined
  private preparing: ReturnType<typeof setTimeout> | undefined
  private night = false
  private gone = false

  constructor(
    private canvas: HTMLCanvasElement,
    /** Finished pictures at once, and no smearing. */
    private still: boolean,
    /** Called when a picture is begun. */
    private begun: () => void
  ) {
    // Throws where there is no WebGL2, before anything needs undoing.
    this.painter = new Painter(canvas)
    this.planner = new Planner()
    canvas.addEventListener('webglcontextlost', this.lose)
    canvas.addEventListener('webglcontextrestored', this.recover)
  }

  private lose = (event: Event) => {
    event.preventDefault()
    this.sleep()
  }

  private recover = () => {
    this.painter = new Painter(this.canvas)
    const { layout } = this
    this.layout = null
    if (layout) this.arrange(layout)
  }

  /** Fit the painting to the page. What was on it is painted again at once. */
  arrange(layout: Layout) {
    const previous = this.layout
    const { width, height } = layout
    const resized = previous?.width !== width || previous?.height !== height
    const moved = previous && signature(previous) !== signature(layout)
    if (!resized && !moved) return
    this.layout = layout
    if (moved) this.drafts.clear()
    // Only a new size needs a new canvas; otherwise paint over the old.
    if (resized) {
      const dpr = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt(MOST_PIXELS / (width * height))
      )
      this.painter.resize(width, height, dpr)
      this.painter.setDim(this.night ? NIGHT : 1)
    }
    // The first time, let it be watched; after that nobody asked for a show.
    void this.show(this.wanted, previous !== null || this.still)
  }

  setNight(night: boolean) {
    this.night = night
    this.painter.setDim(night ? NIGHT : 1)
    if (this.layout) this.painter.render()
  }

  /** Paint a picture over whatever is there. */
  async show(id: string, atOnce = this.still) {
    this.wanted = id
    const picture = byId.get(id)
    const layout = this.layout
    if (!picture || !layout) return
    const draft = await this.draft(id, true)
    await (atOnce ? draft?.ready : draft?.started)
    // Someone may have pointed elsewhere, or resized the window, meanwhile.
    if (this.gone || this.wanted !== id || this.layout !== layout) return
    if (!draft) return
    const rate = this.shown ? 1 : ARRIVAL
    this.shown = { picture, draft }
    clearTimeout(this.healing)
    this.painter.begin(draft, layout.place, rate)
    if (atOnce) {
      this.painter.finish()
      this.painter.render()
    } else {
      this.wake()
    }
    this.begun()
  }

  /** Plan pictures nobody has asked for yet, one after the other. */
  prepare(ids: readonly string[]) {
    clearTimeout(this.preparing)
    const next = ids.find((id) => !this.drafts.has(id))
    if (!next || this.gone) return
    this.preparing = setTimeout(async () => {
      const draft = await this.draft(next, false)
      // Nothing more to fetch if that failed; perhaps there is no network.
      if (!draft) return
      await draft.ready
      this.prepare(ids)
    }, 60)
  }

  private draft(id: string, urgent: boolean): Promise<Draft | null> {
    const known = this.drafts.get(id)
    if (known) {
      if (urgent) void known.then((draft) => draft && this.planner.hurry(draft))
      return known
    }
    const { place, bare, small, corner } = this.layout!
    const { shift, ...picture } = byId.get(id)!
    const [dx, dy] = (corner && shift) || [0, 0]
    const most = !small
      ? Infinity
      : id === portraitId
        ? SMALL_FACE
        : SMALL_DETAIL
    const made = fetchPicture(id, most, dx, dy).then(
      ({ data, width }) =>
        this.planner.plan(
          {
            ...picture,
            finish: picture.finish.map(([x, y, ...rest]) => [
              x - dx,
              y - dy,
              ...rest
            ]),
            guides: picture.guides?.map(([x, y, ...rest]) => [
              x - dx,
              y - dy,
              ...rest
            ]),
            pixels: data,
            size: width,
            shown: place.size,
            brushes: small ? SMALL_BRUSHES : BRUSHES,
            bare: bare.map(
              (box): Bare => [
                (box.x - place.x) / place.size,
                (box.y - place.y) / place.size,
                box.width / place.size,
                box.height / place.size,
                (box.round ?? 0) / place.size
              ]
            ),
            seconds: small ? SMALL_PACE : PACE
          },
          urgent
        ),
      () => {
        // It may be tried again.
        this.drafts.delete(id)
        return null
      }
    )
    this.drafts.set(id, made)
    return made
  }

  /** The hand is over the canvas here, or has left it. */
  touch(point: Point | null) {
    if (this.still || !this.layout) return
    if (point && this.hand && this.onPicture(point)) {
      this.drags.push([this.hand, point])
      this.wake()
    }
    this.hand = point
  }

  private onPicture({ x, y }: Point) {
    const { place, bare } = this.layout!
    const reach = place.size * 0.06
    if (x < place.x - reach || y < place.y - reach) return false
    if (x > place.x + place.size + reach) return false
    if (y > place.y + place.size + reach) return false
    return !bare.some(
      (box) =>
        x > box.x &&
        x < box.x + box.width &&
        y > box.y &&
        y < box.y + box.height
    )
  }

  private smear() {
    if (!this.drags.length || !this.layout) return
    const portrait = this.shown?.picture.id === portraitId
    const { place } = this.layout
    const radius = place.size * (portrait ? 0.03 : 0.04)
    for (const [from, to] of this.drags) {
      // A jump is a new touch, not a very fast stroke.
      if (Math.hypot(to.x - from.x, to.y - from.y) > radius * 12) continue
      // His face hardly gives way, and comes back sooner.
      const strength = !portrait ? 0.86 : onFace(to, place) ? 0.24 : 0.6
      this.painter.smear(from.x, from.y, to.x, to.y, radius, strength)
    }
    this.drags = []
    clearTimeout(this.healing)
    this.healing = setTimeout(this.heal, portrait ? 220 : 700)
  }

  private heal = () => {
    if (this.gone || !this.shown || !this.layout) return
    // Not while the picture itself is still being painted.
    if (this.painter.painting || !this.shown.draft.complete) {
      this.healing = setTimeout(this.heal, 200)
      return
    }
    const portrait = this.shown.picture.id === portraitId
    this.painter.repair(
      this.shown.draft,
      this.layout.place,
      portrait ? 0.55 : 0.95
    )
    this.wake()
  }

  private wake() {
    if (this.frame || this.gone) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private sleep() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  private tick = (now: number) => {
    // A slow frame paints a little less than its due, so nothing jumps.
    const seconds = Math.min(0.05, Math.max(0.004, (now - this.last) / 1000))
    this.last = now
    this.smear()
    const more = this.painter.advance(seconds)
    this.painter.render()
    this.frame = more ? requestAnimationFrame(this.tick) : 0
  }

  dispose() {
    this.gone = true
    this.sleep()
    clearTimeout(this.healing)
    clearTimeout(this.preparing)
    this.canvas.removeEventListener('webglcontextlost', this.lose)
    this.canvas.removeEventListener('webglcontextrestored', this.recover)
    this.planner.dispose()
    this.painter.dispose()
  }
}

/** A picture's pixels, slid left and up by fractions of its size. */
async function fetchPicture(id: string, most: number, dx: number, dy: number) {
  const image = new Image()
  image.src = `/alt/alt2/${id}.webp`
  await image.decode()
  const size = Math.min(image.naturalWidth, most)
  const sheet = document.createElement('canvas')
  sheet.width = size
  sheet.height = size
  const ink = sheet.getContext('2d', { willReadFrequently: true })!
  ink.imageSmoothingQuality = 'high'
  const x = Math.round(size * dx)
  const y = Math.round(size * dy)
  ink.drawImage(image, -x, -y, size, size)
  // What that uncovers at the far edges is more of the same background.
  if (x) ink.drawImage(sheet, size - x - 1, 0, 1, size, size - x, 0, x, size)
  if (y) ink.drawImage(sheet, 0, size - y - 1, size, 1, 0, size - y, size, y)
  return ink.getImageData(0, 0, size, size)
}

/** From brow to chin in the portrait. */
function onFace({ x, y }: Point, place: Placement) {
  const u = (x - place.x) / place.size - 0.52
  const v = (y - place.y) / place.size - 0.45
  return Math.hypot(u / 0.19, v / 0.2) < 1
}

/** Plans still hold while this stays the same. */
function signature({ place, bare, small, corner }: Layout) {
  const near = (value: number) => Math.round((value / place.size) * 50)
  const rows = bare.map((box) =>
    [box.x - place.x, box.y - place.y, box.width, box.height]
      .map((value) => near(value))
      .join(' ')
  )
  return [small, corner, ...rows].join('|')
}
