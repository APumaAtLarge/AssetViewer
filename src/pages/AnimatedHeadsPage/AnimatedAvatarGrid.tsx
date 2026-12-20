import { useEffect, useRef, useState } from "react"
import type { Animation } from "../GeneratingWorldPage/kleiAnimation"
import { createAvatarCanvasStage, type AvatarSource } from "./AvatarCanvasStage"
import { loadAvatar, loadAvatarAnimation } from "./avatarAssets"

type AnimatedAvatarGridProps = {
  characters: readonly { id: string; name: string }[]
  totalSlots?: number
  className?: string
  onLoadedChange: (loaded: boolean) => void
}

/** A single transparent canvas keeps the grid within one WebGL context. */
export default function AnimatedAvatarGrid({ characters, totalSlots = characters.length, className, onLoadedChange }: AnimatedAvatarGridProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [assets, setAssets] = useState<{ animation: Animation; sources: AvatarSource[] }>()
  const [error, setError] = useState("")
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      loadAvatarAnimation(),
      Promise.all(characters.map(character => loadAvatar(character.id, character.name))),
    ]).then(([animation, sources]) => {
      if (!cancelled) setAssets({ animation, sources })
    }).catch(reason => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : String(reason))
    })
    return () => { cancelled = true }
  }, [characters])

  useEffect(() => {
    const canvas = canvasRef.current
    const grid = canvas?.parentElement
    if (!canvas || !grid || !assets) return

    let stage: ReturnType<typeof createAvatarCanvasStage>
    try {
      stage = createAvatarCanvasStage(canvas, assets.animation, assets.sources, totalSlots, { transparent: true })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
      return
    }

    let frame = 0
    let request = 0
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)")
    const resize = () => {
      const style = getComputedStyle(grid)
      stage.resize(grid.clientWidth, grid.clientHeight, {
        columns: 5,
        topInset: 0,
        bottomInset: 0,
        columnGap: parseFloat(style.columnGap) || 0,
        rowGap: parseFloat(style.rowGap) || 0,
      })
      stage.render(frame)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(grid)
    resize()
    setReady(true)
    onLoadedChange(true)

    const start = performance.now()
    const tick = (time: number) => {
      if (!document.hidden && !motionPreference.matches) {
        frame = Math.floor((time - start) * assets.animation.framerate / 1000) % assets.animation.frames.length
        stage.render(frame)
      }
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(request)
      observer.disconnect()
      stage.dispose()
      onLoadedChange(false)
    }
  }, [assets, totalSlots, onLoadedChange])

  return <canvas
    ref={canvasRef}
    className={className}
    aria-hidden="true"
    data-avatar-state={error ? "error" : ready ? "ready" : "loading"}
    data-avatar-count={ready ? assets?.sources.length : 0}
    title={error || undefined}
  />
}
