import smallhash from "../../smallhash"
import { play } from "../badgeShared/animQueue"
import { createBadgeCanvas, drawBadgeText, drawFrame, drawQueue, getAnimation, loadAnimationAssets, percentFrame, tintedAtlases, type Rgb } from "../badgeShared/kleiRuntime"
import { HEALTH_MAX, SHIELD_MAX, type HealthBadgeModel } from "./healthModel"

const ASSET_NAMES = ["status_meter", "status_health", "status_abigail", "status_wendy_gravestone", "status_meter_wx_shield", "sanity_arrow", "hunger_health_pulse", "inventory_fx_acidsizzle"] as const
type BadgeAssets = Awaited<ReturnType<typeof loadAssets>>

const ROOT = "/healthbadge-assets"
const HEALTHBADGE_TINT: Rgb = [174 / 255, 21 / 255, 21 / 255]
const WX_SHIELD_COLOUR: Rgb = [243 / 255, 187 / 255, 6 / 255]
const ACID_COLOUR: Rgb = [.65, .62, .17]
const BLACK: Rgb = [0, 0, 0]
const ICON = smallhash("icon")
const FRAME_LAYER = smallhash("frame")
const BUFF_ICON = smallhash("buff_icon")
const SHIELD_SYMBOLS = new Map([[smallhash("border_art"), WX_SHIELD_COLOUR], [smallhash("hex_art"), WX_SHIELD_COLOUR]])

async function loadAssets() {
  const assets = await loadAnimationAssets(ROOT, ASSET_NAMES)
  tintedAtlases(assets.status_meter, HEALTHBADGE_TINT)
  tintedAtlases(assets.status_meter, BLACK)
  tintedAtlases(assets.hunger_health_pulse, [0, 1, 0])
  tintedAtlases(assets.hunger_health_pulse, [1, 0, 0])
  return assets
}

let assetPromise: ReturnType<typeof loadAssets> | undefined
export function loadBadgeAssets() {
  return assetPromise ??= loadAssets()
}

export function createBadgeStage(canvas: HTMLCanvasElement, assets: BadgeAssets) {
  const stage = createBadgeCanvas(canvas, 130)
  const { context } = stage
  const iconOverride = new Map([[ICON, { asset: assets.status_health, symbol: ICON }]])
  const hideFrame = new Set([FRAME_LAYER])
  // circleframe2 plays "frame" once (not looping) and holds its final frame.
  const circleframe2 = play(0, "frame")

  return {
    resize: stage.resize,
    render(model: HealthBadgeModel, focused: boolean) {
      const time = model.time
      const percent = model.percent
      const meter = assets.status_meter
      stage.begin()

      // Badge children: pulse, warning, backing, anim, anim_bonus, circleframe(+wxshieldanim), underNumber, num
      if (model.pulse) drawQueue(context, assets.hunger_health_pulse, model.pulse.queue, time, { tint: model.pulse.color })
      if (model.warning) drawQueue(context, assets.hunger_health_pulse, model.warning.queue, time, { tint: model.warning.color })
      drawFrame(context, meter, getAnimation(meter, "bg"), 0)
      const level = getAnimation(meter, "anim")
      drawFrame(context, meter, level, percentFrame(level, 1 - percent), { tint: HEALTHBADGE_TINT })
      const frame = getAnimation(meter, "frame")
      const frameIndex = percentFrame(frame, 1 - percent)
      // circleframe: Hide("frame") leaves only the heart icon; the ring is redrawn by circleframe2.
      drawFrame(context, meter, frame, frameIndex, { overrides: iconOverride, hiddenLayers: hideFrame })
      if (model.wxShield) drawFrame(context, meter, level, percentFrame(level, 1 - model.shieldPercent), { tint: WX_SHIELD_COLOUR, alpha: .5 })

      // underNumber: topperanim, circleframe2, sanityarrow, effigyanim, gravestoneeffigyanim, bufficon, acidsizzling
      drawFrame(context, meter, level, percentFrame(level, 1 - model.penalty), { tint: BLACK, scale: [1, -1] })
      drawQueue(context, meter, circleframe2, time)
      const arrow = drawQueue(context, assets.sanity_arrow, model.arrow, time)
      if (model.effigy.effigy) drawQueue(context, assets.status_health, model.effigy.effigy, time)
      if (model.effigy.grave) drawQueue(context, assets.status_wendy_gravestone, model.effigy.grave, time)
      const buffSymbol = model.buffIconSymbol
      drawQueue(context, assets.status_abigail, model.buff, time, {
        scale: [-1, 1],
        overrides: buffSymbol ? new Map([[BUFF_ICON, { asset: assets.status_abigail, symbol: smallhash(`ghostlyelixir_${buffSymbol}_buff`) }]]) : undefined,
      })
      if (model.has("acid")) {
        drawQueue(context, assets.inventory_fx_acidsizzle, play(model.acidStart, "idle", true), time, { tint: ACID_COLOUR, alpha: .8, scale: [.2, .2] })
      }

      // num / wxshieldanimnum (HealthBadge:UpdateNums). Lua +y is up, canvas +y is down.
      const shielded = model.wxShield && model.shieldPercent > 0
      if (focused) drawBadgeText(context, String(Math.ceil(percent * HEALTH_MAX)), 3, shielded ? -10 : 0, shielded ? .8 : 1)
      // AddWxShield appends wxshieldanimflicker and wxshieldanimnum after num.
      if (model.flicker) drawQueue(context, assets.status_meter_wx_shield, model.flicker, time, { symbolTints: SHIELD_SYMBOLS })
      if (focused && shielded) drawBadgeText(context, String(Math.ceil(model.shieldPercent * SHIELD_MAX)), 3, 10, .8, "rgba(243, 187, 6, .5)")

      canvas.dataset.percent = percent.toFixed(3)
      canvas.dataset.arrow = arrow
      canvas.dataset.frame = String(frameIndex)
      canvas.dataset.warning = model.warning ? "on" : "off"
    },
  }
}
