// Shared canvas runtime for the DST status badges: loads Klei anim/build/atlas files and
// draws frames with the AnimState features the badge widgets use.
import { parseAnimations, parseAtlas, parseBuild, type Animation, type Build, type BuildImage, type DecodedTexture } from "../GeneratingWorldPage/kleiAnimation"
import { fetchBuffer } from "../AnimatedHeadsPage/zip"
import { resolve, type AnimQueue } from "./animQueue"

export type Rgb = [number, number, number]
export type AnimationAsset = {
  build: Build
  atlases: HTMLCanvasElement[]
  animations: Map<string, Animation>
  tinted: Map<string, HTMLCanvasElement[]>
}

function textureCanvas(texture: DecodedTexture) {
  const canvas = document.createElement("canvas")
  canvas.width = texture.width
  canvas.height = texture.height
  canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(texture.pixels), texture.width, texture.height), 0, 0)
  return canvas
}

/** AnimState:SetMultColour equivalent, baked into (cached) copies of the atlases. */
export function tintedAtlases(asset: AnimationAsset, color: Rgb) {
  const key = color.join(",")
  let atlases = asset.tinted.get(key)
  if (atlases) return atlases
  atlases = asset.atlases.map(source => {
    const canvas = document.createElement("canvas")
    canvas.width = source.width
    canvas.height = source.height
    const context = canvas.getContext("2d")!
    context.drawImage(source, 0, 0)
    const image = context.getImageData(0, 0, canvas.width, canvas.height)
    for (let pixel = 0; pixel < image.data.length; pixel += 4) {
      for (let channel = 0; channel < 3; channel++) image.data[pixel + channel] *= color[channel]
    }
    context.putImageData(image, 0, 0)
    return canvas
  })
  asset.tinted.set(key, atlases)
  return atlases
}

/** Loads `${root}/${name}/build.bin`, every atlas it references and (optionally) anim.bin. */
export async function loadAnimationAsset(root: string, name: string, hasAnimation = true): Promise<AnimationAsset> {
  const [build, animations] = await Promise.all([
    fetchBuffer(`${root}/${name}/build.bin`).then(parseBuild),
    hasAnimation ? fetchBuffer(`${root}/${name}/anim.bin`).then(parseAnimations) : Promise.resolve([] as Animation[]),
  ])
  const atlases = await Promise.all(build.atlasNames.map(atlas => fetchBuffer(`${root}/${name}/${atlas}`).then(parseAtlas).then(textureCanvas)))
  return { build, atlases, animations: new Map(animations.map(animation => [animation.name, animation])), tinted: new Map() }
}

export async function loadAnimationAssets<Name extends string>(root: string, names: readonly Name[], withoutAnimation: readonly string[] = []) {
  const loaded = await Promise.all(names.map(name => loadAnimationAsset(root, name, !withoutAnimation.includes(name))))
  return Object.fromEntries(names.map((name, index) => [name, loaded[index]])) as Record<Name, AnimationAsset>
}

function findImage(build: Build, hash: number, frame: number) {
  const images = build.symbols.get(hash)
  return images?.find(image => image.index <= frame && image.index + image.duration > frame && image.vertexCount > 0)
    // Builds only export the frames they have; fall back to the last one at or before the index.
    ?? images?.filter(image => image.index <= frame && image.vertexCount > 0).at(-1)
}

function drawBuildImage(context: CanvasRenderingContext2D, atlases: HTMLCanvasElement[], image: BuildImage) {
  const atlas = atlases[image.sampler] ?? atlases[0]
  context.drawImage(atlas,
    image.bbx / image.canvasWidth * atlas.width,
    image.bby / image.canvasHeight * atlas.height,
    image.width / image.canvasWidth * atlas.width,
    image.height / image.canvasHeight * atlas.height,
    image.x - image.width / 2, image.y - image.height / 2, image.width, image.height,
  )
}

export type SymbolOverride = { asset: AnimationAsset, symbol: number }
export type DrawOptions = {
  /** AnimState:SetMultColour (rgb) */
  tint?: Rgb
  /** AnimState:SetMultColour (alpha) */
  alpha?: number
  /** AnimState:OverrideSymbol(symbol, build, newsymbol), keyed by the original symbol hash */
  overrides?: Map<number, SymbolOverride>
  /** AnimState:Hide(layer) */
  hiddenLayers?: Set<number>
  /** AnimState:SetSymbolMultColour */
  symbolTints?: Map<number, Rgb>
  /** Widget:SetScale */
  scale?: [number, number]
}

export function getAnimation(asset: AnimationAsset, name: string) {
  const animation = asset.animations.get(name)
  if (!animation) throw new Error(`Missing animation: ${name}`)
  return animation
}

export function drawFrame(context: CanvasRenderingContext2D, asset: AnimationAsset, animation: Animation, frame: number, options: DrawOptions = {}) {
  context.save()
  if (options.scale) context.scale(...options.scale)
  if (options.alpha !== undefined) context.globalAlpha = options.alpha
  for (const element of animation.frames[frame].elements) {
    if (options.hiddenLayers?.has(element.layerhash)) continue
    const override = options.overrides?.get(element.imghash)
    const source = override?.asset ?? asset
    const image = findImage(source.build, override?.symbol ?? element.imghash, element.imgindex)
    if (!image) continue
    const tint = options.symbolTints?.get(element.imghash) ?? options.tint
    context.save()
    context.transform(...element.matrix)
    drawBuildImage(context, tint ? tintedAtlases(source, tint) : source.atlases, image)
    context.restore()
  }
  context.restore()
}

/** Draws the current frame of an AnimQueue and returns the animation being shown. */
export function drawQueue(context: CanvasRenderingContext2D, asset: AnimationAsset, queue: AnimQueue, time: number, options?: DrawOptions) {
  const frames = (name: string) => asset.animations.get(name)?.frames.length ?? 1
  const state = resolve(queue, time, frames)
  drawFrame(context, asset, getAnimation(asset, state.anim), state.frame, options)
  return state.anim
}

/** AnimState:SetPercent – picks a frame from a normalised position in the animation. */
export function percentFrame(animation: Animation, percent: number) {
  return Math.max(0, Math.min(animation.frames.length - 1, Math.floor(percent * animation.frames.length)))
}

/** Badge.num / Text(BODYTEXTFONT, 33) */
export function drawBadgeText(context: CanvasRenderingContext2D, value: string, x: number, y: number, scale = 1, color = "#ffffff") {
  context.save()
  context.fillStyle = color
  context.textAlign = "center"
  context.textBaseline = "middle"
  context.shadowColor = "#000000"
  context.shadowBlur = 3
  context.font = `${33 * scale}px Georgia, serif`
  context.fillText(value, x, y)
  context.restore()
}

/** Canvas sizing + a centred badge coordinate space `units` wide. */
export function createBadgeCanvas(canvas: HTMLCanvasElement, units: number) {
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Canvas rendering is unavailable")
  let width = 1
  let height = 1
  return {
    context,
    resize(nextWidth: number, nextHeight: number) {
      width = Math.max(1, nextWidth)
      height = Math.max(1, nextHeight)
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
    },
    begin() {
      const pixelRatio = canvas.width / width
      const scale = Math.min(width, height) / units
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.setTransform(pixelRatio * scale, 0, 0, pixelRatio * scale, canvas.width / 2, canvas.height / 2)
    },
  }
}
