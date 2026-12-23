/** Where a finger or pointer is, in a letter's own drawing units. */
export type Point = { x: number; y: number }

/**
 * What every letter can do. The page's shell turns pointers, keys and the
 * roll call into these; each letter draws and moves itself.
 */
export type Toy = {
  /** The pointer is over it (with a place), or it has focus (without one). */
  notice: (at: Point | null) => void
  /** The pointer or focus has left. */
  leave: () => void
  /** Pressed, by a pointer (with a place) or a key (without one). */
  press: (at: Point | null) => void
  /** The press has ended. */
  release: () => void
  /** An arrow key, for letters with more than one thing to press. */
  arrow?: (by: 1 | -1) => void
  /** Its name is called, just after load: one big move, without a sound. */
  answer: () => void
  /** Something is happening at this place in the window, or no longer is. */
  watch?: (at: Point | null) => void
  /** Fetch what its answer needs, ahead of its turn. */
  ready?: () => void
}

export type ToyProps = {
  ref: React.Ref<Toy>
  /** False while the letter is off screen, for the one that never stops. */
  onScreen: boolean
}
