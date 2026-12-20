import { parseAnimations, parseAtlas, parseBuild } from "../GeneratingWorldPage/kleiAnimation"
import type { AvatarSource } from "./AvatarCanvasStage"
import { fetchBuffer, readZipEntry } from "./zip"

const ANIMATION_URL = new URL("../../../data/DST/data/anim/player_idles_ui.zip", import.meta.url).href
const DYNAMIC_BUILDS_URL = new URL("../../../data/DST/data/databundles/anim_dynamic.zip", import.meta.url).href

export const CHARACTERS = [
  ["wilson", "威尔逊", new URL("../../../data/DST/data/anim/wilson.zip", import.meta.url).href],
  ["willow", "薇洛", new URL("../../../data/DST/data/anim/willow.zip", import.meta.url).href],
  ["wolfgang", "沃尔夫冈", new URL("../../../data/DST/data/anim/wolfgang.zip", import.meta.url).href],
  ["wendy", "温蒂", new URL("../../../data/DST/data/anim/wendy.zip", import.meta.url).href],
  ["wx78", "WX-78", new URL("../../../data/DST/data/anim/wx78.zip", import.meta.url).href],
  ["wickerbottom", "薇克巴顿", new URL("../../../data/DST/data/anim/wickerbottom.zip", import.meta.url).href],
  ["woodie", "伍迪", new URL("../../../data/DST/data/anim/woodie.zip", import.meta.url).href],
  ["wes", "韦斯", new URL("../../../data/DST/data/anim/wes.zip", import.meta.url).href],
  ["waxwell", "麦斯威尔", new URL("../../../data/DST/data/anim/waxwell.zip", import.meta.url).href],
  ["wathgrithr", "薇格弗德", new URL("../../../data/DST/data/anim/wathgrithr.zip", import.meta.url).href],
  ["webber", "韦伯", new URL("../../../data/DST/data/anim/webber.zip", import.meta.url).href],
  ["winona", "薇诺娜", new URL("../../../data/DST/data/anim/winona.zip", import.meta.url).href],
] as const

export const DYNAMIC_CHARACTERS = [
  ["warly", "沃利"], ["walter", "沃尔特"],
  ["wortox", "沃拓克斯"], ["wormwood", "沃姆伍德"], ["wurt", "沃特"], ["wanda", "旺达"],
] as const

export async function loadAnimation() {
  const archive = await fetchBuffer(ANIMATION_URL)
  const animations = parseAnimations(await readZipEntry(archive, "anim.bin"))
  const animation = animations.find(item => item.name === "idle_loop_ui")
  if (!animation) throw new Error("player_idles_ui.zip 中不存在 idle_loop_ui")
  return animation
}

export async function loadCharacter(id: string, name: string, url: string): Promise<AvatarSource> {
  const archive = await fetchBuffer(url)
  const [build, atlas] = await Promise.all([
    readZipEntry(archive, "build.bin").then(parseBuild),
    readZipEntry(archive, "atlas-0.tex").then(parseAtlas),
  ])
  return { id, name, build, atlas }
}

export async function loadDynamicCharacter(id: string, name: string): Promise<AvatarSource> {
  const [bundle, atlasArchive] = await Promise.all([
    fetchBuffer(DYNAMIC_BUILDS_URL),
    fetchBuffer(`/animated-heads/${id}.zip`),
  ])
  const buildArchive = await readZipEntry(bundle, `anim/dynamic/${id}.zip`)
  const [build, atlas] = await Promise.all([
    readZipEntry(buildArchive, "build.bin").then(parseBuild),
    readZipEntry(atlasArchive, "atlas-0.tex").then(parseAtlas),
  ])
  return { id, name, build, atlas }
}

const avatarCache = new Map<string, Promise<AvatarSource>>()
let animationPromise: ReturnType<typeof loadAnimation> | undefined

export function loadAvatarAnimation() {
  return animationPromise ??= loadAnimation()
}

export function loadAvatar(id: string, name: string): Promise<AvatarSource> {
  // Lobby names differ from the original build names for these two characters.
  const buildId = id === "maxwell" ? "waxwell" : id === "wigfrid" ? "wathgrithr" : id
  let promise = avatarCache.get(buildId)
  if (!promise) {
    const character = CHARACTERS.find(([characterId]) => characterId === buildId)
    promise = character ? loadCharacter(buildId, name, character[2]) : loadDynamicCharacter(buildId, name)
    avatarCache.set(buildId, promise)
  }
  return promise
}
