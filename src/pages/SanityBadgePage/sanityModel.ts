// Web port of widgets/sanitybadge.lua, with components/sanity.lua (mode, sane hysteresis,
// rate scale) and the StatusDisplays sanity glue standing in for the game.
import { play, push, resolve, type AnimQueue } from "../badgeShared/animQueue"
import { BadgeModel, TICK_MS } from "../badgeShared/badgeModel"

export const SANITY_MAX = 200 // TUNING.WILSON_SANITY
export const SANITY_BECOME_INSANE_THRESH = 30 / 200
export const SANITY_BECOME_SANE_THRESH = 35 / 200
export const SANITY_BECOME_ENLIGHTENED_THRESH = 170 / 200
export const SANITY_LOSE_ENLIGHTENMENT_THRESH = 165 / 200
const SLEEP_SANITY_PER_TICK = 1
const SLEEP_TICK_PERIOD = 1
/** The simulated world runs faster than the real rates so changes are visible. */
export const SIM_SPEED = 8

export type SanityMode = "insanity" | "lunacy"

export const RATE_SCALE = {
  NEUTRAL: "neutral",
  INCREASE_HIGH: "arrow_loop_increase_most",
  INCREASE_MED: "arrow_loop_increase_more",
  INCREASE_LOW: "arrow_loop_increase",
  DECREASE_HIGH: "arrow_loop_decrease_most",
  DECREASE_MED: "arrow_loop_decrease_more",
  DECREASE_LOW: "arrow_loop_decrease",
} as const

/** components/sanity.lua: rate → RATE_SCALE */
export function rateScale(rate: number) {
  return (rate > .2 && RATE_SCALE.INCREASE_HIGH) ||
    (rate > .1 && RATE_SCALE.INCREASE_MED) ||
    (rate > .01 && RATE_SCALE.INCREASE_LOW) ||
    (rate < -.3 && RATE_SCALE.DECREASE_HIGH) ||
    (rate < -.1 && RATE_SCALE.DECREASE_MED) ||
    (rate < -.02 && RATE_SCALE.DECREASE_LOW) ||
    RATE_SCALE.NEUTRAL
}

const FRAMES: Record<string, number> = {
  frame: 23, transition_sanity: 11, transition_lunacy: 11,
  ghost_activate: 12, ghost_idle: 23, ghost_deactivate: 8,
}
const frameCount = (anim: string) => FRAMES[anim] ?? 1

export class SanityBadgeModel extends BadgeModel {
  // ---- components/sanity ----
  current = SANITY_MAX * 0.7
  penalty = 0
  mode: SanityMode = "insanity"
  sane = true
  /** sanity per second, real units (before SIM_SPEED) */
  rate = 0
  sleeping = false
  ghostDrain = false
  private sleepAccumulator = 0

  // ---- SanityBadge ----
  /** self.sanitymode – what the badge currently shows; lags the component by 6 frames. */
  badgeMode: SanityMode = "insanity"
  shownPercent = this.current / SANITY_MAX
  shownPenalty = 0
  private transitionAt: number | undefined
  circleframe2: AnimQueue = play(0, "frame")
  /** SpawnTransitionFX – removed on animover. */
  transitionFx: AnimQueue | undefined
  arrow = play(0, "neutral", true)
  ghost = false
  ghostAnim: AnimQueue | undefined

  get percent() { return this.current / SANITY_MAX }
  get percentWithPenalty() { return this.current / (SANITY_MAX - SANITY_MAX * this.penalty) }
  get arrowDir() { return this.arrow.steps[0].anim }
  get isInsane() { return this.mode === "insanity" && !this.sane }
  get isEnlightened() { return this.mode === "lunacy" && !this.sane }
  get transitioning() { return this.transitionAt !== undefined }

  // ---- world simulation ----
  protected simulateTick() {
    if (this.rate) this.doDelta(this.rate * SIM_SPEED * TICK_MS / 1000, true)
    if (this.sleeping) {
      this.sleepAccumulator += TICK_MS
      if (this.sleepAccumulator >= SLEEP_TICK_PERIOD * 1000 / SIM_SPEED) {
        this.sleepAccumulator = 0
        this.doDelta(SLEEP_SANITY_PER_TICK, true)
      }
    }
  }

  /** components/sanity:DoDelta → "sanitydelta" */
  doDelta(delta: number, overtime = false) {
    const oldpercent = this.percent
    this.current = Math.min(SANITY_MAX - SANITY_MAX * this.penalty, Math.max(0, this.current + delta))
    const percent = this.percent
    if (this.mode === "insanity") {
      if (this.sane && percent <= SANITY_BECOME_INSANE_THRESH) this.sane = false
      else if (!this.sane && percent >= SANITY_BECOME_SANE_THRESH) this.sane = true
    } else {
      if (this.sane && percent >= SANITY_BECOME_ENLIGHTENED_THRESH) this.sane = false
      else if (!this.sane && percent <= SANITY_LOSE_ENLIGHTENMENT_THRESH) this.sane = true
    }
    this.sanityDelta(oldpercent, percent, overtime)
  }

  setPenalty(penalty: number) {
    this.penalty = Math.max(0, Math.min(1, penalty))
    this.doDelta(0)
  }

  /** components/sanity:EnableLunacy → UpdateMode_Internal */
  setMode(mode: SanityMode) {
    if (this.mode === mode) return
    this.mode = mode
    this.doDelta(0)
  }

  // ---- StatusDisplays:SanityDelta / SetSanityPercent ----
  private sanityDelta(oldpercent: number, newpercent: number, overtime: boolean) {
    const oldpenalty = this.shownPenalty
    this.setPercent(newpercent, this.penalty)
    if (this.isInsane || this.isEnlightened) this.startWarning()
    else this.stopWarning()

    let green = false
    let red = false
    if (!overtime) {
      if (newpercent > oldpercent) green = true
      else if (newpercent < oldpercent) red = true
    }
    if (this.penalty > oldpenalty) red = true
    else if (this.penalty < oldpenalty) green = true
    if (red) this.pulseRed()
    else if (green) this.pulseGreen()
  }

  // ---- SanityBadge:SetPercent ----
  private setPercent(val: number, penalty: number) {
    this.shownPercent = val
    this.shownPenalty = penalty
    if (this.mode !== this.badgeMode) {
      if (this.transitionAt !== undefined) {
        this.transitionAt = undefined
        this.doTransition()
      }
      const anim = this.badgeMode !== "insanity" ? "transition_sanity" : "transition_lunacy"
      this.circleframe2 = push(play(this.time, anim), this.time, frameCount, "frame")
      this.transitionFx = play(this.time, anim)
      this.transitionAt = this.time + 6 * TICK_MS
    }
  }

  /** SanityBadge:DoTransition – swaps bg / tint / icon. */
  private doTransition() {
    this.badgeMode = this.mode
    this.transitionAt = undefined
  }

  // Lunacy flips the pulse colours: gaining sanity moves towards enlightenment.
  pulseGreen() { if (this.badgeMode === "lunacy") super.pulseRed(); else super.pulseGreen() }
  pulseRed() { if (this.badgeMode === "lunacy") super.pulseGreen(); else super.pulseRed() }

  // ---- SanityBadge:OnUpdate ----
  protected onUpdate() {
    let anim: string = RATE_SCALE.NEUTRAL
    if (this.sleeping) {
      // Special case for sleeping: at night, sanity will ping between .9999 and 1 of max
      if (this.percentWithPenalty < 1) {
        const rate = SLEEP_SANITY_PER_TICK / SLEEP_TICK_PERIOD
        const scale = rateScale(rate)
        anim = scale.startsWith("arrow_loop_increase") ? scale : RATE_SCALE.NEUTRAL
      }
    } else {
      const scale = rateScale(this.rate)
      if (scale.startsWith("arrow_loop_increase")) {
        if (this.percentWithPenalty < 1) anim = scale
      } else if (scale.startsWith("arrow_loop_decrease")) {
        if (this.percentWithPenalty > 0) anim = scale
      }
    }
    if (this.arrowDir !== anim) this.arrow = play(this.time, anim, true)

    const ghost = this.ghostDrain
    if (this.ghost !== ghost) {
      this.ghost = ghost
      this.ghostAnim = ghost
        ? push(play(this.time, "ghost_activate"), this.time, frameCount, "ghost_idle", true)
        : play(this.time, "ghost_deactivate")
    }
  }

  protected afterAdvance() {
    if (this.transitionAt !== undefined && this.time >= this.transitionAt) this.doTransition()
    if (this.transitionFx && resolve(this.transitionFx, this.time, frameCount).over) this.transitionFx = undefined
    // OnGhostDeactivated
    if (this.ghostAnim) {
      const state = resolve(this.ghostAnim, this.time, frameCount)
      if (state.anim === "ghost_deactivate" && state.over) this.ghostAnim = undefined
    }
  }
}
