import smallhash from "../../smallhash"
import { parseAnimations, parseAtlas, parseBuild, type Animation, type Build, type BuildImage, type DecodedTexture } from "../GeneratingWorldPage/kleiAnimation"
import { fetchBuffer } from "../AnimatedHeadsPage/zip"
import { resolve } from "../badgeShared/animQueue"
import { getClockTime, type ClockPhase } from "./clockTimeline"
import type { CaveClock } from "./caveClock"

type AnimationAsset = {
  build: Build
  atlas: HTMLCanvasElement
  animations: Map<string, Animation>
}

type ClockAssets = {
  clock: AnimationAsset
  moon: AnimationAsset
  moonPhases: AnimationAsset
  caveRim: AnimationAsset
  face: HTMLCanvasElement
  rim: HTMLCanvasElement
  hand: HTMLCanvasElement
  wedges: HTMLCanvasElement[]
  caveWedges: HTMLCanvasElement[]
}

const ROOT = "/uiclock-assets"
const TRANSITIONS: Record<ClockPhase, string> = {
  day: "trans_night_day",
  dusk: "trans_day_dusk",
  night: "trans_dusk_night",
}

function textureCanvas(texture: DecodedTexture) {
  const canvas = document.createElement("canvas")
  canvas.width = texture.width
  canvas.height = texture.height
  canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(texture.pixels), texture.width, texture.height), 0, 0)
  return canvas
}

async function loadAnimationAsset(name: string, hasAnimation = true): Promise<AnimationAsset> {
  const [build, texture, animations] = await Promise.all([
    fetchBuffer(`${ROOT}/${name}/build.bin`).then(parseBuild),
    fetchBuffer(`${ROOT}/${name}/atlas-0.tex`).then(parseAtlas),
    hasAnimation ? fetchBuffer(`${ROOT}/${name}/anim.bin`).then(parseAnimations) : Promise.resolve([] as Animation[]),
  ])
  return { build, atlas: textureCanvas(texture), animations: new Map(animations.map(animation => [animation.name, animation])) }
}

async function loadAssets(): Promise<ClockAssets> {
  const [clock, moon, moonPhases, caveRim, texture, xmlResponse] = await Promise.all([
    loadAnimationAsset("clock_transitions"),
    loadAnimationAsset("moon_phases_clock"),
    loadAnimationAsset("moon_phases", false),
    loadAnimationAsset("cave_clock"),
    fetchBuffer(`${ROOT}/hud.tex`).then(parseAtlas),
    fetch(`${ROOT}/hud.xml`).then(response => {
      if (!response.ok) throw new Error("Could not load clock atlas")
      return response.text()
    }),
  ])
  const hud = textureCanvas(texture)
  const xml = new DOMParser().parseFromString(xmlResponse, "application/xml")
  const crop = (name: string) => {
    const element = Array.from(xml.querySelectorAll("Element")).find(item => item.getAttribute("name") === name)
    if (!element) throw new Error(`Missing clock texture: ${name}`)
    const x = Math.floor(Number(element.getAttribute("u1")) * hud.width)
    const y = Math.floor((1 - Number(element.getAttribute("v2"))) * hud.height)
    const right = Math.ceil(Number(element.getAttribute("u2")) * hud.width)
    const bottom = Math.ceil((1 - Number(element.getAttribute("v1"))) * hud.height)
    const canvas = document.createElement("canvas")
    canvas.width = right - x
    canvas.height = bottom - y
    canvas.getContext("2d")!.drawImage(hud, x, y, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height)
    return canvas
  }
  const wedge = crop("clock_wedge.tex")
  // OnClockSegsChanged: 10 day + 4 dusk wedges, every other one darkened by DARKEN_PERCENT.
  const tintWedges = (day: number[], dusk: number[]) => Array.from({ length: 14 }, (_, index) => {
    const canvas = document.createElement("canvas")
    canvas.width = wedge.width
    canvas.height = wedge.height
    const context = canvas.getContext("2d")!
    context.drawImage(wedge, 0, 0)
    const image = context.getImageData(0, 0, canvas.width, canvas.height)
    const color = index < 10 ? day : dusk
    const darken = index % 2 === 0 ? .75 : 1
    for (let pixel = 0; pixel < image.data.length; pixel += 4) {
      for (let channel = 0; channel < 3; channel++) image.data[pixel + channel] *= color[channel] / 255 * darken
    }
    context.putImageData(image, 0, 0)
    return canvas
  })
  const wedges = tintWedges([254, 212, 86], [165, 91, 82])
  // CAVE_DAY_COLOUR / CAVE_DUSK_COLOUR
  const caveWedges = tintWedges([174, 195, 108], [113, 127, 108])
  return { clock, moon, moonPhases, caveRim, face: crop("clock_NIGHT.tex"), rim: crop("clock_rim.tex"), hand: crop("clock_hand.tex"), wedges, caveWedges }
}

let assetPromise: Promise<ClockAssets> | undefined
export function loadClockAssets() {
  return assetPromise ??= loadAssets()
}

function findImage(build: Build, hash: number, frame: number) {
  const images = build.symbols.get(hash)
  return images?.find(image => image.index <= frame && image.index + image.duration > frame && image.vertexCount > 0)
    // cave_clock's "close" asks for frame 0 of a symbol exported from frame 1.
    ?? images?.find(image => image.vertexCount > 0 && image.index >= frame)
}

function drawBuildImage(context: CanvasRenderingContext2D, asset: AnimationAsset, image: BuildImage) {
  context.drawImage(asset.atlas,
    image.bbx / image.canvasWidth * asset.atlas.width,
    image.bby / image.canvasHeight * asset.atlas.height,
    image.width / image.canvasWidth * asset.atlas.width,
    image.height / image.canvasHeight * asset.atlas.height,
    image.x - image.width / 2, image.y - image.height / 2, image.width, image.height,
  )
}

function drawAnimation(context: CanvasRenderingContext2D, asset: AnimationAsset, animation: Animation, frame: number, moonOverride?: AnimationAsset) {
  for (const element of animation.frames[frame].elements) {
    const isMoon = moonOverride && element.imghash === smallhash("swap_moon")
    const source = isMoon ? moonOverride : asset
    const image = findImage(source.build, isMoon ? smallhash("moon_full") : element.imghash, isMoon ? 0 : element.imgindex)
    if (!image) continue
    context.save()
    context.transform(...element.matrix)
    drawBuildImage(context, source, image)
    context.restore()
  }
}

function animationAt(asset: AnimationAsset, first: string | undefined, idle: string, elapsed: number) {
  const transition = first ? asset.animations.get(first) : undefined
  const duration = transition ? transition.frames.length / transition.framerate * 1000 : 0
  if (transition && elapsed < duration) {
    return { animation: transition, frame: Math.min(transition.frames.length - 1, Math.floor(elapsed * transition.framerate / 1000)) }
  }
  const animation = asset.animations.get(idle)!
  return { animation, frame: Math.floor((elapsed - duration) * animation.framerate / 1000) % animation.frames.length }
}

export function createClockStage(canvas: HTMLCanvasElement, assets: ClockAssets) {
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Canvas rendering is unavailable")
  let width = 1
  let height = 1
  const centeredImage = (image: HTMLCanvasElement, scale: number) => {
    context.drawImage(image, -image.width * scale / 2, -image.height * scale / 2, image.width * scale, image.height * scale)
  }
  const drawWedges = (wedges: HTMLCanvasElement[]) => wedges.forEach((wedge, index) => {
    context.save()
    context.rotate(index * Math.PI / 8)
    context.drawImage(wedge, 0, -wedge.height * .4, wedge.width * .4, wedge.height * .4)
    context.restore()
  })
  return {
    resize(nextWidth: number, nextHeight: number) {
      width = Math.max(1, nextWidth)
      height = Math.max(1, nextHeight)
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
    },
    /** `cave` switches to the cave layout (no moon / transitions, animated rim, scaled hand). */
    render(elapsed: number, showSurvived: boolean, cave?: CaveClock) {
      const time = getClockTime(elapsed)
      const pixelRatio = canvas.width / width
      const scale = Math.min(width / 260, height / 220)
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.setTransform(pixelRatio * scale, 0, 0, pixelRatio * scale, canvas.width / 2 + 20 * pixelRatio * scale, canvas.height / 2)

      let clockName = "none"
      if (cave) {
        // Cave child order: face, wedges, rim (cave_clock anim), hands, text.
        cave.update(elapsed)
        centeredImage(assets.face, .5)
        drawWedges(assets.caveWedges)
        const frames = (name: string) => assets.caveRim.animations.get(name)?.frames.length ?? 1
        const rim = resolve(cave.rim, elapsed, frames)
        drawAnimation(context, assets.caveRim, assets.caveRim.animations.get(rim.anim)!, rim.frame)
        clockName = rim.anim
        if (cave.handVisible) {
          context.save()
          context.rotate(time.rotation * Math.PI / 180)
          context.scale(cave.handScale[0], cave.handScale[1])
          centeredImage(assets.hand, .5)
          context.restore()
        }
      } else {
        // Child order in UIClock: moon, clock animation, face, wedges, rim, hands, text.
        if (time.phase === "night") {
          const moon = animationAt(assets.moon, "trans_out", "idle", time.phaseElapsed)
          drawAnimation(context, assets.moon, moon.animation, moon.frame, assets.moonPhases)
        } else if (time.phase === "day" && time.phaseStep > 0) {
          const moonIn = assets.moon.animations.get("trans_in")!
          const frame = Math.floor(time.phaseElapsed * moonIn.framerate / 1000)
          if (frame < moonIn.frames.length) drawAnimation(context, assets.moon, moonIn, frame, assets.moonPhases)
        }

        let clock = animationAt(assets.clock, time.phaseStep ? TRANSITIONS[time.phase] : undefined, `idle_${time.phase}`, time.phaseElapsed)
        const pulseElapsed = time.phaseElapsed % 1000
        const pulse = assets.clock.animations.get("pulse_day")!
        // Preserve the complete night-to-day transition before allowing day pulses.
        if (time.phase === "day" && time.phaseElapsed >= 1000 && clock.animation.name === "idle_day" && pulseElapsed < pulse.frames.length / pulse.framerate * 1000) {
          clock = { animation: pulse, frame: Math.floor(pulseElapsed * pulse.framerate / 1000) }
        }
        drawAnimation(context, assets.clock, clock.animation, clock.frame)
        clockName = clock.animation.name
        centeredImage(assets.face, .5)
        drawWedges(assets.wedges)
        // Account for the rim's transparent padding so it covers the wedges and dusk face.
        centeredImage(assets.rim, 0.512)
        context.save()
        context.rotate(time.rotation * Math.PI / 180)
        centeredImage(assets.hand, .5)
        context.restore()
      }

      context.fillStyle = "#ece4ce"
      context.textAlign = "center"
      context.textBaseline = "middle"
      context.shadowColor = "#17140f"
      context.shadowBlur = 2
      if (showSurvived) {
        context.font = "12px Georgia, serif"
        context.fillText("Survived", 5, -10)
        context.font = "20px Georgia, serif"
        context.fillText(`${time.day} ${time.day === 1 ? "Day" : "Days"}`, 5, 10)
      } else {
        context.font = "25px Georgia, serif"
        context.fillText(`Day ${time.day}`, 5, 0)
      }
      context.shadowBlur = 0
      canvas.dataset.phase = time.phase
      canvas.dataset.animation = clockName
      canvas.dataset.moon = !cave && time.phase === "night" ? "visible" : "hidden"
      canvas.dataset.cave = cave ? String(cave.open) : "no"
      canvas.dataset.rotation = time.rotation.toFixed(2)
      canvas.dataset.elapsed = elapsed.toFixed(0)
      canvas.dataset.day = String(time.day)
    },
  }
}
