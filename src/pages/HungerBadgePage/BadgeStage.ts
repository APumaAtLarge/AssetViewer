import smallhash from "../../smallhash"
import { createBadgeCanvas, drawBadgeText, drawFrame, drawQueue, getAnimation, loadAnimationAssets, percentFrame, tintedAtlases, type Rgb } from "../badgeShared/kleiRuntime"
import { HUNGER_MAX, type HungerBadgeModel } from "./hungerModel"

const ROOT = "/hungerbadge-assets"
// HungerBadge tint passed to Badge._ctor: { 255/255, 204/255, 51/255, 1 }
const HUNGER_TINT: Rgb = [1, 204 / 255, 51 / 255]
const ICON = smallhash("icon")

async function loadAssets() {
  const assets = await loadAnimationAssets(ROOT, ["status_meter", "status_hunger", "sanity_arrow", "hunger_health_pulse"] as const, ["status_hunger"])
  tintedAtlases(assets.status_meter, HUNGER_TINT)
  tintedAtlases(assets.hunger_health_pulse, [0, 1, 0])
  tintedAtlases(assets.hunger_health_pulse, [1, 0, 0])
  return assets
}

let assetPromise: ReturnType<typeof loadAssets> | undefined
export function loadBadgeAssets() {
  return assetPromise ??= loadAssets()
}

export function createBadgeStage(canvas: HTMLCanvasElement, assets: Awaited<ReturnType<typeof loadAssets>>) {
  const stage = createBadgeCanvas(canvas, 100)
  const { context } = stage
  const iconOverride = new Map([[ICON, { asset: assets.status_hunger, symbol: ICON }]])

  return {
    resize: stage.resize,
    render(model: HungerBadgeModel, showNumber: boolean) {
      const time = model.time
      const percent = model.percent
      const meter = assets.status_meter
      stage.begin()

      // Child order in Badge: pulse, warning, backing, anim, anim_bonus, circleframe, underNumber(arrow), num.
      if (model.pulse) drawQueue(context, assets.hunger_health_pulse, model.pulse.queue, time, { tint: model.pulse.color })
      if (model.warning) drawQueue(context, assets.hunger_health_pulse, model.warning.queue, time, { tint: model.warning.color })

      drawFrame(context, meter, getAnimation(meter, "bg"), 0)
      const level = getAnimation(meter, "anim")
      drawFrame(context, meter, level, percentFrame(level, 1 - percent), { tint: HUNGER_TINT })
      // anim_bonus is hidden: SetPercent is never given a bonus value for hunger.
      const frame = getAnimation(meter, "frame")
      const frameIndex = percentFrame(frame, 1 - percent)
      drawFrame(context, meter, frame, frameIndex, { overrides: iconOverride })

      drawQueue(context, assets.sanity_arrow, model.arrow, time)
      if (showNumber) drawBadgeText(context, String(Math.ceil(percent * HUNGER_MAX)), 3, 0)

      canvas.dataset.percent = percent.toFixed(3)
      canvas.dataset.arrow = model.arrowDir
      canvas.dataset.frame = String(frameIndex)
      canvas.dataset.warning = model.warning ? "on" : "off"
    },
  }
}
