import type { Strokes } from './layout'
import { planLayers, type PlanOptions } from './plan'

export type WorkerRequest =
  | { type: 'plan'; ticket: number; options: PlanOptions; urgent: boolean }
  | { type: 'hurry'; ticket: number }

export type WorkerReply = { ticket: number; layer?: Strokes; done?: boolean }

type Task = { layers: Generator<Strokes>; urgent: number }

const tasks = new Map<number, Task>()
let calls = 0
let busy = false

const post = (reply: WorkerReply, transfer: Transferable[] = []) =>
  self.postMessage(reply, { transfer })

/** Plan the most wanted picture one layer at a time, listening in between. */
async function work() {
  if (busy) return
  busy = true
  while (tasks.size) {
    const [ticket, task] = [...tasks].toSorted(
      (a, b) => b[1].urgent - a[1].urgent || a[0] - b[0]
    )[0]!
    const { value, done } = task.layers.next()
    if (done) {
      tasks.delete(ticket)
      post({ ticket, done: true })
    } else {
      post({ ticket, layer: value }, [value.data.buffer])
    }
    await new Promise((resolve) => setTimeout(resolve))
  }
  busy = false
}

self.addEventListener('message', ({ data }: MessageEvent<WorkerRequest>) => {
  if (data.type === 'hurry') {
    const task = tasks.get(data.ticket)
    if (task) task.urgent = ++calls
    return
  }
  tasks.set(data.ticket, {
    layers: planLayers(data.options),
    urgent: data.urgent ? ++calls : 0
  })
  void work()
})
