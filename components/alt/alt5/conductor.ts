import type { ExperimentId } from '../content'
import { BEATS, JOBS, PLACES, POSTS, SWEEP } from './layout'
import { MOVES } from './moves'
import { beatAt, FIGURES, type Played, SCORE, secondsAt } from './music'
import { openPiano, type Piano, timed, type Voice } from './sound'
import { openStage } from './stage'

/**
 * Runs the performance. There is one clock, the piano's own when it can be
 * heard, and the playhead, the notes and the marks all read the same beat
 * from it, so they can't drift apart. It all hangs off one animation frame,
 * so nothing runs when nothing is playing.
 */

export type State = {
  /** 'waiting' when the samples are taking a moment to come. */
  playing: 'no' | 'waiting' | 'yes'
  /** null until someone chooses; pressing Play is choosing sound. */
  sound: boolean | null
}

export type Conductor = ReturnType<typeof conduct>

/** Seconds of notes handed to the piano ahead of the clock. */
const AHEAD = 1.2
/** Start once this many seconds of music have their samples... */
const OPENING = 3
/** ...or after this long, with whatever has come. */
const PATIENCE = 4000
/** Beats a name stays lit after its last note. */
const LINGER = 1.4
/** The longest anyone should wait, in seconds, for a mark they've noticed. */
const LEAD = 0.36

// ---- What happens when -----------------------------------------------------

const MARK_IDS = Object.keys(FIGURES) as ExperimentId[]
const isMark = (id: string): id is ExperimentId => id in FIGURES
const firstBeat = (id: ExperimentId) =>
  Math.min(...FIGURES[id].map(({ at }) => at))
const lastBeat = (id: ExperimentId) =>
  Math.max(...FIGURES[id].map(({ at }) => at))

type Cue = {
  at: number
  does: 'move' | 'light' | 'swell' | 'tutti'
  id: string
  n?: number
}

/** The last chord, when the playhead gets to the barline. */
const CHORD = PLACES.instruments.at + SWEEP
/** As far as it can be dragged: through that. After it, things only ring. */
const END = CHORD + 0.01

/**
 * What it sets off, which is everything, and the note it leaves ringing: the
 * piece's first, once more, his first post's.
 */
const ENDING: readonly Cue[] = [
  { at: CHORD, does: 'tutti', id: 'instruments' },
  {
    at: PLACES.instruments.at + lastBeat('instruments'),
    does: 'light',
    id: POSTS[0]![0]
  }
]

/** What moves and lights up, in order. The notes are in SCORE. */
const CUES: readonly Cue[] = [
  ...MARK_IDS.flatMap((id): Cue[] => {
    const at = PLACES[id].at + firstBeat(id)
    return [
      { at: at - MOVES[id].lead, does: 'move', id },
      { at, does: 'light', id }
    ]
  }),
  ...SCORE.filter(({ part }) => part.kind !== 'mark').map(
    ({ at, part, n }): Cue => ({
      at,
      does: part.kind === 'post' ? 'light' : 'swell',
      id: part.id,
      n
    })
  ),
  ...ENDING
].toSorted((a, b) => a.at - b.at)

/** Everything on the sheet and the beat it's reached, for a run-through. */
const STOPS: readonly { at: number; id: string }[] = [
  ...MARK_IDS.map((id) => ({ at: PLACES[id].at, id })),
  ...POSTS.map(([id, at]) => ({ at, id })),
  ...JOBS.map(({ id, from }) => ({ at: from, id }))
]

/** One visit, one run-through: remembered for as long as the tab is open. */
const SEEN = 'score-seen'

function remembered() {
  try {
    return sessionStorage.getItem(SEEN) !== null
  } catch {
    return false
  }
}

function remember() {
  try {
    sessionStorage.setItem(SEEN, '1')
  } catch {}
}

/** The first of `list` from a beat on. */
function firstFrom(list: readonly { at: number }[], beat: number) {
  const index = list.findIndex(({ at }) => at >= beat - 0.001)
  return index === -1 ? list.length : index
}

/** What to play for one part by itself, in beats of the whole piece. */
function solo(id: string): readonly Played[] {
  const notes = SCORE.filter(({ part }) => part.id === id)
  // Of a job, only how it opens.
  return isMark(id) ? notes : notes.filter(({ at }) => at < notes[0]!.at + 4)
}

/** Seconds from now to a mark's strike, if it were to start now. */
function strikeIn(id: ExperimentId) {
  const { at } = PLACES[id]
  const first = secondsAt(at + firstBeat(id))
  const lead = first - secondsAt(at + firstBeat(id) - MOVES[id].lead)
  return Math.min(LEAD, lead) + secondsAt(at) - first
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// ----------------------------------------------------------------------------

export function conduct(root: HTMLElement, report: (state: State) => void) {
  const stage = openStage(root)

  let state: State = { playing: 'no', sound: null }
  function set(next: Partial<State>) {
    state = { ...state, ...next }
    report(state)
  }

  // ---- The piano -----------------------------------------------------------

  let piano: Piano | undefined
  /** The piece, as it plays, and after it for as long as it rings. */
  let voice: Voice | undefined

  /** Open or wake the piano. Only ever from a press. */
  function wake() {
    piano ??= openPiano()
    // Headphones can be slow about it, so the piece doesn't wait for long, and
    // the sound joins in when it comes.
    const awake = piano?.context.resume().then(catchUp, () => {})
    return Promise.race([awake, pause(600)])
  }

  const canHear = () =>
    Boolean(state.sound) && piano?.context.state === 'running'

  // ---- The clock -----------------------------------------------------------

  /** Whether the clock is going. It isn't yet while the samples come. */
  let running = false
  /** Whether this run keeps the piano's time, or the page's, in silence. */
  let audible = false
  /** The piano's clock less the page's, smoothed: it moves in lumps. */
  let drift = 0
  /** Clock seconds at beat 0. */
  let origin = 0

  function clock() {
    const page = performance.now() / 1000
    if (!audible) return page
    const lump = piano!.context.currentTime - page
    drift = Math.abs(lump - drift) > 0.05 ? lump : drift + (lump - drift) * 0.1
    return page + drift
  }

  // ---- Playing -------------------------------------------------------------

  /** Bumped by every start and stop, so a slow start knows it's too late. */
  let run = 0
  let frame = 0
  let nextNote = 0
  let nextCue = 0
  /** Where Stop goes back to: the start, or where it was last put down. */
  let home = 0
  /** When the playhead, on its way back, gets there. */
  let arrives = 0

  function goBack(beat: number, most?: number) {
    arrives = performance.now() + stage.sweep(beat, most)
  }

  function begin(beat: number) {
    cancelAnimationFrame(frame)
    voice?.hush()
    audible = canHear()
    voice = audible ? piano!.voice() : undefined
    drift = audible ? piano!.context.currentTime - performance.now() / 1000 : 0
    origin = clock() + 0.06 - secondsAt(beat)
    nextNote = firstFrom(SCORE, beat)
    nextCue = firstFrom(CUES, beat)
    following = true
    put = Number.NaN
    running = true
    joinIn(beat)
    set({ playing: 'yes' })
    frame = requestAnimationFrame(tick)
  }

  /**
   * The two clocks differ, so when the sound comes or goes in the middle, a
   * run starts again from where it is.
   */
  function catchUp() {
    if (running && audible !== canHear()) begin(stage.at())
  }

  /** Pick up, partway, whatever is already under way at a beat. */
  function joinIn(beat: number) {
    for (const id of MARK_IDS) {
      const { at } = PLACES[id]
      const start = at + firstBeat(id)
      const end = at + lastBeat(id) + LINGER
      if (start - MOVES[id].lead >= beat || end <= beat) continue
      stage.moveMark(id, (secondsAt(at) - secondsAt(beat)) * 1000)
      if (start < beat) stage.light(id, end)
    }
  }

  function tick() {
    // A phone call, say, can take the sound away in the middle.
    if (audible && !canHear()) return stop()
    const seconds = clock() - origin
    while (
      nextNote < SCORE.length &&
      secondsAt(SCORE[nextNote]!.at) < seconds + AHEAD
    ) {
      const [note] = timed([SCORE[nextNote++]!], secondsAt)
      // One that the clock has already passed, after a stall, is let go.
      if (note!.start > seconds - 0.08) voice?.strike(note!, origin)
    }

    // What is seen waits for what is heard to get as far as the ear.
    const { outputLatency = 0, baseLatency = 0 } = piano?.context ?? {}
    const seen = seconds - (audible ? outputLatency || baseLatency : 0)
    const beat = beatAt(Math.max(0, seen))
    while (nextCue < CUES.length && CUES[nextCue]!.at <= beat) {
      const { does, id, n } = CUES[nextCue++]!
      if (does === 'tutti') stage.tutti()
      else if (does === 'swell') stage.moveHeld(id, n)
      else if (!isMark(id)) {
        stage.light(id, beat + LINGER)
        stage.movePost(id)
      } else if (does === 'light') {
        stage.light(id, PLACES[id].at + lastBeat(id) + LINGER)
      } else {
        stage.moveMark(id, (secondsAt(PLACES[id].at) - seen) * 1000)
      }
    }
    stage.dim(beat)
    // Without motion, the line steps from beat to beat.
    stage.place(stage.still() ? Math.floor(beat) : beat)
    follow()

    if (beat < BEATS) frame = requestAnimationFrame(tick)
    else {
      // The last chord is left to ring, and the line where it is.
      run++
      running = false
      home = 0
      stage.dim()
      set({ playing: 'no' })
    }
  }

  async function play() {
    if (state.playing !== 'no') return
    const mine = ++run
    const awake = state.sound === false ? undefined : wake()
    silence()
    const from = stage.at() >= CHORD ? 0 : stage.at()
    home = from
    if (stage.at() !== from) {
      if (stage.scrolls()) stage.place(from)
      else goBack(from)
    }
    set({ playing: 'yes', sound: state.sound !== false && Boolean(piano) })

    let samples: Promise<unknown> | undefined
    if (state.sound && piano) {
      const rest = SCORE.slice(firstFrom(SCORE, from))
      const soon = secondsAt(from) + OPENING
      const opening = piano.load(rest.filter(({ at }) => secondsAt(at) < soon))
      void piano.load(rest)
      samples = Promise.race([opening, pause(PATIENCE)])
    }
    await Promise.all([rewind(), awake, pause(arrives - performance.now())])
    const waiting = setTimeout(() => {
      if (mine === run) set({ playing: 'waiting' })
    }, 250)
    await samples
    clearTimeout(waiting)
    if (mine === run) begin(from)
  }

  function halt() {
    run++
    running = false
    cancelAnimationFrame(frame)
    silence()
    stage.settle()
    stage.dim()
  }

  function stop() {
    // Stopped in the middle of a drag, it stays stopped when let go.
    if (held) held.wasPlaying = false
    if (state.playing === 'no') return silence()
    halt()
    goBack(home)
    set({ playing: 'no' })
  }

  /** Quiet everything that is ringing. */
  function silence() {
    voice?.hush()
    voice = undefined
    unnotice()
  }

  // ---- Keeping up with it, on a phone --------------------------------------

  /** The share of the way down the screen where the playhead is kept. */
  const PLACE = 0.6

  let following = false
  /** When the reader last moved the page themselves, which always wins. */
  let moved = 0
  /** Where the page was last put from here, to tell when they do. */
  let put = Number.NaN
  let wasOff = 0

  const taken = () => {
    following = false
    moved = performance.now()
  }

  function shift(top: number) {
    window.scrollBy({ top, behavior: 'instant' })
    put = window.scrollY
  }

  function follow() {
    if (!stage.scrolls()) return
    // It isn't where it was put: the reader has moved it, by the scrollbar,
    // say, or by tabbing to a link.
    if (following && Math.abs(window.scrollY - put) > 3) taken()
    const off = stage.below(PLACE, stage.at())
    // Once let go, it is picked up again when it climbs to its place.
    if (wasOff > 0 && off <= 0 && performance.now() - moved > 1200) {
      following = true
    }
    wasOff = off
    if (!following) return
    if (stage.still()) turn()
    else shift(off * 0.15)
  }

  /** Without gliding, turn the page once the playhead has run off it. */
  function turn(beat = stage.at()) {
    if (stage.below(0.1, beat) < 0) shift(stage.below(0.85, beat))
    else if (stage.below(1, beat) > 0) shift(stage.below(PLACE, beat))
  }

  /** Wind the page back down to where the piece begins. */
  function rewind() {
    if (!stage.scrolls()) return
    following = true
    if (stage.still()) return turn()
    const mine = run
    const from = window.scrollY
    const end = document.documentElement.scrollHeight - window.innerHeight
    const off = stage.below(PLACE, stage.at())
    const to = Math.max(0, Math.min(end, from + off))
    const duration = Math.min(1300, 300 + Math.abs(to - from) * 0.25)
    const start = performance.now()
    return new Promise<void>((resolve) => {
      const step = (now: number) => {
        if (mine !== run || !following) return resolve()
        const t = Math.max(0, Math.min(1, (now - start) / duration))
        const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
        window.scrollTo({
          top: from + (to - from) * eased,
          behavior: 'instant'
        })
        if (t < 1) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
    })
  }

  // ---- Once through, on arriving --------------------------------------------

  let rehearsing = false
  /** Calls off what is to come of it: the wait, the next frame or the end. */
  let callOff: (() => void) | undefined

  /**
   * A silent run-through, once a visit, to show what the sheet does: the
   * playhead sweeps it in two seconds, everything answers as it's crossed,
   * and it goes back to the start. A phone has only the end of the piece on
   * its first screen, so that is the part it plays there.
   */
  function rehearse() {
    const upright = stage.scrolls()
    const top = window.scrollY
    const from = upright ? stage.beatUnder(0, window.innerHeight + 8) : 0
    const lasts = upright ? 1300 : 2100
    const start = performance.now()
    let beat = from
    const go = () => {
      const next = requestAnimationFrame(step)
      callOff = () => cancelAnimationFrame(next)
    }
    const step = () => {
      if (upright && Math.abs(window.scrollY - top) > 3) return dismiss()
      const t = Math.min(1, (performance.now() - start) / lasts)
      const next = stage.between(from, CHORD, t * t * (3 - 2 * t))
      for (const { at, id } of STOPS) {
        if (at < beat || at >= next) continue
        if (id === 'instruments') stage.snap(id, 0, upright ? 330 : 190)
        else if (isMark(id)) stage.snap(id)
        else if (id.startsWith('/')) stage.movePost(id)
        else stage.moveHeld(id)
        if (isMark(id)) stage.flashOne(id, 560)
      }
      beat = next
      stage.place(beat)
      if (t < 1) return go()
      const end = setTimeout(() => {
        callOff = undefined
        rehearsing = false
        goBack(0)
      }, 180)
      callOff = () => clearTimeout(end)
    }
    rehearsing = true
    go()
  }

  /** Drop it, if it's going, and send the line back. */
  function dismiss() {
    callOff?.()
    callOff = undefined
    if (!rehearsing) return
    rehearsing = false
    stage.settle()
    stage.dim()
    goBack(0, 300)
  }

  /** Have one, if there hasn't been, once the page is there to be seen. */
  function introduce() {
    if (document.hidden || stage.still() || remembered()) return
    let wait: ReturnType<typeof setTimeout>
    let off = false
    callOff = () => {
      off = true
      clearTimeout(wait)
    }
    void document.fonts.ready.then(() => {
      if (off) return
      wait = setTimeout(() => {
        remember()
        // Whoever is on something, or has scrolled, has begun without it.
        const begun = stage.scrolls() && window.scrollY > 40
        if (!begun && !root.querySelector(':is(a, button, i):hover')) rehearse()
      }, 700)
    })
  }

  // ---- Taking hold of the playhead -----------------------------------------

  let held:
    | { wasPlaying: boolean; voice?: Voice; x: number; y: number }
    | undefined

  function grab() {
    if (held) return
    const wasPlaying = state.playing !== 'no'
    if (wasPlaying) halt()
    else silence()
    if (state.sound) void wake()
    held = {
      wasPlaying,
      voice: state.sound ? piano?.voice() : undefined,
      x: 0,
      y: window.innerHeight / 2
    }
    stage.hold(true)
    if (stage.scrolls()) requestAnimationFrame(pull)
  }

  /** Go to a beat, sounding what is passed on the way. */
  function pass(to: number) {
    if (!held) return
    const beat = Math.max(0, Math.min(END, to))
    const from = stage.at()
    const back = beat < from
    // A leap across the page lands with a strum, not with everything at once.
    const low = back ? beat : Math.max(from, beat - 3)
    const high = back ? Math.min(from, beat + 3) : beat
    const passed = ({ at }: { at: number }) => at >= low && at < high
    const notes = SCORE.filter(passed)
    if (back) notes.reverse()
    for (const [i, { midi, velocity }] of notes.slice(-12).entries()) {
      held.voice?.strike(
        { midi, velocity: velocity * 0.85, start: i * 0.02, duration: 0.5 },
        piano!.context.currentTime
      )
    }
    for (const { does, id, n } of CUES.filter(passed)) {
      if (does === 'swell') stage.moveHeld(id, n)
      if (does === 'tutti') stage.tutti()
      if (does !== 'light') continue
      stage.flash(id)
      if (isMark(id)) stage.moveMark(id, strikeIn(id) * 1000)
      else stage.movePost(id)
    }
    stage.place(beat)
  }

  function dragTo(x: number, y: number) {
    if (!held) return
    held.x = x
    held.y = y
    pass(stage.beatUnder(x, y))
  }

  /** Held near the top or bottom of a phone, it takes the page with it. */
  function pull() {
    if (!held) return
    const margin = 110
    const { x, y } = held
    const past =
      Math.min(0, y - margin) || Math.max(0, y - innerHeight + margin)
    if (past) {
      window.scrollBy({ top: past * 0.16, behavior: 'instant' })
      dragTo(x, y)
    }
    requestAnimationFrame(pull)
  }

  function drop() {
    if (!held) return
    const { wasPlaying } = held
    held = undefined
    stage.hold(false)
    home = stage.at()
    if (wasPlaying) begin(home)
  }

  /** The same by keyboard, a step at a time. */
  function goTo(beat: number) {
    grab()
    if (stage.scrolls()) turn(beat)
    pass(beat)
    drop()
  }

  // ---- Noticing a mark -----------------------------------------------------

  let noticed: { id: string; voice?: Voice } | undefined

  /** Play one part by itself, now. */
  function notice(id: string) {
    if (noticed?.id === id || state.playing !== 'no' || held) return
    silence()
    noticed = { id }
    const notes = solo(id)
    const zero = notes[0] ? secondsAt(notes[0].at) : 0
    let wait = 0
    if (isMark(id)) {
      const strike = strikeIn(id)
      wait = strike - (secondsAt(PLACES[id].at) - zero)
      stage.moveMark(id, strike * 1000)
    } else if (notes[0]?.part.kind === 'post') stage.movePost(id)
    else {
      for (const { at, n } of notes) {
        stage.moveHeld(id, n, (secondsAt(at) - zero) * 1000)
      }
    }
    stage.describe(id)
    if (!canHear()) return
    noticed.voice = piano!.voice(0.85)
    const now = piano!.context.currentTime + 0.02 + wait
    for (const note of timed(notes, secondsAt, zero)) {
      noticed.voice.strike(note, now)
    }
  }

  /** Leave it: the sound fades, and the mark finishes what it was doing. */
  function unnotice() {
    if (!noticed) return
    noticed.voice?.hush(0.14)
    noticed = undefined
    stage.describe()
  }

  // ---- Sound on and off ----------------------------------------------------

  function setSound(on: boolean) {
    if (on) void wake()
    else silence()
    if (!piano) return
    set({ sound: on })
    if (on) void piano.load(SCORE)
    catchUp()
  }

  // ---- Listening to the page -----------------------------------------------

  /** The part a pointer or the focus is on. */
  const partUnder = (target: EventTarget | null) =>
    target instanceof Element && target.closest('a[href], [data-line]')
      ? target.closest<HTMLElement>('[data-part]')?.dataset.part
      : undefined

  const listening = new AbortController()
  const { signal } = listening

  // Whatever anyone does comes before the run-through, and first. A screen
  // reader's press is a click and nothing else.
  const interrupt = () => {
    if (callOff) remember()
    dismiss()
  }
  for (const type of [
    'pointerdown',
    'touchstart',
    'click',
    'keydown',
    'wheel'
  ]) {
    window.addEventListener(type, interrupt, {
      signal,
      capture: true,
      passive: true
    })
  }
  root.addEventListener('focusin', interrupt, { signal })

  /** The mark a mouse has just come to, and the wait to see it's meant. */
  let coming: { id: string; timer: ReturnType<typeof setTimeout> } | undefined
  function noComing() {
    clearTimeout(coming?.timer)
    coming = undefined
  }

  function come(target: EventTarget | null) {
    const id = partUnder(target)
    // Still on the same one, over another of its shapes.
    if (id && id === coming?.id) return
    noComing()
    if (id && id === noticed?.id) return
    if (!id) return unnotice()
    // A note answers at once; a whole figure waits.
    if (!isMark(id)) return notice(id)
    const timer = setTimeout(() => {
      coming = undefined
      notice(id)
    }, 90)
    coming = { id, timer }
  }

  root.addEventListener(
    'pointerover',
    ({ pointerType, target }) => {
      // While it plays, marks go by under a mouse that isn't going anywhere.
      if (pointerType !== 'mouse' || state.playing !== 'no') return
      if (!rehearsing) come(target)
    },
    { signal }
  )
  root.addEventListener(
    'pointermove',
    ({ pointerType, movementX, movementY, target }) => {
      if (!rehearsing || pointerType !== 'mouse') return
      if (Math.abs(movementX) + Math.abs(movementY) < 2) return
      const on = target instanceof Element && target.closest('a, button, i')
      if (!on) return
      dismiss()
      come(target)
    },
    { signal }
  )
  root.addEventListener(
    'pointerleave',
    ({ pointerType }) => {
      // Every touch ends by leaving, and what it set off should ring on.
      if (pointerType !== 'mouse') return
      noComing()
      unnotice()
    },
    { signal }
  )
  // A finger can't hover, so to touch a mark is to notice it. If that is what
  // brings up its name, it takes a second tap to go there.
  let unread: string | undefined
  root.addEventListener(
    'pointerdown',
    ({ pointerType, target }) => {
      unread = undefined
      if (pointerType === 'mouse') return
      unnotice()
      const id = partUnder(target)
      if (!id) return
      if (stage.nameless(id)) unread = id
      if (state.sound) void wake()
      notice(id)
      if (unread) stage.ask(id)
      else if (state.playing === 'no') stage.flash(id)
    },
    { signal }
  )
  // It was only the start of a scroll.
  root.addEventListener('pointercancel', unnotice, { signal })
  root.addEventListener(
    'click',
    (event) => {
      if (unread && partUnder(event.target) === unread) event.preventDefault()
      unread = undefined
    },
    { signal }
  )
  root.addEventListener(
    'focusin',
    ({ target }) => {
      const id = partUnder(target)
      if (id && (target as Element).matches(':focus-visible')) notice(id)
    },
    { signal }
  )
  root.addEventListener(
    'focusout',
    ({ target }) => {
      if (partUnder(target) === noticed?.id) unnotice()
    },
    { signal }
  )
  document.addEventListener(
    'keydown',
    ({ key, defaultPrevented }) => {
      if (key === 'Escape') stop()
      // Unless it was the playhead that the key moved.
      if (!defaultPrevented && /^(Arrow|Page|Home|End)/.test(key)) taken()
    },
    { signal }
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden) return introduce()
      dismiss()
      stop()
      void piano?.context.suspend().catch(() => {})
    },
    { signal }
  )
  window.addEventListener('resize', () => (put = Number.NaN), { signal })
  window.addEventListener('wheel', taken, { signal, passive: true })
  window.addEventListener('touchmove', taken, { signal, passive: true })

  introduce()

  return {
    play,
    stop,
    setSound,
    grab,
    dragTo,
    drop,
    goTo,
    at: () => Math.min(END, stage.at()),
    destroy() {
      dismiss()
      halt()
      noComing()
      held = undefined
      listening.abort()
      piano?.close()
      piano = undefined
    }
  }
}
