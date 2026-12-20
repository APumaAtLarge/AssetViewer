// Web port of widgets/hungerbadge.lua (+ the Badge base behaviour driven by StatusDisplays).
// Time is measured in milliseconds of "badge time", which stops while the server is paused
// because HungerBadge is created with dont_update_while_paused = true.

import { play } from "../badgeShared/animQueue"
import { BadgeModel, TICK_MS } from "../badgeShared/badgeModel"

export const HUNGER_MAX = 150
const TRACKING_MAX = 150

// Demo rates (units per second) – accelerated compared to TUNING so changes are visible.
export const RATES = { base: 1, extraDrain: 2.5, regen: 4, feast: 3 }

export const DRAIN_TAGS = ["sleeping", "swimming_floater", "wonkey_run", "gallop_run"] as const
export const GAIN_TAGS = ["hungerregenbuff", "wintersfeastbuff"] as const
export type BadgeTag = typeof DRAIN_TAGS[number] | typeof GAIN_TAGS[number]

export type ArrowAnim = "neutral" | "arrow_loop_increase" | "arrow_loop_decrease"

type Tracking = { i1: number, i2: number, t: number, history: number[] }

export class HungerBadgeModel extends BadgeModel {
  current = HUNGER_MAX * 0.75
  tags = new Set<BadgeTag>()

  arrow = play(0, "neutral", true)
  private tracking: Tracking | undefined

  get percent() { return this.current / HUNGER_MAX }
  get arrowDir() { return this.arrow.steps[0].anim as ArrowAnim }

  // ---- world simulation (stands in for components/hunger on the server) ----
  protected simulateTick() {
    const has = (tag: BadgeTag) => this.tags.has(tag)
    let rate = 0
    if (has("wintersfeastbuff")) rate += RATES.feast
    else {
      rate -= RATES.base
      if (DRAIN_TAGS.some(has)) rate -= RATES.extraDrain
    }
    if (has("hungerregenbuff")) rate += RATES.regen
    this.delta(rate * TICK_MS / 1000, true)
  }

  delta(amount: number, overtime: boolean) {
    const oldpercent = this.percent
    this.current = Math.min(HUNGER_MAX, Math.max(0, this.current + amount))
    const newpercent = this.percent
    // StatusDisplays:SetHungerPercent
    if (newpercent <= 0) this.startWarning()
    else this.stopWarning()
    // StatusDisplays:HungerDelta
    if (!overtime) {
      if (newpercent > oldpercent) this.pulseGreen()
      else if (newpercent < oldpercent) this.pulseRed()
    }
  }

  // ---- HungerBadge:OnUpdate ----
  protected onUpdate() {
    let anim: ArrowAnim = "neutral"
    const has = (tag: BadgeTag) => this.tags.has(tag)
    let gain = false
    let drain = false
    if (has("wintersfeastbuff")) {
      gain = true // no drain
    } else {
      if (has("hungerregenbuff")) gain = true
      if (DRAIN_TAGS.some(has)) drain = true
    }

    if (gain && drain) {
      // has both, we don't know the rates, so we'll have to track it
      if (this.tracking === undefined) {
        this.tracking = { i1: 0, i2: 0, t: this.tick, history: [this.percent] }
      } else if (this.tracking.t !== this.tick) {
        const tracking = this.tracking
        tracking.i2 = (tracking.i2 + 1) % TRACKING_MAX
        if (tracking.i2 === tracking.i1) tracking.i1 = (tracking.i1 + 1) % TRACKING_MAX
        tracking.history[tracking.i2] = this.percent
        tracking.t = this.tick
      }
      const pct1 = this.tracking.history[this.tracking.i1]
      const pct2 = this.tracking.history[this.tracking.i2]
      if (pct1 > pct2) gain = false
      else if (pct1 < pct2) drain = false
      else gain = drain = false
    } else {
      this.tracking = undefined
    }

    if (gain) {
      if (this.percent < 1) anim = "arrow_loop_increase"
    } else if (drain && this.percent > 0) {
      anim = "arrow_loop_decrease"
    }

    if (this.arrowDir !== anim) this.arrow = play(this.time, anim, true)
  }

  get trackingWindow() {
    if (!this.tracking) return 0
    const { i1, i2 } = this.tracking
    return (i2 - i1 + TRACKING_MAX) % TRACKING_MAX + 1
  }
}
