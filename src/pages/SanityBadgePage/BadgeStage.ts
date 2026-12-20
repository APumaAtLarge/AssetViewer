import smallhash from "../../smallhash"
import { createBadgeCanvas, drawBadgeText, drawFrame, drawQueue, getAnimation, loadAnimationAssets, percentFrame, tintedAtlases, type Rgb } from "../badgeShared/kleiRuntime"
import { SANITY_MAX, type SanityBadgeModel } from "./sanityModel"

const ROOT = "/sanitybadge-assets"
const SANITY_TINT: Rgb = [232 / 255, 123 / 255, 15 / 255]
const LUNACY_TINT: Rgb = [191 / 255, 232 / 255, 240 / 255]
const BLACK: Rgb = [0, 0, 0]
const ICON = smallhash("icon")
const BG = smallhash("bg")
const FRAME_CIRCLE = smallhash("frame_circle")
const FRAME_LAYER = smallhash("frame")
const FX_LAYER = smallhash("FX")

async function loadAssets() {
  const assets = await loadAnimationAssets(ROOT, ["status_meter", "status_sanity", "sanity_arrow", "hunger_health_pulse"] as const)
  tintedAtlases(assets.status_meter, SANITY_TINT)
  tintedAtlases(assets.status_meter, LUNACY_TINT)
  tintedAtlases(assets.status_meter, BLACK)
  tintedAtlases(assets.hunger_health_pulse, [0, 1, 0])
  tintedAtlases(assets.hunger_health_pulse, [1, 0, 0])
  return assets
}

let assetPromise: ReturnType<typeof loadAssets> | undefined
export function loadBadgeAssets() {
  return assetPromise ??= loadAssets()
}

export function createBadgeStage(canvas: HTMLCanvasElement, assets: Awaited<ReturnType<typeof loadAssets>>) {
  const stage = createBadgeCanvas(canvas, 150)
  const { context } = stage
  const meter = assets.status_meter
  const sanity = assets.status_sanity
  // DoTransition: backing bg / circleframe icon overrides per mode.
  const insanityIcon = new Map([[ICON, { asset: sanity, symbol: ICON }]])
  const lunacyIcon = new Map([[ICON, { asset: sanity, symbol: smallhash("lunacy_icon") }]])
  const lunacyBg = new Map([[BG, { asset: sanity, symbol: smallhash("lunacy_bg") }]])
  // circleframe2: status_sanity with frame_circle borrowed from status_meter and the FX layer hidden.
  const frameCircle = new Map([[FRAME_CIRCLE, { asset: meter, symbol: FRAME_CIRCLE }]])
  const hideFx = new Set([FX_LAYER])
  const hideFrame = new Set([FRAME_LAYER])

  return {
    resize: stage.resize,
    render(model: SanityBadgeModel, focused: boolean) {
      const time = model.time
      const percent = model.shownPercent
      const lunacy = model.badgeMode === "lunacy"
      stage.begin()

      // Badge children: pulse, warning, backing, anim, anim_bonus, circleframe, underNumber, num
      if (model.pulse) drawQueue(context, assets.hunger_health_pulse, model.pulse.queue, time, { tint: model.pulse.color })
      if (model.warning) drawQueue(context, assets.hunger_health_pulse, model.warning.queue, time, { tint: model.warning.color })
      drawFrame(context, meter, getAnimation(meter, "bg"), 0, { overrides: lunacy ? lunacyBg : undefined })
      const level = getAnimation(meter, "anim")
      drawFrame(context, meter, level, percentFrame(level, 1 - percent), { tint: lunacy ? LUNACY_TINT : SANITY_TINT })
      const frame = getAnimation(meter, "frame")
      const frameIndex = percentFrame(frame, 1 - percent)
      drawFrame(context, meter, frame, frameIndex, { overrides: lunacy ? lunacyIcon : insanityIcon, hiddenLayers: hideFrame })

      // underNumber: topperanim, circleframe2, sanityarrow, ghostanim
      drawFrame(context, meter, level, percentFrame(level, 1 - model.shownPenalty), { tint: BLACK, scale: [1, -1] })
      const ring = drawQueue(context, sanity, model.circleframe2, time, { overrides: frameCircle, hiddenLayers: hideFx })
      const arrow = drawQueue(context, assets.sanity_arrow, model.arrow, time)
      if (model.ghostAnim) drawQueue(context, sanity, model.ghostAnim, time)

      if (focused) drawBadgeText(context, String(Math.ceil(percent * SANITY_MAX)), 3, 0)

      // SpawnTransitionFX adds a sibling widget at the badge position, so it draws above the badge.
      if (model.transitionFx) drawQueue(context, sanity, model.transitionFx, time, { hiddenLayers: hideFrame })

      canvas.dataset.percent = percent.toFixed(3)
      canvas.dataset.mode = model.badgeMode
      canvas.dataset.arrow = arrow
      canvas.dataset.ring = ring
      canvas.dataset.warning = model.warning ? "on" : "off"
    },
  }
}
