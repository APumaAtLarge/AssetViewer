import { useEffect, useRef, useState } from "react"
import { createBadgeStage, loadBadgeAssets } from "./BadgeStage"
import { DRAIN_TAGS, GAIN_TAGS, HUNGER_MAX, HungerBadgeModel, type BadgeTag } from "./hungerModel"
import styles from "./style.module.css"

const ARROW_DETAILS = {
  neutral: { title: "Neutral", caption: "Normal hunger drain shows no arrow" },
  arrow_loop_increase: { title: "Increasing", caption: "A gain buff is filling the stomach" },
  arrow_loop_decrease: { title: "Decreasing", caption: "Draining faster than usual" },
}

const TAG_LABELS: Record<BadgeTag, string> = {
  hungerregenbuff: "Hunger regen buff",
  wintersfeastbuff: "Winter's Feast buff",
  sleeping: "Sleeping",
  swimming_floater: "Floating",
  wonkey_run: "Wonkey run",
  gallop_run: "Gallop run",
}

type Snapshot = ReturnType<typeof snapshot>
function snapshot(model: HungerBadgeModel) {
  return {
    value: Math.ceil(model.percent * HUNGER_MAX),
    percent: model.percent,
    arrow: model.arrowDir,
    warning: model.warningShown,
    tracking: model.trackingWindow,
    tags: new Set(model.tags),
    paused: model.serverPaused,
  }
}

export default function HungerBadgePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<ReturnType<typeof createBadgeStage>>()
  const modelRef = useRef(new HungerBadgeModel())
  const focusedRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState("")
  const [state, setState] = useState<Snapshot>(() => snapshot(modelRef.current))
  const arrow = ARROW_DETAILS[state.arrow]

  const draw = () => stageRef.current?.render(modelRef.current, focusedRef.current)
  const sync = () => {
    setState(snapshot(modelRef.current))
    draw()
  }

  useEffect(() => {
    const previousTitle = document.title
    document.title = "Hunger Badge · Don't Starve Together"
    let cancelled = false
    let observer: ResizeObserver | undefined
    loadBadgeAssets().then(assets => {
      if (cancelled || !canvasRef.current || !viewportRef.current) return
      const stage = createBadgeStage(canvasRef.current, assets)
      stageRef.current = stage
      const resize = () => {
        const viewport = viewportRef.current!
        stage.resize(viewport.clientWidth, viewport.clientHeight)
        stage.render(modelRef.current, focusedRef.current)
      }
      observer = new ResizeObserver(resize)
      observer.observe(viewportRef.current)
      resize()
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
      // Clamp long frames (background tabs) so the simulation does not jump.
      modelRef.current.advance(Math.max(0, Math.min(now - previous, 250)))
      previous = now
      draw()
      if (now - lastUpdate >= 80) {
        setState(snapshot(modelRef.current))
        lastUpdate = now
      }
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [ready])

  const toggleTag = (tag: BadgeTag) => {
    const tags = modelRef.current.tags
    if (tags.has(tag)) tags.delete(tag)
    else tags.add(tag)
    sync()
  }
  const change = (amount: number) => {
    modelRef.current.delta(amount, false)
    sync()
  }
  const togglePaused = () => {
    modelRef.current.serverPaused = !modelRef.current.serverPaused
    sync()
  }
  const reset = () => {
    modelRef.current = new HungerBadgeModel()
    sync()
  }
  const showNumber = (show: boolean) => {
    focusedRef.current = show
    draw()
  }

  const tagButton = (tag: BadgeTag) => <button key={tag} className={styles.tag} aria-pressed={state.tags.has(tag)} onClick={() => toggleTag(tag)}>
    <i aria-hidden="true" />{TAG_LABELS[tag]}<code>{tag}</code>
  </button>

  return <main className={styles.page} data-arrow={state.arrow} data-warning={state.warning}>
    <header className={styles.header}>
      <div><p>DON&apos;T STARVE TOGETHER</p><h1>HUNGER BADGE</h1></div>
      <span className={styles.interval}><i />{state.paused ? "Server paused" : "30 ticks per second"}</span>
    </header>

    <section className={styles.showcase} aria-label="Hunger badge">
      <div className={styles.badgeStage} ref={viewportRef} role="img" tabIndex={0}
        aria-label={`Hunger ${state.value} of ${HUNGER_MAX}, ${arrow.title}`}
        onMouseEnter={() => showNumber(true)} onMouseLeave={() => showNumber(false)}
        onFocus={() => showNumber(true)} onBlur={() => showNumber(false)}>
        <canvas ref={canvasRef} aria-hidden="true" data-state={error ? "error" : ready ? "ready" : "loading"} />
        {!ready && <p className={styles.loading} role="status">{error ? `Badge could not load: ${error}` : "Loading badge…"}</p>}
      </div>
      <div className={styles.arrowHeading}>
        <span className={styles.value}>{String(state.value).padStart(3, "0")} / {HUNGER_MAX}</span>
        <h2>{state.warning ? "Starving" : arrow.title}</h2>
        <p>{state.warning ? "Hunger is empty — the warning pulse loops" : state.tracking ? `Gain and drain both active · tracking ${state.tracking} ticks` : arrow.caption}</p>
      </div>
    </section>

    <footer className={styles.footer}>
      <span className={styles.track} aria-hidden="true"><i style={{ width: `${state.percent * 100}%` }} /></span>
      <div className={styles.groups}>
        <div><h3>Gain</h3>{GAIN_TAGS.map(tagButton)}</div>
        <div><h3>Drain</h3>{DRAIN_TAGS.map(tagButton)}</div>
      </div>
      <div className={styles.controls}>
        <div>
          <button onClick={() => change(25)} disabled={!ready}><span aria-hidden="true">+</span>Eat 25</button>
          <button onClick={() => change(-25)} disabled={!ready}><span aria-hidden="true">−</span>Lose 25</button>
        </div>
        <div>
          <button onClick={togglePaused} disabled={!ready} aria-pressed={state.paused}><span aria-hidden="true">{state.paused ? "▷" : "Ⅱ"}</span>{state.paused ? "Unpause" : "Pause server"}</button>
          <button onClick={reset} disabled={!ready}><span aria-hidden="true">↻</span>Reset</button>
        </div>
      </div>
    </footer>
  </main>
}
