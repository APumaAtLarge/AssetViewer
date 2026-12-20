import { useEffect, useRef, useState } from "react"
import type { Animation } from "../GeneratingWorldPage/kleiAnimation"
import { createAvatarCanvasStage, type AvatarCanvasStage, type AvatarSource } from "./AvatarCanvasStage"
import { CHARACTERS, DYNAMIC_CHARACTERS, loadAnimation, loadCharacter, loadDynamicCharacter } from "./avatarAssets"
import styles from "./style.module.css"

export default function AnimatedHeadsPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<AvatarCanvasStage>()
  const animationRef = useRef<Animation>()
  const frameRef = useRef(0)
  const [sources, setSources] = useState<AvatarSource[]>([])
  const [loadingText, setLoadingText] = useState("读取 idle_loop_ui")
  const [error, setError] = useState("")
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    document.title = "DST Animated Heads · Canvas"
    let cancelled = false
    const load = async () => {
      try {
        const animation = await loadAnimation()
        if (cancelled) return
        animationRef.current = animation
        const loaded: AvatarSource[] = []
        for (const [id, name, url] of CHARACTERS) {
          setLoadingText(`载入 ${name} · ${loaded.length + 1}/18`)
          loaded.push(await loadCharacter(id, name, url))
          if (cancelled) return
        }
        setSources([...loaded])

        for (const [id, name] of DYNAMIC_CHARACTERS) {
          setLoadingText(`载入静态 ZIP · ${name} · ${loaded.length + 1}/18`)
          loaded.push(await loadDynamicCharacter(id, name))
          if (cancelled) return
          setSources([...loaded])
        }
        setLoadingText("")
      } catch (reason) {
        if (!cancelled) setError(reason instanceof Error ? reason.message : String(reason))
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const animation = animationRef.current
    const viewport = viewportRef.current
    if (!canvas || !viewport || !animation || !sources.length) return
    const stage = createAvatarCanvasStage(canvas, animation, sources, 18)
    stageRef.current = stage
    const resize = () => stage.resize(viewport.clientWidth, viewport.clientHeight)
    const observer = new ResizeObserver(resize)
    observer.observe(viewport)
    resize()
    return () => {
      observer.disconnect()
      stage.dispose()
      if (stageRef.current === stage) stageRef.current = undefined
    }
  }, [sources])

  useEffect(() => {
    let request = 0
    let previous = performance.now()
    let accumulator = 0
    const tick = (time: number) => {
      const animation = animationRef.current
      if (animation && stageRef.current) {
        if (!paused) {
          accumulator += Math.min(100, time - previous) * animation.framerate / 1000
          if (accumulator >= 1) {
            const advanced = Math.floor(accumulator)
            accumulator -= advanced
            frameRef.current = (frameRef.current + advanced) % animation.frames.length
          }
        }
        stageRef.current.render(frameRef.current)
      }
      previous = time
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [paused])

  const loadedIds = new Set(sources.map(source => source.id))
  const allLabels = [
    ...CHARACTERS.map(([id, name]) => ({ id, name, protected: false })),
    ...DYNAMIC_CHARACTERS.map(([id, name]) => ({ id, name, protected: !loadedIds.has(id) })),
  ]

  return (
    <main className={styles.page}>
      <div className={styles.viewport} ref={viewportRef}>
        <canvas ref={canvasRef} aria-label="饥荒联机版全部可读取动画头像" />
        <header className={styles.header}>
          <div><b>ANIMATED HEADS</b><span>WILSON BANK · IDLE_LOOP_UI</span></div>
          <button onClick={() => setPaused(value => !value)}>{paused ? "播放" : "暂停"}</button>
        </header>
        <div className={styles.labels}>
          {allLabels.map(item => (
            <div key={item.id} className={item.protected ? styles.protected : ""}>
              {item.protected && <i>LOADING STATIC ZIP</i>}
              <b>{item.name}</b><span>{item.id}</span>
            </div>
          ))}
        </div>
        {loadingText && <div className={styles.loading}><i /><span>{loadingText}</span></div>}
        {error && <div className={styles.error}><b>资源载入失败</b><span>{error}</span></div>}
        <footer>{sources.length} LIVE BUILDS · {18 - sources.length} STATIC ZIP PENDING · SOURCE: PLAYER_IDLES_UI.ZIP</footer>
      </div>
    </main>
  )
}
