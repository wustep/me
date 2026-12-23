/** Floats per stroke; see the attributes in STROKE_VERTEX. */
export const STROKE_FLOATS = 24

/** Strokes in painting order, start times never decreasing. */
export type Strokes = { data: Float32Array; count: number }

/** A picture as it is planned: one layer of strokes after another arrives. */
export type Sketch = { layers: Strokes[]; complete: boolean }

/** Where the unit square of a picture lands on the surface, in CSS pixels. */
export type Placement = { x: number; y: number; size: number }

type Rgb = readonly [number, number, number]

/** #rrggbb as three numbers from 0 to 1. */
export function rgb(hex: string): Rgb {
  const at = (i: number) => Number.parseInt(hex.slice(i, i + 2), 16) / 255
  return [at(1), at(3), at(5)]
}
