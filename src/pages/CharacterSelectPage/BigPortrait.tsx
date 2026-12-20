import { useEffect, useRef, useState } from "react"
import { parseAtlas } from "../GeneratingWorldPage/kleiAnimation"

type BigPortraitProps = {
  character: string
  skin?: string
  className?: string
  tint?: [number, number, number]
  alt?: string
}

const textureCache = new Map<string, Promise<{ width: number; height: number; pixels: Uint8Array }>>()

function loadTexture(path: string) {
  const cached = textureCache.get(path)
  if (cached) return cached
  const promise = fetch(path)
    .then(r => { if (!r.ok) throw new Error(`无法加载 ${path}`); return r.arrayBuffer() })
    .then(buffer => parseAtlas(buffer))
  textureCache.set(path, promise)
  return promise
}

export default function BigPortrait({ character, skin = "_none", className, tint, alt }: BigPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    const path = `/bigportraits/${character}${skin}.tex`
    loadTexture(path).then(texture => {
      if (cancelled || !canvasRef.current) return
      const canvas = canvasRef.current
      canvas.width = texture.width
      canvas.height = texture.height
      const ctx = canvas.getContext("2d")
      if (!ctx) return
      ctx.clearRect(0, 0, texture.width, texture.height)
      ctx.putImageData(new ImageData(new Uint8ClampedArray(texture.pixels.buffer), texture.width, texture.height), 0, 0)
      if (tint) {
        const data = ctx.getImageData(0, 0, texture.width, texture.height)
        for (let i = 0; i < data.data.length; i += 4) {
          data.data[i] *= tint[0]
          data.data[i + 1] *= tint[1]
          data.data[i + 2] *= tint[2]
        }
        ctx.putImageData(data, 0, 0)
      }
    }).catch(reason => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : String(reason))
    })
    return () => { cancelled = true }
  }, [character, skin, tint])

  return <canvas ref={canvasRef} className={className} role={alt ? "img" : undefined} aria-label={alt || undefined} title={error || undefined} />
}
