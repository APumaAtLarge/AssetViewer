import { useEffect, useRef, useState } from "react"
import { createBadgeStage, loadBadgeAssets } from "./BadgeStage"
import { rateScale, SANITY_MAX, SanityBadgeModel, SIM_SPEED, type SanityMode } from "./sanityModel"
import styles from "./style.module.css"

const RATES = [
  { rate: .3, label: "+0.30", scale: "INCREASE_HIGH" },
  { rate: .15, label: "+0.15", scale: "INCREASE_MED" },
  { rate: .05, label: "+0.05", scale: "INCREASE_LOW" },
  { rate: 0, label: "0", scale: "NEUTRAL" },
  { rate: -.05, label: "−0.05", scale: "DECREASE_LOW" },
  { rate: -.2, label: "−0.20", scale: "DECREASE_MED" },
  { rate: -.4, label: "−0.40", scale: "DECREASE_HIGH" },
]

const MODE_DETAILS: Record<SanityMode, { name: string, sane: string, unsane: string }> = {
  insanity: { name: "Sanity", sane: "Sane", unsane: "Insane" },
  lunacy: { name: "Enlightenment", sane: "Not enlightened", unsane: "Enlightened" },
}

type Snapshot = ReturnType<typeof snapshot>
function snapshot(model: SanityBadgeModel) {
  return {
    value: Math.ceil(model.percent * SANITY_MAX),
    percent: model.percent,
    penalty: model.penalty,
    mode: model.mode,
    badgeMode: model.badgeMode,
    sane: model.sane,
    rate: model.rate,
    sleeping: model.sleeping,
    ghostDrain: model.ghostDrain,
    arrow: model.arrowDir,
    warning: model.warningShown,
    paused: model.serverPaused,
  }
}

export default function SanityBadgePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<ReturnType<typeof createBadgeStage>>()
  const modelRef = useRef(new SanityBadgeModel())
  const focusedRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState("")
  const [state, setState] = useState<Snapshot>(() => snapshot(modelRef.current))
  const mode = MODE_DETAILS[state.mode]

  const draw = () => stageRef.current?.render(modelRef.current, focusedRef.current)
  const update = (action: (model: SanityBadgeModel) => void) => {
    action(modelRef.current)
    setState(snapshot(modelRef.current))
    draw()
  }

  useEffect(() => {
    const previousTitle = document.title
    document.title = "Sanity Badge · Don't Starve Together"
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

  const showNumber = (show: boolean) => {
    focusedRef.current = show
    draw()
  }

  const title = state.sane ? mode.sane : mode.unsane
  const caption = state.warning
    ? state.mode === "lunacy" ? "Above 85% — enlightened, the warning pulse loops" : "Below 15% — insane, the warning pulse loops"
    : state.mode === "lunacy" ? "Enlightenment rises as the meter fills" : "Sanity drains as the meter empties"

  return <main className={styles.page} data-mode={state.badgeMode} data-warning={state.warning}>
    <header className={styles.header}>
      <div><p>DON&apos;T STARVE TOGETHER</p><h1>SANITY BADGE</h1></div>
      <span className={styles.interval}><i />{state.paused ? "Server paused" : `World ×${SIM_SPEED} · 30 ticks per second`}</span>
    </header>

    <section className={styles.showcase} aria-label="Sanity badge">
      <div className={styles.badgeStage} ref={viewportRef} role="img" tabIndex={0}
        aria-label={`${mode.name} ${state.value} of ${SANITY_MAX}, ${title}`}
        onMouseEnter={() => showNumber(true)} onMouseLeave={() => showNumber(false)}
        onFocus={() => showNumber(true)} onBlur={() => showNumber(false)}>
        <canvas ref={canvasRef} aria-hidden="true" data-state={error ? "error" : ready ? "ready" : "loading"} />
        {!ready && <p className={styles.loading} role="status">{error ? `Badge could not load: ${error}` : "Loading badge…"}</p>}
      </div>
      <div className={styles.arrowHeading}>
        <span className={styles.value}>{mode.name.toUpperCase()} · {String(state.value).padStart(3, "0")} / {SANITY_MAX}{state.penalty > 0 && ` · −${Math.round(state.penalty * 100)}% MAX`}</span>
        <h2>{title}</h2>
        <p>{caption}</p>
      </div>
    </section>

    <footer className={styles.footer}>
      <span className={styles.track} aria-hidden="true">
        <i style={{ width: `${state.percent * 100}%` }} />
        <b style={{ width: `${state.penalty * 100}%` }} />
      </span>

      <div className={styles.modeSwitch} role="radiogroup" aria-label="Sanity mode">
        {(["insanity", "lunacy"] as const).map(item => <button key={item} role="radio" aria-checked={state.mode === item} onClick={() => update(model => model.setMode(item))}>
          <strong>{MODE_DETAILS[item].name}</strong>
          <code>{item === "insanity" ? "SANITY_MODE_INSANITY" : "SANITY_MODE_LUNACY"}</code>
        </button>)}
      </div>

      <div className={styles.section}>
        <h3>Rate <span>sanity / second → <code>GetRateScale()</code></span></h3>
        <div className={styles.rates}>
          {RATES.map(item => <button key={item.rate} aria-pressed={state.rate === item.rate} onClick={() => update(model => { model.rate = item.rate })}>
            <strong>{item.label}</strong><code>{item.scale}</code>
          </button>)}
        </div>
      </div>

      <div className={styles.section}>
        <h3>State</h3>
        <div className={styles.chips}>
          <button aria-pressed={state.sleeping} onClick={() => update(model => { model.sleeping = !model.sleeping })}>Sleeping <code>HasTag(&quot;sleeping&quot;)</code></button>
          <button aria-pressed={state.ghostDrain} onClick={() => update(model => { model.ghostDrain = !model.ghostDrain })}>Ghost drain <code>IsGhostDrain()</code></button>
        </div>
      </div>

      <div className={styles.controls}>
        <div>
          <button onClick={() => update(model => model.doDelta(25))} disabled={!ready}><span aria-hidden="true">+</span>Gain 25</button>
          <button onClick={() => update(model => model.doDelta(-25))} disabled={!ready}><span aria-hidden="true">−</span>Lose 25</button>
          <button onClick={() => update(model => model.setPenalty(model.penalty + .25))} disabled={!ready || state.penalty >= .75}>Penalty +25%</button>
          <button onClick={() => update(model => model.setPenalty(model.penalty - .25))} disabled={!ready || state.penalty <= 0}>Penalty −25%</button>
        </div>
        <div>
          <button onClick={() => update(model => { model.serverPaused = !model.serverPaused })} disabled={!ready} aria-pressed={state.paused}><span aria-hidden="true">{state.paused ? "▷" : "Ⅱ"}</span>{state.paused ? "Unpause" : "Pause"}</button>
          <button onClick={() => update(() => { modelRef.current = new SanityBadgeModel() })} disabled={!ready}><span aria-hidden="true">↻</span>Reset</button>
        </div>
      </div>
      <p className={styles.note}>Arrow: <code>{state.arrow}</code>{!state.sleeping && rateScale(state.rate) !== state.arrow && " (hidden at the meter's limit)"}</p>
    </footer>
  </main>
}
