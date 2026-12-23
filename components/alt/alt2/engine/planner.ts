import type { Sketch, Strokes } from './layout'
import type { WorkerReply, WorkerRequest } from './worker'
import { planLayers, type PlanOptions } from './plan'

/** A sketch being planned; `started` once it has a layer, `ready` when whole. */
export type Draft = Sketch & {
  ticket: number
  started: Promise<void>
  ready: Promise<void>
}

type Desk = {
  draft: Draft
  options: PlanOptions
  start: () => void
  finish: () => void
}

/** A promise, and the function that keeps it. */
function gate() {
  let open!: () => void
  const promise = new Promise<void>((resolve) => {
    open = resolve
  })
  return { promise, open }
}

/** Milliseconds a worker may take to answer at all. Its first layer needs 50. */
const PATIENCE = 2000

/**
 * Plans pictures in a worker so the page never stutters, or on this thread,
 * a layer at a time, where a worker isn't to be had or doesn't answer.
 */
export class Planner {
  private worker: Worker | null = null
  private desks = new Map<number, Desk>()
  private tickets = 0
  private waiting: ReturnType<typeof setTimeout> | undefined
  private answered = false

  constructor() {
    try {
      // The bundler looks for exactly this, so the ./ stays.
      // eslint-disable-next-line unicorn/relative-url-style
      this.worker = new Worker(new URL('./worker.ts', import.meta.url), {
        type: 'module'
      })
      this.worker.addEventListener(
        'message',
        ({ data }: MessageEvent<WorkerReply>) => {
          this.answered = true
          clearTimeout(this.waiting)
          if (data.layer) this.take(data.ticket, data.layer)
          if (data.done) this.close(data.ticket)
        }
      )
      this.worker.addEventListener('error', this.workHere)
      this.worker.addEventListener('messageerror', this.workHere)
    } catch {
      this.worker = null
    }
  }

  plan(options: PlanOptions, urgent: boolean): Draft {
    const ticket = ++this.tickets
    const started = gate()
    const ready = gate()
    const draft: Draft = {
      ticket,
      layers: [],
      complete: false,
      started: started.promise,
      ready: ready.promise
    }
    this.desks.set(ticket, {
      draft,
      options,
      start: started.open,
      finish: ready.open
    })
    if (this.worker) {
      this.ask({ type: 'plan', ticket, options, urgent })
      // One can also fail without a word: blocked, or stuck on the network.
      if (!this.answered) this.waiting ??= setTimeout(this.workHere, PATIENCE)
    } else {
      void this.planHere(ticket)
    }
    return draft
  }

  /** Someone is waiting for this one now. */
  hurry({ ticket, complete }: Draft) {
    if (!complete) this.ask({ type: 'hurry', ticket })
  }

  private ask(request: WorkerRequest) {
    this.worker?.postMessage(request)
  }

  private take(ticket: number, layer: Strokes) {
    const desk = this.desks.get(ticket)
    desk?.draft.layers.push(layer)
    desk?.start()
  }

  private close(ticket: number) {
    const desk = this.desks.get(ticket)
    if (!desk) return
    desk.draft.complete = true
    desk.start()
    desk.finish()
    this.desks.delete(ticket)
  }

  /** No use waiting for the worker: do everything it was asked for here. */
  private workHere = () => {
    clearTimeout(this.waiting)
    if (!this.worker) return
    this.worker.terminate()
    this.worker = null
    for (const ticket of this.desks.keys()) void this.planHere(ticket)
  }

  private async planHere(ticket: number) {
    const desk = this.desks.get(ticket)
    if (!desk) return
    desk.draft.layers.length = 0
    for (const layer of planLayers(desk.options)) {
      this.take(ticket, layer)
      await new Promise((resolve) => setTimeout(resolve))
      if (!this.desks.has(ticket)) return
    }
    this.close(ticket)
  }

  dispose() {
    clearTimeout(this.waiting)
    this.worker?.terminate()
    this.worker = null
    this.desks.clear()
  }
}
