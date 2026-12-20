// Minimal AnimState queue: PlayAnimation replaces the queue, PushAnimation appends.
// A looping step only repeats while it is the last one queued (like DST, a pushed
// animation takes over once the current loop iteration finishes).

export const FPS = 30

export type Step = { anim: string, loop: boolean }
export type AnimQueue = { start: number, steps: Step[] }
export type FrameCount = (anim: string) => number

export function play(time: number, anim: string, loop = false): AnimQueue {
  return { start: time, steps: [{ anim, loop }] }
}

export function resolve(queue: AnimQueue, time: number, frames: FrameCount) {
  let elapsed = Math.floor(Math.max(0, time - queue.start) * FPS / 1000)
  for (let index = 0; index < queue.steps.length; index++) {
    const step = queue.steps[index]
    const count = Math.max(1, frames(step.anim))
    const last = index === queue.steps.length - 1
    if (step.loop && last) return { anim: step.anim, frame: elapsed % count, over: false }
    if (elapsed < count) return { anim: step.anim, frame: elapsed, over: false }
    elapsed -= count
  }
  const step = queue.steps[queue.steps.length - 1]
  return { anim: step.anim, frame: Math.max(1, frames(step.anim)) - 1, over: true }
}

export function push(queue: AnimQueue | undefined, time: number, frames: FrameCount, anim: string, loop = false): AnimQueue {
  if (!queue || resolve(queue, time, frames).over) return play(time, anim, loop)
  return { start: queue.start, steps: [...queue.steps, { anim, loop }] }
}

export function isCurrent(queue: AnimQueue | undefined, time: number, frames: FrameCount, anim: string) {
  return queue !== undefined && resolve(queue, time, frames).anim === anim
}
