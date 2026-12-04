import { move, newHand, prediction } from './coach.ts'
import type { Frame, Gesture, Model, Screen } from './coach.ts'
import type { Round } from './blackjack.ts'
import { project } from './odds.ts'
import type { Odds, Projection } from './odds.ts'

export interface DisplayPort {
  create(frame: Frame): Promise<boolean>
  update(frame: Frame): Promise<boolean>
  rebuild(frame: Frame): Promise<boolean>
  exit(): Promise<boolean>
  status(online: boolean): void
}

export const containerName = 'blackjack'
export const containerID = 1
interface InputEvent {
  textEvent?: { eventType?: number; containerName?: string; containerID?: number }
  sysEvent?: { eventType?: number }
}

// The protobuf bridge may omit the zero-valued tap. A typed lifecycle or scroll
// event takes precedence over that default. An unrelated envelope is never a tap.
export function readGesture(event: InputEvent): Gesture | undefined {
  const { textEvent: text, sysEvent: sys } = event
  if (!text && !sys) return
  if ((text?.containerName && text.containerName !== containerName) || (text?.containerID && text.containerID !== containerID)) return
  const type = sys?.eventType || text?.eventType || 0
  return (['tap', 'up', 'down', 'back'] as const)[type]
}

async function acknowledged(send: () => Promise<boolean>) {
  try { return await send() } catch { return false }
}

export function createController(port: DisplayPort) {
  let model = newHand()
  const queue: Gesture[] = []
  let pending: { next: Model | 'exit'; count: number } | undefined
  let busy = false, ready = false, dirty = true, stopped = false
  let lastFrame: Frame | undefined
  let generation = 0
  let retry: ReturnType<typeof setTimeout> | undefined
  let delay = 150
  const cache = new WeakMap<Round, Map<Projection, Odds>>()
  let calculation: { round: Round; choice: Projection; timer: ReturnType<typeof setTimeout> } | undefined

  function cancelOdds() {
    if (calculation) clearTimeout(calculation.timer)
    calculation = undefined
  }

  function calculate() {
    const request = prediction(model.screen)
    if (calculation && calculation.round === request?.round && calculation.choice === request.choice) return
    cancelOdds()
    if (!request || cache.get(request.round)?.has(request.choice)) return
    const { round, choice } = request
    const work = project(round, choice)
    function slice() {
      if (stopped || !calculation) return
      const end = performance.now() + 6
      do {
        const result = work.next()
        if (result.done) {
          const results = cache.get(round) ?? new Map<Projection, Odds>()
          results.set(choice, result.value)
          cache.set(round, results)
          calculation = undefined
          dirty = true
          void drain()
          return
        }
      } while (performance.now() < end)
      calculation.timer = setTimeout(slice, 0)
    }
    calculation = { round, choice, timer: setTimeout(slice, 0) }
  }

  function frameFor(screen: Screen): Frame {
    const request = prediction(screen)
    return { screen, odds: request ? cache.get(request.round)?.get(request.choice) : undefined }
  }

  async function paint(frame: Frame) {
    if (ready && lastFrame?.screen === frame.screen && lastFrame.odds === frame.odds) return true
    const started = generation
    let ok = ready ? await acknowledged(() => port.update(frame)) : await acknowledged(() => port.create(frame))
    if (!ok && !stopped) ok = await acknowledged(() => port.rebuild(frame))
    if (ok) { ready = true; lastFrame = started === generation ? frame : undefined }
    return ok
  }

  function retryLater() {
    if (stopped) return
    port.status(false)
    retry = setTimeout(() => { retry = undefined; void drain() }, delay)
    delay = Math.min(delay * 2, 2000)
  }

  function nextChange() {
    let next = move(model, queue[0])
    let count = 1
    // When swipes arrive faster than Bluetooth can paint, only the last
    // cursor position needs a frame. Never fold a tap or undo into a swipe.
    if (queue[0] === 'up' || queue[0] === 'down') {
      while (next !== 'exit' && (queue[count] === 'up' || queue[count] === 'down')) {
        next = move(next, queue[count])
        count++
      }
    }
    return { next, count }
  }

  async function drain() {
    if (busy || stopped || retry !== undefined) return
    busy = true
    try {
      while (!stopped) {
        if (!ready || dirty && !queue.length) {
          dirty = false
          if (!await paint(frameFor(model.screen))) { dirty = true; retryLater(); return }
        } else if (queue.length) {
          // Do not consume the gesture or advance the slot until this exact
          // frame is acknowledged. A reconnect resends it before later inputs.
          pending ??= nextChange()
          const { next, count } = pending
          const ok = next === 'exit' ? await acknowledged(() => port.exit()) : await paint(frameFor(next.screen))
          if (!ok) { retryLater(); return }
          queue.splice(0, count)
          pending = undefined
          if (next !== 'exit') model = next
        } else break
        if (delay !== 150) { delay = 150; port.status(true) }
        if (!stopped) calculate()
      }
    } finally { busy = false }
  }
  return {
    start() { void drain() },
    input(gesture: Gesture) { if (!stopped) { queue.push(gesture); void drain() } },
    refresh() { generation++; lastFrame = undefined; dirty = true; void drain() },
    stop() { stopped = true; clearTimeout(retry); cancelOdds() },
  }
}
