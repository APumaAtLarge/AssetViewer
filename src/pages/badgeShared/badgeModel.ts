// widgets/badge.lua behaviour shared by the status badges: badge time (frozen while the
// server is paused for badges built with dont_update_while_paused), 30Hz ticks, and the
// pulse / warning children.
import { play, type AnimQueue } from "./animQueue"

export const TICK_MS = 1000 / 30
const PULSE_LENGTH = 24 / 30 * 1000 // hunger_health_pulse "pulse": 24 frames @ 30fps

export type PulseState = { color: [number, number, number], queue: AnimQueue }

export abstract class BadgeModel {
  serverPaused = false
  time = 0
  tick = 0
  private accumulator = 0

  pulse: PulseState | undefined
  warning: PulseState | undefined
  private warningStarted = false
  private warningDelayUntil: number | undefined

  get warningShown() { return this.warning !== undefined }

  /** Advance wall-clock time. Returns true when badge time moved. */
  advance(dt: number) {
    if (this.serverPaused) return false
    this.time += dt
    this.accumulator += dt
    while (this.accumulator >= TICK_MS) {
      this.accumulator -= TICK_MS
      this.tick += 1
      this.simulateTick()
      this.onUpdate()
    }
    if (this.warningDelayUntil !== undefined && this.time >= this.warningDelayUntil) this.checkWarning()
    this.afterAdvance()
    return true
  }

  /** Stand-in for the server-side component that drives the badge. */
  protected abstract simulateTick(): void
  /** The widget's OnUpdate. */
  protected abstract onUpdate(): void
  /** animover-style bookkeeping. */
  protected afterAdvance() { }

  private pulseWith(color: [number, number, number], delay: number) {
    this.pulse = { color, queue: play(this.time, "pulse") }
    this.warning = undefined
    this.warningDelayUntil = this.time + delay
  }
  /** Badge:PulseGreen */
  pulseGreen() { this.pulseWith([0, 1, 0], 2 * PULSE_LENGTH) }
  /** Badge:PulseRed */
  pulseRed() { this.pulseWith([1, 0, 0], PULSE_LENGTH) }

  private showWarning() {
    this.warning = { color: [1, 0, 0], queue: play(this.time, "pulse", true) }
  }
  private checkWarning() {
    this.warningDelayUntil = undefined
    if (this.warningStarted && !this.warning) this.showWarning()
  }
  startWarning() {
    if (this.warningStarted) return
    this.warningStarted = true
    if (this.warningDelayUntil === undefined && !this.warning) this.showWarning()
  }
  stopWarning() {
    if (!this.warningStarted) return
    this.warningStarted = false
    this.warning = undefined
  }
}
