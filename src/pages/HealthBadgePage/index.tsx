import { useEffect, useRef, useState } from "react"
import { createBadgeStage, loadBadgeAssets } from "./BadgeStage"
import { BUFFS, DOWN_CONDITIONS, HEALTH_MAX, HealthBadgeModel, SHIELD_MAX, UP_CONDITIONS, type Buff, type Condition, type EffigyType } from "./healthModel"
import styles from "./style.module.css"

const CONDITION_LABELS: Record<Condition, string> = {
  freezing: "Freezing",
  overheating: "Overheating",
  heatresistant: "Heat resistant",
  fire: "Fire damage",
  lunarburn: "Lunar burn",
  starving: "Starving",
  acid: "Acid sizzling",
  corrosive: "Corrosive debuff",
  sleephealing: "Sleep healing",
  hot: "Health regen",
  smallhot: "Small health regen",
  regenequip: "Regen equipment",
  wintersfeastbuff: "Winter's Feast buff",
}
const CONDITION_CODES: Record<Condition, string> = {
  freezing: "IsFreezing()",
  overheating: "IsOverheating()",
  heatresistant: "heatresistant",
  fire: "IsTakingFireDamageFull()",
  lunarburn: "HasLunarBurnDamage()",
  starving: "hunger:IsStarving()",
  acid: "isacidsizzling",
  corrosive: "startcorrosivedebuff",
  sleephealing: "issleephealing",
  hot: "starthealthregen",
  smallhot: "startsmallhealthregen",
  regenequip: "EquipHasTag(\"regen\")",
  wintersfeastbuff: "wintersfeastbuff",
}
const BUFF_LABELS: Record<Buff, string> = {
  slowregen: "Revenant Restorative",
  fastregen: "Spectral Cure-All",
  attack: "Vigor Mortis",
  speed: "Fast Fade",
  shield: "Unyielding Draught",
  retaliation: "Distilled Vengeance",
  revive: "Ghostly Vessel",
}

const arrowTitle = (anim: string) => anim === "neutral" ? "Neutral"
  : anim.startsWith("arrow_loop_increase") ? (anim.endsWith("_most") ? "Increasing fast" : "Increasing")
  : anim.endsWith("_more") ? "Decreasing" : "Decreasing fast"

type Snapshot = ReturnType<typeof snapshot>
function snapshot(model: HealthBadgeModel) {
  return {
    value: Math.ceil(model.percent * HEALTH_MAX),
    percent: model.percent,
    penalty: model.penalty,
    arrow: model.arrowDir,
    warning: model.warningShown,
    conditions: new Set(model.conditions),
    buff: model.buffSymbol,
    effigy: model.effigyActive,
    wxShield: model.wxShield,
    shield: Math.ceil(model.shield),
    canShieldCharge: model.canShieldCharge,
    paused: model.serverPaused,
  }
}

export default function HealthBadgePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<ReturnType<typeof createBadgeStage>>()
  const modelRef = useRef(new HealthBadgeModel())
  const focusedRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState("")
  const [state, setState] = useState<Snapshot>(() => snapshot(modelRef.current))

  const draw = () => stageRef.current?.render(modelRef.current, focusedRef.current)
  const update = (action: (model: HealthBadgeModel) => void) => {
    action(modelRef.current)
    setState(snapshot(modelRef.current))
    draw()
  }

  useEffect(() => {
    const previousTitle = document.title
    document.title = "Health Badge · Don't Starve Together"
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

  const toggleCondition = (condition: Condition) => update(model => {
    if (condition === "acid") model.setAcid(!model.has("acid"))
    else if (model.conditions.has(condition)) model.conditions.delete(condition)
    else model.conditions.add(condition)
  })
  const toggleEffigy = (type: EffigyType) => update(model => {
    if (model.effigyActive === type) model.hideEffigy(type)
    else {
      if (model.effigyActive) model.hideEffigy(model.effigyActive)
      model.showEffigy(type)
    }
  })
  const showNumber = (show: boolean) => {
    focusedRef.current = show
    draw()
  }

  const conditionButton = (condition: Condition) => <button key={condition} className={styles.tag} aria-pressed={state.conditions.has(condition)} onClick={() => toggleCondition(condition)}>
    <i aria-hidden="true" />{CONDITION_LABELS[condition]}<code>{CONDITION_CODES[condition]}</code>
  </button>

  const title = state.warning ? "Low health" : arrowTitle(state.arrow)
  const caption = state.warning ? "At or below 33% — the warning pulse loops"
    : state.arrow === "neutral" ? (state.conditions.size && state.percent >= 1 - state.penalty ? "Healing is hidden while not hurt" : "No arrow")
      : state.arrow

  return <main className={styles.page} data-arrow={state.arrow} data-warning={state.warning}>
    <header className={styles.header}>
      <div><p>DON&apos;T STARVE TOGETHER</p><h1>HEALTH BADGE</h1></div>
      <span className={styles.interval}><i />{state.paused ? "Server paused" : "30 ticks per second"}</span>
    </header>

    <section className={styles.showcase} aria-label="Health badge">
      <div className={styles.badgeStage} ref={viewportRef} role="img" tabIndex={0}
        aria-label={`Health ${state.value} of ${HEALTH_MAX}, ${title}`}
        onMouseEnter={() => showNumber(true)} onMouseLeave={() => showNumber(false)}
        onFocus={() => showNumber(true)} onBlur={() => showNumber(false)}>
        <canvas ref={canvasRef} aria-hidden="true" data-state={error ? "error" : ready ? "ready" : "loading"} />
        {!ready && <p className={styles.loading} role="status">{error ? `Badge could not load: ${error}` : "Loading badge…"}</p>}
      </div>
      <div className={styles.arrowHeading}>
        <span className={styles.value}>{String(state.value).padStart(3, "0")} / {HEALTH_MAX}{state.penalty > 0 && ` · −${Math.round(state.penalty * 100)}% MAX`}{state.wxShield && ` · SHIELD ${state.shield}`}</span>
        <h2>{title}</h2>
        <p>{caption}</p>
      </div>
    </section>

    <footer className={styles.footer}>
      <span className={styles.track} aria-hidden="true">
        <i style={{ width: `${state.percent * 100}%` }} />
        <b style={{ width: `${state.penalty * 100}%` }} />
      </span>
      <div className={styles.groups}>
        <div><h3>Down</h3>{[...DOWN_CONDITIONS, "heatresistant" as const].map(conditionButton)}</div>
        <div><h3>Up</h3>{UP_CONDITIONS.map(conditionButton)}</div>
      </div>
      <div className={styles.groups}>
        <div>
          <h3>Elixir buff</h3>
          <div className={styles.chips}>
            <button aria-pressed={state.buff === 0} onClick={() => update(model => model.showBuff(0))}>None</button>
            {BUFFS.map(buff => <button key={buff} aria-pressed={state.buff === buff} title={`ghostlyelixir_${buff}_buff`} onClick={() => update(model => model.showBuff(buff))}>{BUFF_LABELS[buff]}</button>)}
          </div>
        </div>
        <div>
          <h3>Resurrect &amp; WX-78</h3>
          <div className={styles.chips}>
            <button aria-pressed={state.effigy === "effigy"} onClick={() => toggleEffigy("effigy")}>Meat Effigy</button>
            <button aria-pressed={state.effigy === "grave"} onClick={() => toggleEffigy("grave")}>Wendy gravestone</button>
            <button aria-pressed={state.wxShield} disabled={state.wxShield} onClick={() => update(model => model.addWxShield())}>{state.wxShield ? "Shield added" : "Add WX shield"}</button>
            {state.wxShield && <>
              <button onClick={() => update(model => model.setShield(model.shield + 10))} disabled={state.shield >= SHIELD_MAX}>Shield +10</button>
              <button onClick={() => update(model => model.setShield(model.shield - 10))} disabled={state.shield <= 0}>Shield −10</button>
              <button aria-pressed={state.canShieldCharge} onClick={() => update(model => model.setCanShieldCharge(!model.canShieldCharge))}>Can charge</button>
            </>}
          </div>
        </div>
      </div>
      <div className={styles.controls}>
        <div>
          <button onClick={() => update(model => model.healthDelta(25, false))} disabled={!ready}><span aria-hidden="true">+</span>Heal 25</button>
          <button onClick={() => update(model => model.healthDelta(-25, false))} disabled={!ready}><span aria-hidden="true">−</span>Hit 25</button>
          <button onClick={() => update(model => model.setPenalty(model.penalty + .25))} disabled={!ready || state.penalty >= .75}>Penalty +25%</button>
          <button onClick={() => update(model => model.setPenalty(model.penalty - .25))} disabled={!ready || state.penalty <= 0}>Penalty −25%</button>
        </div>
        <div>
          <button onClick={() => update(model => { model.serverPaused = !model.serverPaused })} disabled={!ready} aria-pressed={state.paused}><span aria-hidden="true">{state.paused ? "▷" : "Ⅱ"}</span>{state.paused ? "Unpause" : "Pause"}</button>
          <button onClick={() => update(() => { modelRef.current = new HealthBadgeModel() })} disabled={!ready}><span aria-hidden="true">↻</span>Reset</button>
        </div>
      </div>
    </footer>
  </main>
}
