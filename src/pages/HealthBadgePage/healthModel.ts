// Web port of widgets/healthbadge.lua (+ Badge base and the StatusDisplays health glue).
// Time is "badge time" in ms; it stops while the server is paused because HealthBadge is
// created with dont_update_while_paused = true and its children don't AnimateWhilePaused.

import { isCurrent, play, push, resolve, type AnimQueue } from "../badgeShared/animQueue"
import { BadgeModel, TICK_MS } from "../badgeShared/badgeModel"

export const HEALTH_MAX = 150
export const MAXIMUM_HEALTH_PENALTY = 0.75
export const WARNING_PERCENT = 0.33
export const SHIELD_MAX = 100 // components/wx78_shield.lua defaults
export const SHIELD_PENETRATION = 15

// Frame counts from the exported anim.bin files (used for animover-style events).
const FRAMES: Record<string, number> = {
  pulse: 24,
  effigy_activate: 11, effigy_idle: 3, effigy_deactivate: 18,
  buff_none: 2, buff_activate: 11, buff_idle: 2, buff_deactivate: 8,
  full: 40, half: 30, full_pulse: 20, half_pulse: 20,
  full_to_half: 11, half_to_full: 8, empty_to_full: 13, empty_to_half: 9, full_to_empty: 17, half_to_empty: 13,
}
export const frameCount = (anim: string) => FRAMES[anim] ?? 1

export const DOWN_CONDITIONS = ["freezing", "overheating", "fire", "lunarburn", "starving", "acid", "corrosive"] as const
export const UP_CONDITIONS = ["sleephealing", "hot", "smallhot", "regenequip", "wintersfeastbuff"] as const
export type Condition = typeof DOWN_CONDITIONS[number] | typeof UP_CONDITIONS[number] | "heatresistant"

// Demo rates in health per second – accelerated so the effects are visible.
export const DAMAGE_RATES: Record<typeof DOWN_CONDITIONS[number], number> = {
  freezing: 1.25, overheating: 1.25, fire: 3, lunarburn: 2, starving: 1, acid: 1, corrosive: 1,
}
export const HEAL_RATES: Record<typeof UP_CONDITIONS[number], number> = {
  sleephealing: 2, hot: 5, smallhot: 1.5, regenequip: 1, wintersfeastbuff: 1,
}

export const BUFFS = ["slowregen", "fastregen", "attack", "speed", "shield", "retaliation", "revive"] as const
export type Buff = typeof BUFFS[number]
export type EffigyType = "effigy" | "grave"

export class HealthBadgeModel extends BadgeModel {
  current = HEALTH_MAX * 0.6
  penalty = 0
  conditions = new Set<Condition>()
  private healAccumulator = 0

  arrow = play(0, "neutral", true)

  // effigyanim / gravestoneeffigyanim
  effigy: Record<EffigyType, AnimQueue | undefined> = { effigy: undefined, grave: undefined }
  effigyActive: EffigyType | undefined
  // bufficon
  buff: AnimQueue = play(0, "buff_none")
  buffSymbol: Buff | 0 = 0
  private shownBuffSymbol: Buff | undefined
  // acidsizzling (random SetTime offset)
  acidStart = 0

  // WX-78 shield
  wxShield = false
  shield = 0
  canShieldCharge = false
  flicker: AnimQueue | undefined
  private flickerHideOnOver = false
  private overPenetration = false

  get percent() { return this.current / HEALTH_MAX }
  get maxWithPenalty() { return HEALTH_MAX * (1 - this.penalty) }
  get isHurt() { return this.current < this.maxWithPenalty }
  get shieldPercent() { return this.shield / SHIELD_MAX }
  get arrowDir() { return this.arrow.steps[0].anim }
  /** buff_icon override symbol currently drawn (stays set during buff_deactivate). */
  get buffIconSymbol() { return this.shownBuffSymbol }

  protected afterAdvance() {
    // OnEffigyDeactivated: hide once effigy_deactivate finishes
    for (const type of ["effigy", "grave"] as const) {
      const queue = this.effigy[type]
      if (queue && resolve(queue, this.time, frameCount).anim === "effigy_deactivate" && resolve(queue, this.time, frameCount).over) this.effigy[type] = undefined
    }
    if (this.flicker && this.flickerHideOnOver && resolve(this.flicker, this.time, frameCount).over) {
      this.flicker = undefined
      this.flickerHideOnOver = false
    }
  }

  has(condition: Condition) { return this.conditions.has(condition) }

  // ---- world simulation (stands in for components/health on the server) ----
  protected simulateTick() {
    let damage = 0
    for (const condition of DOWN_CONDITIONS) {
      if (!this.has(condition)) continue
      damage += condition === "overheating" && this.has("heatresistant") ? DAMAGE_RATES.overheating / 2 : DAMAGE_RATES[condition]
    }
    if (damage) this.healthDelta(-damage * TICK_MS / 1000, true)

    // Regen sources heal in periodic chunks, like the DoPeriodicTask based healers.
    let heal = 0
    for (const condition of UP_CONDITIONS) if (this.has(condition)) heal += HEAL_RATES[condition]
    if (this.buffSymbol === "slowregen") heal += 0.5
    if (this.buffSymbol === "fastregen") heal += 2
    this.healAccumulator += heal * TICK_MS / 1000
    if (this.tick % 30 === 0 && this.healAccumulator > 0) {
      const amount = this.healAccumulator
      this.healAccumulator = 0
      if (this.isHurt) this.healthDelta(amount, true)
    }
    if (this.wxShield && this.canShieldCharge && this.shield < SHIELD_MAX && this.tick % 15 === 0) this.setShield(this.shield + 2)
  }

  /** components/health:DoDelta → "healthdelta" → StatusDisplays:HealthDelta */
  healthDelta(amount: number, overtime: boolean) {
    const oldpercent = this.percent
    this.current = Math.min(this.maxWithPenalty, Math.max(0, this.current + amount))
    this.onHealthDelta(oldpercent, overtime, this.penalty)
  }

  setPenalty(penalty: number) {
    const oldpenalty = this.penalty
    const oldpercent = this.percent
    this.penalty = Math.min(MAXIMUM_HEALTH_PENALTY, Math.max(0, penalty))
    this.current = Math.min(this.current, this.maxWithPenalty)
    this.onHealthDelta(oldpercent, false, oldpenalty)
  }

  private onHealthDelta(oldpercent: number, overtime: boolean, oldpenalty: number) {
    const newpercent = this.percent
    // StatusDisplays:SetHealthPercent
    if (newpercent <= WARNING_PERCENT) this.startWarning()
    else this.stopWarning()
    // health penalty pulse takes priority
    if (oldpenalty > this.penalty) this.pulseGreen()
    else if (oldpenalty < this.penalty) this.pulseRed()
    else if (overtime) {
      // Ignore red pulse and green pulse sound for healthdelta overtime
      if (newpercent > oldpercent) this.pulseGreen()
    } else if (newpercent > oldpercent) this.pulseGreen()
    else if (newpercent < oldpercent) this.pulseRed()
  }

  // ---- HealthBadge:OnUpdate ----
  protected onUpdate() {
    let down: string | undefined
    if (this.has("freezing") || this.has("fire") || this.has("lunarburn") || this.has("starving") || this.has("acid") || this.has("corrosive")) {
      down = "_most"
    } else if (this.has("overheating")) {
      down = this.has("heatresistant") ? "_more" : "_most"
    }

    // Show the up-arrow when we're sleeping (but not in a straw roll: that doesn't heal us)
    const up = down === undefined &&
      (this.has("sleephealing") || this.has("hot") || this.has("smallhot") || this.has("regenequip") || this.has("wintersfeastbuff")) &&
      this.isHurt

    const anim =
      (down !== undefined && `arrow_loop_decrease${down}`) ||
      (!up && "neutral") ||
      (this.has("hot") && "arrow_loop_increase_most") ||
      "arrow_loop_increase"

    if (this.arrowDir !== anim) this.arrow = play(this.time, anim, true)
  }

  // ---- effigy ----
  showEffigy(type: EffigyType) {
    const queue = this.effigy[type]
    const shown = queue !== undefined
    if (!shown) this.effigy[type] = push(play(this.time, "effigy_activate"), this.time, frameCount, "effigy_idle")
    this.effigyActive = type
  }
  hideEffigy(type: EffigyType) {
    this.effigyActive = undefined
    if (this.effigy[type]) this.effigy[type] = play(this.time, "effigy_deactivate")
  }

  // ---- HealthBadge:ShowBuff ----
  showBuff(symbol: Buff | 0) {
    if (symbol === 0) {
      if (this.buffSymbol !== 0) this.buff = push(play(this.time, "buff_deactivate"), this.time, frameCount, "buff_none")
    } else if (symbol !== this.buffSymbol) {
      this.shownBuffSymbol = symbol
      this.buff = push(play(this.time, "buff_activate"), this.time, frameCount, "buff_idle")
    }
    this.buffSymbol = symbol
  }

  setAcid(on: boolean) {
    if (on && !this.has("acid")) this.acidStart = this.time - Math.random() * 1000
    if (on) this.conditions.add("acid")
    else this.conditions.delete("acid")
  }

  // ---- WX-78 shield ----
  addWxShield() { this.wxShield = true }

  private idleAnim() {
    const anim = this.overPenetration ? "full" : "half"
    return this.canShieldCharge ? anim : `${anim}_pulse`
  }

  setCanShieldCharge(value: boolean) {
    const old = this.canShieldCharge
    this.canShieldCharge = value
    if (value === old || !this.flicker) return
    if (isCurrent(this.flicker, this.time, frameCount, "full") || isCurrent(this.flicker, this.time, frameCount, "half")) {
      this.flicker = play(this.time, this.idleAnim(), true)
    } else {
      this.flicker = push(this.flicker, this.time, frameCount, this.idleAnim(), true)
    }
  }

  setShield(value: number) {
    const oldcurrent = this.shield
    const current = Math.min(SHIELD_MAX, Math.max(0, value))
    this.shield = current
    this.overPenetration = current >= SHIELD_PENETRATION
    if (oldcurrent === current) return
    const transition = (anim: string, idle: boolean) => {
      this.flickerHideOnOver = !idle
      this.flicker = play(this.time, anim)
      if (idle) this.flicker = push(this.flicker, this.time, frameCount, this.idleAnim(), true)
    }
    if (current >= SHIELD_PENETRATION) {
      if (oldcurrent <= 0) transition("empty_to_full", true)
      else if (oldcurrent < SHIELD_PENETRATION) transition("half_to_full", true)
    } else {
      const wasOver = oldcurrent >= SHIELD_PENETRATION
      if (current === 0 && wasOver) transition("full_to_empty", false)
      else if (current > 0 && wasOver) transition("full_to_half", true)
      else if (current === 0 && !wasOver) transition("half_to_empty", false)
      else if (current > 0 && oldcurrent <= 0) transition("empty_to_half", true)
    }
  }
}
