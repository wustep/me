import {
  createRoom,
  pianoBank,
  pickSample,
  scheduleNote
} from '@/lib/piano-voice'

/**
 * Every sound on the page. Nothing here runs until something is pressed: the
 * context is made on the first press, and the piano's samples are only
 * downloaded once a pointer or focus reaches a letter that plays them.
 */

type Rig = {
  context: AudioContext
  out: GainNode
  room: AudioNode
  bank: ReturnType<typeof pianoBank>
  noise: AudioBuffer
}

const LEVEL = 0.75
let rig: Rig | undefined
let muted = false

export function setMuted(next: boolean) {
  muted = next
  rig?.out.gain.setTargetAtTime(next ? 0 : LEVEL, rig.context.currentTime, 0.02)
}

/** A finger only counts as permission to make sound once it lifts. */
export function unlock() {
  if (rig && rig.context.state !== 'running') void rig.context.resume()
}

function ready(): Rig | undefined {
  if (muted) return undefined
  if (!rig) {
    if (typeof AudioContext === 'undefined') return undefined
    const context = new AudioContext()
    const out = context.createGain()
    out.gain.value = LEVEL
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.ratio.value = 6
    out.connect(limiter)
    limiter.connect(context.destination)
    const room = createRoom(context)
    room.output.connect(out)
    const noise = context.createBuffer(
      1,
      context.sampleRate / 2,
      context.sampleRate
    )
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    rig = { context, out, room: room.input, bank: pianoBank(context), noise }
  }
  if (rig.context.state !== 'running') void rig.context.resume()
  return rig
}

/** Put a set of notes' samples in the browser's cache, before any press. */
const warmed = new Set<string>()
export function warmPiano(notes: readonly number[]) {
  for (const midi of notes) {
    const { file } = pickSample(midi, 0.55)
    if (warmed.has(file)) continue
    warmed.add(file)
    void fetch(`/piano/${file}`).catch(() => warmed.delete(file))
  }
}

/** One piano note. */
export function piano(midi: number, velocity = 0.55, seconds = 1.4, delay = 0) {
  const r = ready()
  if (!r) return
  const play = () =>
    scheduleNote(
      r.context,
      r.room,
      { midi, velocity, start: delay, duration: seconds } as Parameters<
        typeof scheduleNote
      >[2],
      r.context.currentTime + 0.005,
      r.bank.buffers
    )
  const { file } = pickSample(midi, velocity)
  if (r.bank.buffers.has(file)) {
    play()
    return
  }
  const asked = performance.now()
  void r.bank.load([file]).then(() => {
    // A note that arrives long after its key is worse than none.
    if (performance.now() - asked < 500) play()
  })
}

/** Decode everything a phrase needs. */
export function loadPiano(notes: readonly number[], velocity = 0.55) {
  const r = ready()
  if (!r) return Promise.resolve()
  return r.bank.load([
    ...new Set(notes.map((midi) => pickSample(midi, velocity).file))
  ])
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/**
 * A horn note, held until the returned function is called. Brass brightens as
 * it is blown harder, so the filter opens with the attack and settles back.
 */
export function horn(midi: number): () => void {
  const r = ready()
  if (!r) return () => {}
  const { context, room } = r
  const t = context.currentTime + 0.005
  const f = hz(midi)
  const amp = context.createGain()
  amp.gain.setValueAtTime(0, t)
  amp.gain.linearRampToValueAtTime(0.15, t + 0.035)
  amp.gain.setTargetAtTime(0.105, t + 0.05, 0.12)
  const tone = context.createBiquadFilter()
  tone.type = 'lowpass'
  tone.Q.value = 0.8
  tone.frequency.setValueAtTime(f * 1.4, t)
  tone.frequency.linearRampToValueAtTime(f * 7.5, t + 0.05)
  tone.frequency.setTargetAtTime(f * 4.6, t + 0.07, 0.14)
  tone.connect(amp)
  amp.connect(room)
  const vibrato = context.createOscillator()
  vibrato.frequency.value = 5.2
  const depth = context.createGain()
  depth.gain.setValueAtTime(0, t)
  depth.gain.linearRampToValueAtTime(f * 0.0045, t + 0.7)
  vibrato.connect(depth)
  vibrato.start(t)
  const oscillators = [-3, 3].map((cents) => {
    const o = context.createOscillator()
    o.type = 'sawtooth'
    o.detune.setValueAtTime(cents - 28, t)
    o.detune.linearRampToValueAtTime(cents, t + 0.045)
    o.frequency.value = f
    depth.connect(o.frequency)
    const half = context.createGain()
    half.gain.value = 0.5
    o.connect(half)
    half.connect(tone)
    o.start(t)
    return o
  })
  let done = false
  const stop = () => {
    if (done) return
    done = true
    const now = context.currentTime
    amp.gain.cancelScheduledValues(now)
    amp.gain.setTargetAtTime(0, now, 0.055)
    for (const o of [...oscillators, vibrato]) o.stop(now + 0.5)
  }
  // However long it is held, a player runs out of breath.
  const breath = setTimeout(stop, 2600)
  return () => {
    clearTimeout(breath)
    stop()
  }
}

/** A short knock of filtered noise with a little pitch: wood, card, plastic. */
export function knock(pitch: number, level = 0.3, seconds = 0.05, delay = 0) {
  const r = ready()
  if (!r) return
  const { context, room, noise } = r
  const t = context.currentTime + 0.005 + delay
  const amp = context.createGain()
  amp.gain.setValueAtTime(level, t)
  amp.gain.exponentialRampToValueAtTime(0.0008, t + seconds)
  amp.connect(room)
  const hiss = context.createBufferSource()
  hiss.buffer = noise
  const band = context.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = pitch * 2.6
  band.Q.value = 1.4
  hiss.connect(band)
  band.connect(amp)
  hiss.start(t, Math.random() * 0.3)
  hiss.stop(t + seconds)
  const body = context.createOscillator()
  body.type = 'triangle'
  body.frequency.setValueAtTime(pitch * 1.25, t)
  body.frequency.exponentialRampToValueAtTime(pitch, t + seconds * 0.6)
  const bodyGain = context.createGain()
  bodyGain.gain.value = 0.7
  body.connect(bodyGain)
  bodyGain.connect(amp)
  body.start(t)
  body.stop(t + seconds)
}

/** A drop into water: a sine that jumps up as the hole closes. */
export function plop(size = 1, delay = 0) {
  const r = ready()
  if (!r) return
  const { context, room } = r
  const t = context.currentTime + 0.005 + delay
  const o = context.createOscillator()
  o.frequency.setValueAtTime(260 / size, t)
  o.frequency.exponentialRampToValueAtTime(900 / size, t + 0.09)
  const amp = context.createGain()
  amp.gain.setValueAtTime(0, t)
  amp.gain.linearRampToValueAtTime(0.22, t + 0.012)
  amp.gain.exponentialRampToValueAtTime(0.0008, t + 0.17)
  o.connect(amp)
  amp.connect(room)
  o.start(t)
  o.stop(t + 0.2)
}
