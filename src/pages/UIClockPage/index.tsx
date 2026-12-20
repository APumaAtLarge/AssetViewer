import { useEffect, useRef, useState, type CSSProperties } from "react"
import { CaveClock } from "./caveClock"
import { createClockStage, loadClockAssets } from "./ClockStage"
import { getClockTime, PHASE_DURATION, PHASES } from "./clockTimeline"
import styles from "./style.module.css"

// CAVE_DAY_COLOUR / CAVE_DUSK_COLOUR; cave night stays dark.
const CAVE_COLORS = ["#aec36c", "#717f6c", "#5d6a78"]

const PHASE_DETAILS = [
  { title: "Day", caption: "The sun is high", color: "#fed456" },
  { title: "Dusk", caption: "The light fades", color: "#a55b52" },
  { title: "Night", caption: "Under the moon", color: "#8195ba" },
]

export default function UIClockPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<ReturnType<typeof createClockStage>>()
  const elapsedRef = useRef(0)
  const playingRef = useRef(true)
  const focusedRef = useRef(false)
  // TheWorld:HasTag("cave") → cave clock; nearLight stands in for the sinkhole light search.
  const caveRef = useRef<CaveClock>()
  const nearLightRef = useRef(true)
  const lastPollRef = useRef(-Infinity)
  const [cave, setCave] = useState(false)
  const [nearLight, setNearLight] = useState(true)
  const [caveOpen, setCaveOpen] = useState<boolean>()
  const [ready, setReady] = useState(false)
  const [error, setError] = useState("")
  const [playing, setPlaying] = useState(true)
  const [elapsed, setElapsed] = useState(0)
  const time = getClockTime(elapsed)
  const phase = PHASE_DETAILS[time.phaseIndex]

  useEffect(() => {
    const previousTitle = document.title
    document.title = "UI Clock · Don't Starve Together"
    let cancelled = false
    let observer: ResizeObserver | undefined
    loadClockAssets().then(assets => {
      if (cancelled || !canvasRef.current || !viewportRef.current) return
      const stage = createClockStage(canvasRef.current, assets)
      stageRef.current = stage
      const resize = () => {
        const viewport = viewportRef.current!
        stage.resize(viewport.clientWidth, viewport.clientHeight)
        stage.render(elapsedRef.current, focusedRef.current, caveRef.current)
      }
      observer = new ResizeObserver(resize)
      observer.observe(viewportRef.current)
      resize()
      // /uiclock?world=cave opens straight into the cave clock; &light=0 starts outside sinkhole light.
      const params = new URLSearchParams(location.search)
      if (params.get("light") === "0") {
        nearLightRef.current = false
        setNearLight(false)
      }
      if (params.get("world") === "cave") setWorld(true)
      setReady(true)
    }).catch(reason => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : String(reason))
    })
    return () => {
      cancelled = true
      observer?.disconnect()
      stageRef.current = undefined
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    let request = 0
    let previous = performance.now()
    let lastUpdate = 0
    const tick = (now: number) => {
      if (playingRef.current) elapsedRef.current += Math.max(0, now - previous)
      previous = now
      pollCave()
      stageRef.current?.render(elapsedRef.current, focusedRef.current, caveRef.current)
      if (now - lastUpdate >= 80) {
        setElapsed(elapsedRef.current)
        setCaveOpen(caveRef.current?.open)
        lastUpdate = now
      }
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [ready])

  // Controls: DoSimPeriodicTask(.5, UpdateCaveClock, 0) – sim time, so it stops while paused.
  const pollCave = () => {
    const clock = caveRef.current
    const elapsed = elapsedRef.current
    if (!clock || elapsed - lastPollRef.current < 500) return
    lastPollRef.current = elapsed
    clock.setOpen(nearLightRef.current, elapsed)
  }
  const render = () => stageRef.current?.render(elapsedRef.current, focusedRef.current, caveRef.current)
  const setWorld = (next: boolean) => {
    caveRef.current = next ? new CaveClock() : undefined
    lastPollRef.current = -Infinity
    pollCave()
    setCave(next)
    setCaveOpen(caveRef.current?.open)
    render()
  }
  const toggleNearLight = () => {
    nearLightRef.current = !nearLightRef.current
    setNearLight(nearLightRef.current)
  }

  const togglePlaying = () => {
    playingRef.current = !playingRef.current
    setPlaying(playingRef.current)
  }
  const restart = () => {
    elapsedRef.current = 0
    setElapsed(0)
    setWorld(cave)
  }
  const showSurvived = (show: boolean) => {
    focusedRef.current = show
    render()
  }

  return <main className={styles.page} data-phase={time.phase} data-cave={cave} style={{ "--phase-color": cave ? CAVE_COLORS[time.phaseIndex] : phase.color } as CSSProperties}>
    <header className={styles.header}>
      <div><p>DON&apos;T STARVE TOGETHER</p><h1>UI CLOCK</h1></div>
      <div className={styles.worldSwitch} role="radiogroup" aria-label="World">
        <button role="radio" aria-checked={!cave} onClick={() => setWorld(false)} disabled={!ready}>Forest</button>
        <button role="radio" aria-checked={cave} onClick={() => setWorld(true)} disabled={!ready}>Caves</button>
      </div>
      <span className={styles.interval}><i />10 seconds per phase</span>
    </header>

    <section className={styles.showcase} aria-label="Day and night clock">
      <div className={styles.clockStage} ref={viewportRef} role="img" tabIndex={0}
        aria-label={`Day ${time.day}, ${phase.title}`}
        onMouseEnter={() => showSurvived(true)} onMouseLeave={() => showSurvived(false)}
        onFocus={() => showSurvived(true)} onBlur={() => showSurvived(false)}>
        <canvas ref={canvasRef} aria-hidden="true" data-state={error ? "error" : ready ? "ready" : "loading"} />
        {!ready && <p className={styles.loading} role="status">{error ? `Clock could not load: ${error}` : "Loading clock…"}</p>}
      </div>
      <div className={styles.phaseHeading}>
        <span className={styles.phaseNumber}>0{time.phaseIndex + 1} / 03</span>
        <h2>{phase.title}</h2>
        <p>{cave ? caveOpen ? "Sinkhole light — the clock is open" : "Underground — the clock is shut" : phase.caption}</p>
      </div>
    </section>

    <footer className={styles.footer}>
      <div className={styles.timeline} aria-label="Phase progress">
        {PHASES.map((item, index) => <div key={item} className={styles.phaseTrack} data-active={index === time.phaseIndex} style={{ "--track-color": cave ? CAVE_COLORS[index] : PHASE_DETAILS[index].color } as CSSProperties}>
          <div><span>{PHASE_DETAILS[index].title}</span><span>{index === time.phaseIndex ? `${Math.max(0, (PHASE_DURATION - time.phaseElapsed) / 1000).toFixed(1)}s` : "10s"}</span></div>
          <span className={styles.track}><i style={{ width: `${index < time.phaseIndex ? 100 : index === time.phaseIndex ? time.progress * 100 : 0}%` }} /></span>
        </div>)}
      </div>
      <div className={styles.controls}>
        <span className={styles.dayCount}>DAY {String(time.day).padStart(2, "0")}<i />30s / cycle</span>
        <div>
          {cave && <button onClick={toggleNearLight} disabled={!ready} aria-pressed={nearLight}><span aria-hidden="true">☼</span>{nearLight ? "Leave light" : "Enter light"}</button>}
          <button onClick={togglePlaying} disabled={!ready} aria-label={playing ? "Pause clock" : "Resume clock"}><span aria-hidden="true">{playing ? "Ⅱ" : "▷"}</span>{playing ? "Pause" : "Resume"}</button>
          <button onClick={restart} disabled={!ready} aria-label="Restart clock"><span aria-hidden="true">↻</span>Restart</button>
        </div>
      </div>
    </footer>
  </main>
}
