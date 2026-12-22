/**
 * Script Ohio, the Ohio State marching band's signature: the band files onto
 * the field in one line that writes "Ohio" in cursive as it goes, and a
 * sousaphone player struts out from the end of it to dot the i.
 *
 * This is the choreography only, as pure functions of time, in CSS pixels
 * with the origin at the top left of the word. components/wustep/
 * ScriptOhio.tsx draws it.
 */
export type Point = { x: number; y: number }

/** x and y of two control points and an end point, as in an SVG `C`. */
type Curve = readonly [number, number, number, number, number, number]

// The size of the field. The word fills it; the lead-in starts to its left.
export const FIELD = { width: 124, height: 46 } as const

// Out from behind the Block O that sits to the left of the word, over the
// top, and round to where the O is begun.
const LEAD_IN_FROM: Point = { x: -22, y: 20 }
const LEAD_IN: Curve[] = [
  [-21, 6, -6, 0, 12, 0.4],
  [24, 0.7, 37, 6.5, 27, 6.5]
]

const SCRIPT: Curve[] = [
  // O: round to the left, a small loop inside the top, and out to the right
  [12, 3, 3, 15, 4, 27],
  [5, 38, 13, 43.5, 22, 42.5],
  [33, 41.5, 39.5, 31, 38, 20.5],
  [36.5, 10.5, 28.5, 5, 23, 8.5],
  [18.5, 11.5, 21, 17, 27, 17],
  [36, 17, 42, 28.5, 50.5, 24.5],
  // h
  [59, 20.5, 68, 7.5, 63, 4],
  [57.5, 0.5, 54.5, 20, 51.5, 42],
  [54.5, 32.5, 59, 25.5, 64, 26],
  [69.5, 26.5, 66.5, 34.5, 66.5, 38.5],
  // i
  [66.5, 43, 72, 42.5, 75.5, 38],
  [78.5, 34, 80.5, 30, 82, 25],
  [80.5, 31, 79.5, 35.5, 80, 39],
  [80.5, 43, 86.5, 42, 90, 37.5],
  // o
  [93, 33.5, 96, 27, 102.5, 25.5],
  [95, 25, 91, 31.5, 91.5, 36.5],
  [92, 42.5, 100.5, 43.5, 104.5, 38],
  [108.5, 32.5, 107, 26, 101.5, 25.5],
  [104.5, 31.5, 112, 31.5, 120, 25]
]

// From the end of the last o, back over it, to the top of the i.
const STRUT_FROM: Point = { x: 120, y: 25 }
const STRUT: Curve[] = [[122, 13, 98, 8, 83.5, 15]]

/** How far apart the marchers are, and how fast they go, in pixels. */
export const SPACING = 3.6
const SPEED = 145
const STRUT_SPEED = 62

// Seconds the line stands still before the strut, and after the dot.
const BEAT = 0.25
const BOW = 0.9
const HOLD = 1.7

type Track = { points: Point[]; length: number }

// The spacing of the points a track is stored as.
const STEP = 0.25

/** One coordinate of a cubic curve, `t` of the way along it. */
function cubic(p0: number, p1: number, p2: number, p3: number, t: number) {
  const u = 1 - t
  return (
    u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3
  )
}

/** Turn curves into points an equal distance apart. */
function layTrack(from: Point, curves: Curve[]): Track {
  const points = [from]
  let last = from
  let sinceLast = 0
  let start = from
  for (const [x1, y1, x2, y2, x, y] of curves) {
    for (let i = 1; i <= 400; i++) {
      const t = i / 400
      const point = {
        x: cubic(start.x, x1, x2, x, t),
        y: cubic(start.y, y1, y2, y, t)
      }
      sinceLast += Math.hypot(point.x - last.x, point.y - last.y)
      last = point
      if (sinceLast >= STEP) {
        points.push(point)
        sinceLast -= STEP
      }
    }
    start = { x, y }
  }
  return { points, length: (points.length - 1) * STEP }
}

function pointAt(track: Track, distance: number): Point {
  const index = Math.round(distance / STEP)
  return track.points[Math.min(Math.max(index, 0), track.points.length - 1)]!
}

const leadIn = layTrack(LEAD_IN_FROM, LEAD_IN)
const route = layTrack(LEAD_IN_FROM, [...LEAD_IN, ...SCRIPT])
const strut = layTrack(STRUT_FROM, STRUT)

/** Enough marchers to fill the word from its last stroke back to its first. */
export const MARCHERS = Math.floor((route.length - leadIn.length) / SPACING) + 1

/** When each part of the show ends, in seconds from the start. */
export const CUES = (() => {
  const halt = route.length / SPEED
  const dot = halt + BEAT + strut.length / STRUT_SPEED
  return { halt, dot, end: dot + BOW + HOLD }
})()

/**
 * Where marcher `index` is, counting back from the head of the line, or
 * undefined while they are still waiting behind the Block O. Everyone follows
 * the head of the line at the same pace and stops when it does.
 */
export function marcherAt(index: number, seconds: number): Point | undefined {
  const head = Math.min(seconds * SPEED, route.length)
  const distance = head - index * SPACING
  return distance < 0 ? undefined : pointAt(route, distance)
}

/**
 * Where the sousaphone is. They lead the line in, wait a beat once it has
 * stopped, strut to the top of the i, and take two bows.
 */
export function sousaphoneAt(seconds: number): Point {
  if (seconds < CUES.halt + BEAT) return pointAt(route, seconds * SPEED)
  if (seconds < CUES.dot) {
    return pointAt(strut, (seconds - CUES.halt - BEAT) * STRUT_SPEED)
  }
  const top = pointAt(strut, strut.length)
  const bow = Math.min((seconds - CUES.dot) / BOW, 1)
  return { x: top.x, y: top.y + 2.6 * Math.sin(bow * 2 * Math.PI) ** 2 }
}
