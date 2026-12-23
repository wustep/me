import {
  createRoom,
  pianoBank,
  samplesFor,
  scheduleNote
} from '@/lib/piano-voice'

import type { Note } from './music'

/** A note on the clock: `start` and `duration` in seconds. */
export type TimedNote = {
  midi: number
  start: number
  duration: number
  velocity: number
}

/** Notes in seconds, counted from `from`, by a clock that knows the tempo. */
export const timed = (
  notes: readonly Note[],
  secondsAt: (beat: number) => number,
  from = 0
): TimedNote[] =>
  notes.map((note) => {
    const start = secondsAt(note.at)
    return {
      midi: note.midi,
      velocity: note.velocity,
      start: start - from,
      duration: secondsAt(note.at + note.held) - start
    }
  })

/** One run of notes that can be stopped as a whole. */
export type Voice = {
  /** Sound a note `start` seconds after `origin`, on the context's clock. */
  strike: (note: TimedNote, origin: number) => void
  /** Let everything ringing fade, and drop what hasn't sounded yet. */
  hush: (fade?: number) => void
}

export type Piano = {
  context: AudioContext
  /** Fetch what these notes need, in the order they need it. */
  load: (notes: readonly { midi: number; velocity: number }[]) => Promise<void>
  voice: (level?: number) => Voice
  close: () => void
}

/**
 * Open the piano. Call it inside a press: iOS only lets a page make sound
 * from one. Nothing is fetched until something is asked for.
 */
export function openPiano(): Piano | undefined {
  const Context =
    globalThis.AudioContext ??
    (globalThis as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!Context) return undefined
  try {
    const context = new Context()
    // Keeps the last chord, all twelve notes of it, from clipping.
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.ratio.value = 6
    limiter.connect(context.destination)
    const room = createRoom(context)
    room.output.connect(limiter)

    // Older iOS unlocks sound only for something started in the press.
    const blank = context.createBufferSource()
    blank.buffer = context.createBuffer(1, 1, context.sampleRate)
    blank.connect(context.destination)
    blank.start(0)

    const bank = pianoBank(context)
    return {
      context,
      load: (notes) =>
        bank.load(
          samplesFor(notes.map((note) => ({ ...note, start: 0, duration: 0 })))
        ),
      voice(level = 0.72) {
        const gain = context.createGain()
        gain.gain.value = level
        gain.connect(room.input)
        const ringing = new Set<AudioBufferSourceNode>()
        return {
          strike(note, origin) {
            const source = scheduleNote(
              context,
              gain,
              note,
              origin,
              bank.buffers
            )
            if (!source) return
            ringing.add(source)
            source.addEventListener('ended', () => ringing.delete(source))
          },
          hush(fade = 0.05) {
            const now = context.currentTime
            gain.gain.cancelScheduledValues(now)
            gain.gain.setTargetAtTime(0, now, fade)
            for (const source of ringing) {
              try {
                source.stop(now + fade * 8)
              } catch {}
            }
            setTimeout(() => gain.disconnect(), fade * 8000 + 100)
          }
        }
      },
      // Not before what was ringing has faded, or it would end with a click.
      close: () =>
        void setTimeout(() => void context.close().catch(() => {}), 400)
    }
  } catch {
    return undefined
  }
}
