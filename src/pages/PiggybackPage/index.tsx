import { useEffect, useRef, useState } from "react"
import { KleiAnimationAsset, loadKleiAnimationAsset } from "../GeneratingWorldPage/kleiAnimation"
import styles from "../GeneratingWorldPage/style.module.css"
import { createPiggybackThreeStage, type PiggybackThreeStage } from "./threeStage"

const PlayIcon = ({ paused }: { paused: boolean }) => paused ? (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.7 18 12 8 18.3V5.7Z" /></svg>
) : (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5.5h3.2v13H7.5v-13Zm5.8 0h3.2v13h-3.2v-13Z" /></svg>
)

const RestartIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.3 8.4V4.8L2.9 7.2l3.9 3.9 3.9-3.9-2.4-2.4v2A7 7 0 1 1 5 12H2.6A9.4 9.4 0 1 0 5.3 5.4v3Z" /></svg>
)

const formatTime = (frame: number, fps: number) => {
  const seconds = frame / fps
  return `00:${seconds.toFixed(2).padStart(5, "0")}`
}

export default function PiggybackPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const threeStageRef = useRef<PiggybackThreeStage>()
  const assetRef = useRef<KleiAnimationAsset>()
  const frameRef = useRef(0)
  const playingRef = useRef(true)
  const speedRef = useRef(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [playing, setPlaying] = useState(true)
  const [frame, setFrame] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [stageSize, setStageSize] = useState({ width: 900, height: 580 })

  useEffect(() => {
    document.title = "UI Piggyback 2×6 · Animation Archive"
    loadKleiAnimationAsset("/ui-piggyback-2x6").then(asset => {
      assetRef.current = asset
      setLoading(false)
    }).catch(reason => {
      setError(reason instanceof Error ? reason.message : String(reason))
      setLoading(false)
    })
  }, [])

  useEffect(() => { playingRef.current = playing }, [playing])
  useEffect(() => { speedRef.current = speed }, [speed])
  useEffect(() => { frameRef.current = frame }, [frame])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const observer = new ResizeObserver(([entry]) => {
      setStageSize({
        width: Math.max(1, entry.contentRect.width),
        height: Math.max(1, entry.contentRect.height),
      })
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const asset = assetRef.current
    if (loading || !canvas || !asset) return
    const stage = createPiggybackThreeStage(canvas, asset)
    stage.resize(stageSize.width, stageSize.height)
    threeStageRef.current = stage
    return () => {
      stage.dispose()
      if (threeStageRef.current === stage) threeStageRef.current = undefined
    }
  }, [loading])

  useEffect(() => {
    threeStageRef.current?.resize(stageSize.width, stageSize.height)
  }, [stageSize])

  useEffect(() => {
    let animationFrame = 0
    let previousTime = performance.now()
    let frameAccumulator = 0
    const tick = (time: number) => {
      const asset = assetRef.current
      const stage = threeStageRef.current
      if (asset && stage) {
        const elapsed = Math.min(100, time - previousTime)
        if (playingRef.current) {
          frameAccumulator += elapsed * asset.animation.framerate * speedRef.current / 1000
          if (frameAccumulator >= 1) {
            const advanced = Math.floor(frameAccumulator)
            frameAccumulator -= advanced
            const next = (frameRef.current + advanced) % asset.animation.frames.length
            frameRef.current = next
            setFrame(next)
          }
        }
        stage.render(frameRef.current)
      }
      previousTime = time
      animationFrame = requestAnimationFrame(tick)
    }
    animationFrame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(animationFrame)
  }, [loading])

  const asset = assetRef.current
  const fps = asset?.animation.framerate || 30
  const frameCount = asset?.animation.frames.length || 7
  const animationName = asset?.animation.name || "open"
  const buildName = asset?.build.name || "ui_piggyback_2x6"
  const atlasWidth = asset?.atlas.width || 1024
  const atlasHeight = asset?.atlas.height || 1024
  const symbolCount = asset?.build.symbols.size || 1
  const progress = frameCount > 1 ? frame / (frameCount - 1) * 100 : 0

  const seek = (nextFrame: number) => {
    const value = Math.max(0, Math.min(frameCount - 1, nextFrame))
    frameRef.current = value
    setFrame(value)
  }

  const togglePlayback = () => {
    const next = !playingRef.current
    playingRef.current = next
    setPlaying(next)
  }

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <a className={styles.brand} href="#top" aria-label="Animation Archive 首页">
          <span className={styles.brandMark}><i /><i /><i /><i /></span>
          <span><b>ANIMATION</b><small>ARCHIVE</small></span>
        </a>
        <nav className={styles.nav} aria-label="页面导航">
          <a className={styles.navActive} href="#viewer">播放室</a>
          <a href="#details">资源信息</a>
          <a href="#about">关于动画</a>
        </nav>
        <div className={styles.assetId}><span /> ASSET · 002</div>
      </header>

      <section className={styles.hero} id="top">
        <div className={styles.heroIndex}>002</div>
        <div>
          <p className={styles.eyebrow}><span /> KLEI UI ANIMATION STUDY</p>
          <h1>便携鞍袋</h1>
          <p className={styles.lead}>一段用于 2×6 物品栏界面的展开动画。木质边框与皮革面板，<br />在短促的七帧序列中完成从收拢到展开的过渡。</p>
        </div>
        <div className={styles.heroMeta}>
          <span>UI_PIGGYBACK_2X6.ZIP</span>
          <span>DON&apos;T STARVE · ORIGINAL ASSET</span>
        </div>
      </section>

      <section className={styles.viewer} id="viewer">
        <div className={styles.viewerHeader}>
          <div>
            <span className={styles.sectionNumber}>01</span>
            <div><h2>动画播放室</h2><p>Three.js DataTexture · WebGL 实时渲染</p></div>
          </div>
          <div className={styles.liveStatus}><i /> 1 ASSET · 1 TRACK · LIVE</div>
        </div>

        <div className={styles.studio}>
          <div className={styles.stage} ref={stageRef}>
            <div className={styles.stageGrid} />
            <div className={`${styles.corner} ${styles.cornerTl}`} />
            <div className={`${styles.corner} ${styles.cornerTr}`} />
            <div className={`${styles.corner} ${styles.cornerBl}`} />
            <div className={`${styles.corner} ${styles.cornerBr}`} />
            <canvas ref={canvasRef} aria-label="便携鞍袋界面动画画布" />
            <div className={styles.stageLabel}>UI / PIGGYBACK 2×6</div>
            <div className={styles.layerBadge}><i /> OPEN SEQUENCE · LIVE</div>
            {loading && <div className={styles.loader}><i /><span>正在解读 Klei 动画资源</span></div>}
            {error && <div className={styles.error}><b>载入失败</b><span>{error}</span></div>}
          </div>

          <aside className={styles.inspector} id="details">
            <p className={styles.asideLabel}>SEQUENCE DATA</p>
            <h3>{animationName}</h3>
            <dl>
              <div><dt>构建</dt><dd>{buildName}</dd></div>
              <div><dt>动画片段</dt><dd>{animationName}</dd></div>
              <div><dt>帧速率</dt><dd>{fps} FPS</dd></div>
              <div><dt>总帧数</dt><dd>{frameCount}</dd></div>
              <div><dt>循环时长</dt><dd>{(frameCount / fps).toFixed(2)} SEC</dd></div>
              <div><dt>纹理图集</dt><dd>{atlasWidth} × {atlasHeight}</dd></div>
              <div><dt>符号组</dt><dd>{symbolCount}</dd></div>
              <div><dt>朝向</dt><dd>ALL / {asset?.animation.facing ?? 255}</dd></div>
            </dl>
            <div className={styles.frameReadout}>
              <span>CURRENT FRAME</span>
              <strong>{String(frame + 1).padStart(3, "0")}</strong>
              <small>/ {frameCount}</small>
            </div>
            <div className={styles.fileStack}>
              <span><i>01</i> anim.bin <em>915 B</em></span>
              <span><i>02</i> build.bin <em>3.63 KB</em></span>
              <span><i>03</i> atlas-0.tex <em>682.8 KB</em></span>
            </div>
          </aside>
        </div>

        <div className={styles.controls}>
          <button className={styles.primaryControl} onClick={togglePlayback} aria-label={playing ? "暂停" : "播放"}>
            <PlayIcon paused={!playing} />
          </button>
          <button className={styles.iconControl} onClick={() => seek(0)} aria-label="回到开头"><RestartIcon /></button>
          <span className={styles.timecode}>{formatTime(frame, fps)}</span>
          <label className={styles.timeline}>
            <span className={styles.timelineFill} style={{ width: `${progress}%` }} />
            <input type="range" min="0" max={frameCount - 1} value={frame} onChange={event => seek(Number(event.target.value))} aria-label="动画进度" />
          </label>
          <span className={styles.timecode}>{formatTime(frameCount, fps)}</span>
          <label className={styles.speedControl}>
            <span>速度</span>
            <select value={speed} onChange={event => setSpeed(Number(event.target.value))}>
              <option value={0.5}>0.5×</option>
              <option value={1}>1.0×</option>
              <option value={1.5}>1.5×</option>
              <option value={2}>2.0×</option>
            </select>
          </label>
        </div>
      </section>

      <section className={styles.notes} id="about">
        <div className={styles.noteIntro}>
          <span className={styles.sectionNumber}>02</span>
          <div><h2>资源解构</h2><p>沿用当前播放器配置，单独呈现原始 UI 动画资源。</p></div>
        </div>
        <div className={styles.noteGrid}>
          <article><span>01</span><h3>ANIM</h3><p>{frameCount} 帧变换数据控制面板从收拢到展开的短促过渡。</p></article>
          <article><span>02</span><h3>BUILD</h3><p>{symbolCount} 组符号被映射到原始纹理图集及对应锚点。</p></article>
          <article><span>03</span><h3>ATLAS</h3><p>{atlasWidth} × {atlasHeight} 的 DXT5 图集经浏览器实时解码并渲染。</p></article>
        </div>
      </section>

      <footer className={styles.footer}>
        <span>ASSET ARCHIVE · WEB STUDY</span>
        <span>UI PIGGYBACK 2×6 / ORIGINAL</span>
      </footer>
    </main>
  )
}
