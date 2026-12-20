// Cave half of widgets/uiclock.lua: the cave_clock rim opens when the player stands in a
// sinkhole's light (Controls polls UpdateCaveClock every .5s) and the hand pops in / shrinks out.
import { play, type AnimQueue } from "../badgeShared/animQueue"

const FRAME_MS = 1000 / 30

// easing.lua (t, b, c, d)
const outQuad = (t: number, b: number, c: number, d: number) => { t /= d; return -c * t * (t - 2) + b }
const inQuad = (t: number, b: number, c: number, d: number) => { t /= d; return c * t * t + b }
const inOutQuad = (t: number, b: number, c: number, d: number) => {
  t /= d / 2
  if (t < 1) return c / 2 * t * t + b
  t -= 1
  return -c / 2 * (t * (t - 2) - 1) + b
}

export class CaveClock {
  /** self._caveopen – undefined until the first UpdateCaveClock */
  open: boolean | undefined
  rim: AnimQueue = play(0, "on")
  handScale: [number, number] = [1, 1]
  handVisible = true
  /** time (ms) when self._hands._animtime was reset to 0; undefined = not updating */
  private animStart: number | undefined

  /** OpenCaveClock / CloseCaveClock */
  setOpen(open: boolean, time: number) {
    if (this.open === open) return
    if (this.open === undefined) {
      // First poll snaps straight to the resting state.
      this.rim = play(time, open ? "on" : "off")
      this.handScale = [1, 1]
      this.handVisible = open
    } else {
      this.rim = { start: time, steps: [{ anim: open ? "open" : "close", loop: false }, { anim: open ? "on" : "off", loop: false }] }
      this.animStart = time
    }
    this.open = open
  }

  /** UIClock:OnUpdate – `time` only advances while the server is not paused. */
  update(time: number) {
    if (this.animStart === undefined) return
    let k = Math.max(0, time - this.animStart)
    if (this.open) {
      const wait = 10 * FRAME_MS, grow = 5 * FRAME_MS, shrink = 3 * FRAME_MS
      if (k < wait) return
      k -= wait
      if (k < grow) {
        const scale = outQuad(k, 0, 1, grow)
        this.handScale = [scale, scale * 1.15]
      } else if (k - grow < shrink) {
        this.handScale = [1, inOutQuad(k - grow, 1.1, -.1, shrink)]
      } else {
        this.handScale = [1, 1]
        this.animStart = undefined
      }
      this.handVisible = true
    } else {
      const wait = 3 * FRAME_MS, shrink = 6 * FRAME_MS
      if (k < wait) return
      k -= wait
      if (k < shrink) {
        const scale = inQuad(k, 1, -1, shrink)
        this.handScale = [scale, scale]
      } else {
        this.handVisible = false
        this.animStart = undefined
      }
    }
  }
}
