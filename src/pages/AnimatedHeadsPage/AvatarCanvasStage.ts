import * as THREE from "three"
import type { Animation, Build, BuildImage, DecodedTexture } from "../GeneratingWorldPage/kleiAnimation"

export type AvatarSource = {
  id: string
  name: string
  build: Build
  atlas: DecodedTexture
}

type AvatarObject = {
  group: THREE.Group
  texture: THREE.DataTexture
  material: THREE.MeshBasicMaterial
  geometries: Map<BuildImage, THREE.BufferGeometry>
  showFrame: (animation: Animation, frameIndex: number) => void
}

export type AvatarCanvasStage = {
  resize: (width: number, height: number, layout?: AvatarGridLayout) => void
  render: (frame: number) => void
  dispose: () => void
}

export type AvatarGridLayout = {
  columns?: number
  topInset?: number
  bottomInset?: number
  columnGap?: number
  rowGap?: number
}

function findImage(images: BuildImage[], requestedIndex: number) {
  let result: BuildImage | undefined
  for (const image of images) {
    if (image.index > requestedIndex) break
    if (image.index + image.duration > requestedIndex) result = image
  }
  return result?.vertexCount ? result : undefined
}

function createAvatar(source: AvatarSource, renderOrderBase: number): AvatarObject {
  const texture = new THREE.DataTexture(source.atlas.pixels, source.atlas.width, source.atlas.height, THREE.RGBAFormat)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.flipY = false
  texture.generateMipmaps = false
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.02,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  })
  const group = new THREE.Group()
  group.name = source.id
  const meshes: THREE.Mesh[] = []
  const geometries = new Map<BuildImage, THREE.BufferGeometry>()

  const geometryFor = (image: BuildImage) => {
    const cached = geometries.get(image)
    if (cached) return cached
    const x0 = image.x - image.width / 2
    const y0 = image.y - image.height / 2
    const x1 = x0 + image.width
    const y1 = y0 + image.height
    const u0 = image.bbx / image.canvasWidth
    const v0 = image.bby / image.canvasHeight
    const u1 = (image.bbx + image.width) / image.canvasWidth
    const v1 = (image.bby + image.height) / image.canvasHeight
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([
      x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0,
    ], 3))
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute([
      u0, v0, u1, v0, u1, v1, u0, v1,
    ], 2))
    geometry.setIndex([0, 1, 2, 0, 2, 3])
    geometries.set(image, geometry)
    return geometry
  }

  const showFrame = (animation: Animation, frameIndex: number) => {
    const frame = animation.frames[frameIndex]
    if (!frame) return
    const sprites = frame.elements.map(element => ({
      element,
      image: findImage(source.build.symbols.get(element.imghash) || [], element.imgindex),
    })).filter((sprite): sprite is typeof sprite & { image: BuildImage } => Boolean(sprite.image))

    sprites.forEach(({ element, image }, spriteIndex) => {
      let mesh = meshes[spriteIndex]
      if (!mesh) {
        mesh = new THREE.Mesh(geometryFor(image), material)
        mesh.matrixAutoUpdate = false
        mesh.frustumCulled = false
        meshes.push(mesh)
        group.add(mesh)
      }
      mesh.visible = true
      mesh.geometry = geometryFor(image)
      const [a, b, c, d, x, y] = element.matrix
      mesh.matrix.set(a, c, 0, x, b, d, 0, y, 0, 0, 1, 0, 0, 0, 0, 1)
      mesh.renderOrder = renderOrderBase + spriteIndex
    })
    for (let index = sprites.length; index < meshes.length; index += 1) meshes[index].visible = false
  }

  return { group, texture, material, geometries, showFrame }
}

export function createAvatarCanvasStage(canvas: HTMLCanvasElement, animation: Animation, sources: AvatarSource[], totalSlots = sources.length, options: { transparent?: boolean } = {}): AvatarCanvasStage {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
  renderer.setClearColor(0x11110f, options.transparent ? 0 : 1)
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 2000)
  camera.position.z = 1000
  const avatars = sources.map((source, index) => {
    const avatar = createAvatar(source, index * 100)
    scene.add(avatar.group)
    return avatar
  })
  let size = { width: 1, height: 1 }
  let gridLayout: AvatarGridLayout = {}

  const layout = () => {
    const { width, height } = size
    const columns = gridLayout.columns ?? (width < 760 ? 3 : width < 1180 ? 4 : 5)
    const rows = Math.ceil(totalSlots / columns)
    const topInset = gridLayout.topInset ?? Math.max(54, height * .065)
    const bottomInset = gridLayout.bottomInset ?? 28
    const columnGap = gridLayout.columnGap ?? 0
    const rowGap = gridLayout.rowGap ?? 0
    const cellWidth = (width - columnGap * (columns - 1)) / columns
    const cellHeight = (height - topInset - bottomInset - rowGap * (rows - 1)) / rows
    const bounds = animation.bounds
    const animationWidth = Math.max(1, bounds.right - bounds.left)
    const animationHeight = Math.max(1, bounds.bottom - bounds.top)
    const centerX = (bounds.left + bounds.right) / 2
    const centerY = (bounds.top + bounds.bottom) / 2
    const scale = Math.min(cellWidth * .76 / animationWidth, cellHeight * .72 / animationHeight)

    avatars.forEach((avatar, index) => {
      const column = index % columns
      const row = Math.floor(index / columns)
      const screenX = column * (cellWidth + columnGap) + .5 * cellWidth
      const screenY = topInset + row * (cellHeight + rowGap) + .47 * cellHeight
      avatar.group.position.set(
        screenX - width / 2 - centerX * scale,
        height / 2 - screenY + centerY * scale,
        0,
      )
      avatar.group.scale.set(scale, -scale, scale)
    })
  }

  return {
    resize: (width, height, layoutOptions = {}) => {
      size = { width: Math.max(1, width), height: Math.max(1, height) }
      gridLayout = layoutOptions
      renderer.setSize(size.width, size.height, false)
      camera.left = -size.width / 2
      camera.right = size.width / 2
      camera.top = size.height / 2
      camera.bottom = -size.height / 2
      camera.updateProjectionMatrix()
      layout()
    },
    render: frame => {
      avatars.forEach(avatar => avatar.showFrame(animation, frame))
      renderer.render(scene, camera)
    },
    dispose: () => {
      avatars.forEach(avatar => {
        avatar.geometries.forEach(geometry => geometry.dispose())
        avatar.material.dispose()
        avatar.texture.dispose()
      })
      renderer.dispose()
    },
  }
}
