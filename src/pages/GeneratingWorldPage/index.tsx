import { useEffect, useRef, useState } from "react"
import AtlasSprite from "../MainScreenPage/AtlasSprite"
import { KleiAnimationAsset, loadGeneratingWorldAsset, loadKleiAnimationAsset } from "./kleiAnimation"
import { createGeneratingWorldThreeStage, type GeneratingWorldThreeStage } from "./threeStage"
import styles from "./style.module.css"

const WORLDGEN_PURPLE: [number, number, number] = [202 / 255, 48 / 255, 209 / 255]

const PlayIcon = ({ paused }: { paused: boolean }) => paused ? (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.7 18 12 8 18.3V5.7Z" /></svg>
) : (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5.5h3.2v13H7.5v-13Zm5.8 0h3.2v13h-3.2v-13Z" /></svg>
)

const RestartIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.3 8.4V4.8L2.9 7.2l3.9 3.9 3.9-3.9-2.4-2.4v2A7 7 0 1 1 5 12H2.6A9.4 9.4 0 1 0 5.3 5.4v3Z" /></svg>
)

const SoundIcon = ({ muted }: { muted: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 9v6h4l5 4V5L8 9H4Zm12.2-.9a5.5 5.5 0 0 1 0 7.8l1.6 1.6a7.8 7.8 0 0 0 0-11l-1.6 1.6Z" />
    {muted && <path className={styles.soundSlash} d="m4.6 3 16.2 17.1-1.4 1.3L3.2 4.4 4.6 3Z" />}
  </svg>
)

const formatTime = (frame: number, fps: number) => {
  const seconds = frame / fps
  return `00:${seconds.toFixed(2).padStart(5, "0")}`
}

export default function GeneratingWorldPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const threeStageRef = useRef<GeneratingWorldThreeStage>()
  const audioRef = useRef<HTMLAudioElement>(null)
  const assetRef = useRef<KleiAnimationAsset>()
  const handsRef = useRef<KleiAnimationAsset>()
  const frameRef = useRef(0)
  const handsFrameRef = useRef<[number, number]>([0, 0])
  const playingRef = useRef(true)
  const speedRef = useRef(1)
  const handsVisibleRef = useRef(true)
  const soundEnabledRef = useRef(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [playing, setPlaying] = useState(true)
  const [frame, setFrame] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [handsVisible, setHandsVisible] = useState(true)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [handsTimeOffsets] = useState<[number, number]>(() => [Math.random() * 2, Math.random() * 2])
  const [stageSize, setStageSize] = useState({ width: 900, height: 580 })

  useEffect(() => {
    document.title = "世界生成中 · Animation Archive"
    Promise.all([
      loadGeneratingWorldAsset(),
      loadKleiAnimationAsset("/creepy-hands"),
    ]).then(([asset, hands]) => {
      assetRef.current = asset
      handsRef.current = hands
      handsFrameRef.current = handsTimeOffsets.map(offset => (
        Math.floor(offset * hands.animation.framerate) % hands.animation.frames.length
      )) as [number, number]
      setLoading(false)
    }).catch(reason => {
      setError(reason instanceof Error ? reason.message : String(reason))
      setLoading(false)
    })
  }, [handsTimeOffsets])

  useEffect(() => { playingRef.current = playing }, [playing])
  useEffect(() => { speedRef.current = speed }, [speed])
  useEffect(() => { frameRef.current = frame }, [frame])
  useEffect(() => { handsVisibleRef.current = handsVisible }, [handsVisible])
  useEffect(() => { soundEnabledRef.current = soundEnabled }, [soundEnabled])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || loading) return
    audio.volume = 0.72
    audio.loop = true
    audio.playbackRate = speedRef.current
    audio.currentTime = frameRef.current / 30
    audio.play().then(() => {
      setAudioBlocked(false)
    }).catch(() => {
      soundEnabledRef.current = false
      setSoundEnabled(false)
      setAudioBlocked(true)
    })
    return () => audio.pause()
  }, [loading])

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed
  }, [speed])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.max(1, entry.contentRect.width)
      const height = Math.max(1, entry.contentRect.height)
      setStageSize({ width, height })
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const world = assetRef.current
    const hands = handsRef.current
    if (loading || !canvas || !world || !hands) return
    const stage = createGeneratingWorldThreeStage(canvas, world, hands)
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
    let handsFrameAccumulator = 0
    const tick = (time: number) => {
      const asset = assetRef.current
      const hands = handsRef.current
      const stage = threeStageRef.current
      if (asset && hands && stage) {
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
          handsFrameAccumulator += elapsed * hands.animation.framerate * speedRef.current / 1000
          if (handsFrameAccumulator >= 1) {
            const advanced = Math.floor(handsFrameAccumulator)
            handsFrameAccumulator -= advanced
            handsFrameRef.current = handsFrameRef.current.map(value => (
              (value + advanced) % hands.animation.frames.length
            )) as [number, number]
          }
        }
        stage.render(frameRef.current, handsFrameRef.current, handsVisibleRef.current)
      }
      previousTime = time
      animationFrame = requestAnimationFrame(tick)
    }
    animationFrame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(animationFrame)
  }, [handsTimeOffsets, loading])

  const fps = assetRef.current?.animation.framerate || 30
  const frameCount = assetRef.current?.animation.frames.length || 300
  const progress = frameCount > 1 ? frame / (frameCount - 1) * 100 : 0

  const seek = (nextFrame: number) => {
    const value = Math.max(0, Math.min(frameCount - 1, nextFrame))
    frameRef.current = value
    const hands = handsRef.current
    if (hands) {
      handsFrameRef.current = handsTimeOffsets.map(offset => (
        Math.floor((value / fps + offset) * hands.animation.framerate) % hands.animation.frames.length
      )) as [number, number]
    }
    if (audioRef.current) audioRef.current.currentTime = value / fps
    setFrame(value)
  }

  const togglePlayback = () => {
    const next = !playingRef.current
    playingRef.current = next
    setPlaying(next)
    const audio = audioRef.current
    if (!audio || !soundEnabledRef.current) return
    if (next) {
      audio.play().catch(() => {
        soundEnabledRef.current = false
        setSoundEnabled(false)
        setAudioBlocked(true)
      })
    } else {
      audio.pause()
    }
  }

  const toggleSound = () => {
    const audio = audioRef.current
    if (!audio) return
    if (soundEnabledRef.current) {
      audio.pause()
      soundEnabledRef.current = false
      setSoundEnabled(false)
      return
    }
    audio.currentTime = frameRef.current / fps
    audio.playbackRate = speedRef.current
    soundEnabledRef.current = true
    setSoundEnabled(true)
    setAudioBlocked(false)
    if (playingRef.current) {
      audio.play().catch(() => {
        soundEnabledRef.current = false
        setSoundEnabled(false)
        setAudioBlocked(true)
      })
    }
  }

  return (
    <main className={styles.page}>
      <audio ref={audioRef} src="/audio/worldgen.wav" preload="auto" loop />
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
        <div className={styles.assetId}><span /> ASSET · 001</div>
      </header>

      <section className={styles.hero} id="top">
        <div className={styles.heroIndex}>001</div>
        <div>
          <p className={styles.eyebrow}><span /> KLEI ANIMATION STUDY</p>
          <h1>世界正在生成</h1>
          <p className={styles.lead}>一段来自荒野深处的循环影像。星点、轨道与手绘线条，<br />共同构成新世界被点亮之前的十秒。</p>
        </div>
        <div className={styles.heroMeta}>
          <span>GENERATING_WORLD.ZIP</span>
          <span>DON'T STARVE · ORIGINAL ASSET</span>
        </div>
      </section>

      <section className={styles.viewer} id="viewer">
        <div className={styles.viewerHeader}>
          <div>
            <span className={styles.sectionNumber}>01</span>
            <div><h2>动画播放室</h2><p>Three.js DataTexture · WebGL 实时渲染</p></div>
          </div>
          <div className={styles.liveStatus}><i /> 2 ASSETS · 3 TRACKS · BGM</div>
        </div>

        <div className={styles.studio}>
          <div className={styles.stage} ref={stageRef}>
            <AtlasSprite
              atlas="ui"
              sprite="bg_plain.tex"
              className={styles.stageBackground}
              tint={WORLDGEN_PURPLE}
              alt="世界生成界面的紫色纹理背景"
            />
            <div className={styles.stageGrid} />
            <div className={`${styles.corner} ${styles.cornerTl}`} />
            <div className={`${styles.corner} ${styles.cornerTr}`} />
            <div className={`${styles.corner} ${styles.cornerBl}`} />
            <div className={`${styles.corner} ${styles.cornerBr}`} />
            <canvas className={styles.animationCanvas} ref={canvasRef} aria-label="世界生成中动画画布" />
            <div className={styles.stageLabel}>WORLD GEN / IDLE</div>
            <div className={styles.layerBadge}><i /> LUA COMPOSITE · LIVE</div>
            {loading && <div className={styles.loader}><i /><span>正在解读 Klei 动画资源</span></div>}
            {error && <div className={styles.error}><b>载入失败</b><span>{error}</span></div>}
          </div>

          <aside className={styles.inspector} id="details">
            <p className={styles.asideLabel}>SEQUENCE DATA</p>
            <h3>idle</h3>
            <dl>
              <div><dt>构建</dt><dd>generating_world</dd></div>
              <div><dt>叠加层</dt><dd>creepy_hands × 2</dd></div>
              <div><dt>原声音轨</dt><dd>HUD / worldGen</dd></div>
              <div><dt>帧速率</dt><dd>{fps} FPS</dd></div>
              <div><dt>总帧数</dt><dd>{frameCount}</dd></div>
              <div><dt>循环时长</dt><dd>{(frameCount / fps).toFixed(1)} SEC</dd></div>
              <div><dt>纹理图集</dt><dd>1024 × 1024</dd></div>
              <div><dt>朝向</dt><dd>ALL / 255</dd></div>
            </dl>
            <div className={styles.frameReadout}>
              <span>CURRENT FRAME</span>
              <strong>{String(frame + 1).padStart(3, "0")}</strong>
              <small>/ {frameCount}</small>
            </div>
            <div className={styles.fileStack}>
              <span><i>01</i> anim.bin <em>143.4 KB</em></span>
              <span><i>02</i> build.bin <em>25.0 KB</em></span>
              <span><i>03</i> atlas-0.tex <em>1.33 MB</em></span>
              <span><i>04</i> creepy_hands.zip <em>80.5 KB</em></span>
              <span><i>05</i> GenWorld_LP.wav <em>1.68 MB</em></span>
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
          <button
            className={`${styles.soundToggle} ${soundEnabled ? styles.soundToggleActive : ""}`}
            onClick={toggleSound}
            aria-pressed={soundEnabled}
            title={audioBlocked ? "浏览器已阻止自动播放，点击开启原声" : soundEnabled ? "关闭原声" : "开启原声"}
          ><SoundIcon muted={!soundEnabled} /><span>{audioBlocked ? "开启原声" : "原声"}</span></button>
          <button
            className={`${styles.layerToggle} ${handsVisible ? styles.layerToggleActive : ""}`}
            onClick={() => setHandsVisible(value => !value)}
            aria-pressed={handsVisible}
          ><i /> 手影层</button>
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
          <div><h2>资源解构</h2><p>不是视频回放，而是对原始二进制骨骼动画的逐帧重建。</p></div>
        </div>
        <div className={styles.noteGrid}>
          <article><span>01</span><h3>ANIM</h3><p>300 帧变换数据决定每一个图层的位置、旋转与缩放。</p></article>
          <article><span>02</span><h3>BUILD</h3><p>22 组符号被重新映射到对应的图集区域与锚点。</p></article>
          <article><span>03</span><h3>COMPOSITE</h3><p>按照原始 Lua 布局叠加两只手，镜像并随机错开起播时间。</p></article>
        </div>
      </section>

      <footer className={styles.footer}>
        <span>ASSET ARCHIVE · WEB STUDY</span>
        <span>GENERATING WORLD / 2013</span>
      </footer>
    </main>
  )
}
