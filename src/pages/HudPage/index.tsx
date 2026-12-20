import { useEffect, useRef, useState, type CSSProperties } from "react"
import { createClockStage, loadClockAssets } from "../UIClockPage/ClockStage"
import { getClockTime } from "../UIClockPage/clockTimeline"
import { createBadgeStage as createHungerStage, loadBadgeAssets as loadHungerAssets } from "../HungerBadgePage/BadgeStage"
import { HungerBadgeModel } from "../HungerBadgePage/hungerModel"
import { createBadgeStage as createHealthStage, loadBadgeAssets as loadHealthAssets } from "../HealthBadgePage/BadgeStage"
import { HealthBadgeModel } from "../HealthBadgePage/healthModel"
import { createBadgeStage as createSanityStage, loadBadgeAssets as loadSanityAssets } from "../SanityBadgePage/BadgeStage"
import { SanityBadgeModel, type SanityMode } from "../SanityBadgePage/sanityModel"
import styles from "./style.module.css"

// constants.lua
const RESOLUTION_X = 1280
const RESOLUTION_Y = 720
const MAX_HUD_SCALE = 1.25

// controls.lua (single player): topright_root → sidepanel(-80,-60) → clock(0,0) / StatusDisplays(0,-110)
// statusdisplays.lua: stomach column2(-40,20), heart column4(40,20), brain column3(0,-40)
// Lua UI coordinates: +y is up, relative to the top-right anchor.
const SIDEPANEL = { x: -80, y: -60 }
const STATUS = { x: SIDEPANEL.x, y: SIDEPANEL.y - 110 }
type Slot = { x: number, y: number, w: number, h: number, offsetX?: number }
const SLOTS = {
  // Badge stages draw in game units, centred in a square canvas `w` units wide.
  brain: { x: STATUS.x + 0, y: STATUS.y - 40, w: 150, h: 150 },
  stomach: { x: STATUS.x - 40, y: STATUS.y + 20, w: 100, h: 100 },
  heart: { x: STATUS.x + 40, y: STATUS.y + 20, w: 130, h: 130 },
  // ClockStage draws the clock 20 units right of its canvas centre in a 260×220 unit space.
  clock: { x: SIDEPANEL.x, y: SIDEPANEL.y, w: 260, h: 220, offsetX: -20 },
} satisfies Record<string, Slot>
type SlotName = keyof typeof SLOTS
// Child order: StatusDisplays (brain, stomach, heart) is added to sidepanel before the clock.
const Z_ORDER: SlotName[] = ["brain", "stomach", "heart", "clock"]
const BADGE_RADIUS = 34

// components/sanity.lua LIGHT_SANITY_DRAINS (TUNING with day_time 300, night_time 60)
type Light = "light" | "dim" | "dark"
const LIGHT_DRAINS: Record<SanityMode, { day: number } & Record<Light, number>> = {
  insanity: { day: 0, light: -100 / (60 * 20), dim: -100 / (60 * 20), dark: -100 / (60 * 2) },
  lunacy: { day: 100 / (300 * 32), light: 0, dim: 0, dark: -100 / (60 * 10) },
}

type Snapshot = ReturnType<typeof snapshot>
function snapshot(models: { hunger: HungerBadgeModel, health: HealthBadgeModel, sanity: SanityBadgeModel }, elapsed: number) {
  const time = getClockTime(elapsed)
  return {
    phase: time.phase,
    day: time.day,
    hunger: Math.ceil(models.hunger.percent * 150),
    health: Math.ceil(models.health.percent * 150),
    sanity: Math.ceil(models.sanity.percent * 200),
    sanityRate: models.sanity.rate,
    mode: models.sanity.mode,
    starving: models.health.has("starving"),
    paused: models.hunger.serverPaused,
  }
}

export default function HudPage() {
  const screenRef = useRef<HTMLDivElement>(null)
  const canvasRefs = useRef<Partial<Record<SlotName, HTMLCanvasElement | null>>>({})
  const hitRefs = useRef<Partial<Record<SlotName, HTMLDivElement | null>>>({})
  const modelsRef = useRef({ hunger: new HungerBadgeModel(), health: new HealthBadgeModel(), sanity: new SanityBadgeModel() })
  const elapsedRef = useRef(0)
  const focusRef = useRef<SlotName | undefined>()
  const showAllRef = useRef(false)
  const settingsRef = useRef({ hudSize: 1, light: "light" as Light })
  const relayoutRef = useRef<() => void>(() => { })
  const [ready, setReady] = useState(false)
  const [error, setError] = useState("")
  const [hudSize, setHudSize] = useState(1)
  const [light, setLight] = useState<Light>("light")
  const [showAll, setShowAll] = useState(false)
  const [scale, setScale] = useState(1)
  const [state, setState] = useState<Snapshot>(() => snapshot(modelsRef.current, 0))

  useEffect(() => {
    const previousTitle = document.title
    document.title = "HUD · Don't Starve Together"
    let cancelled = false
    let observer: ResizeObserver | undefined
    let request = 0
    Promise.all([loadClockAssets(), loadHungerAssets(), loadHealthAssets(), loadSanityAssets()]).then(([clockAssets, hungerAssets, healthAssets, sanityAssets]) => {
      const canvases = canvasRefs.current
      if (cancelled || !screenRef.current || !canvases.clock || !canvases.stomach || !canvases.heart || !canvases.brain) return
      const stages = {
        clock: createClockStage(canvases.clock, clockAssets),
        stomach: createHungerStage(canvases.stomach, hungerAssets),
        heart: createHealthStage(canvases.heart, healthAssets),
        brain: createSanityStage(canvases.brain, sanityAssets),
      }
      const render = () => {
        const models = modelsRef.current
        const focus = focusRef.current
        const all = showAllRef.current
        stages.clock.render(elapsedRef.current, focus === "clock")
        stages.stomach.render(models.hunger, all || focus === "stomach")
        stages.heart.render(models.health, all || focus === "heart")
        stages.brain.render(models.sanity, all || focus === "brain")
      }

      // SCALEMODE_PROPORTIONAL with SetMaxPropUpscale(MAX_HUD_SCALE), then tr_scale_root:SetScale(GetHUDScale()).
      const layout = () => {
        const screen = screenRef.current!
        const width = screen.clientWidth
        const height = screen.clientHeight
        const k = Math.min(width / RESOLUTION_X, height / RESOLUTION_Y, MAX_HUD_SCALE) * settingsRef.current.hudSize
        for (const name of Z_ORDER) {
          const slot: Slot = SLOTS[name]
          const canvas = canvases[name]!
          const centerX = width + (slot.x + (slot.offsetX ?? 0)) * k
          const centerY = -slot.y * k
          Object.assign(canvas.style, {
            left: `${centerX - slot.w * k / 2}px`, top: `${centerY - slot.h * k / 2}px`,
            width: `${slot.w * k}px`, height: `${slot.h * k}px`,
          })
          stages[name].resize(slot.w * k, slot.h * k)
          const hit = hitRefs.current[name]
          if (hit) {
            const radius = (name === "clock" ? 70 : BADGE_RADIUS) * k
            Object.assign(hit.style, {
              left: `${width + slot.x * k - radius}px`, top: `${-slot.y * k - radius}px`,
              width: `${radius * 2}px`, height: `${radius * 2}px`,
            })
          }
        }
        setScale(k)
        render()
      }
      relayoutRef.current = layout
      observer = new ResizeObserver(layout)
      observer.observe(screenRef.current)
      layout()
      setReady(true)

      let previous = performance.now()
      let lastUpdate = 0
      const tick = (now: number) => {
        const dt = Math.max(0, Math.min(now - previous, 250))
        previous = now
        const models = modelsRef.current
        if (!models.hunger.serverPaused) {
          elapsedRef.current += dt
          // World links: the clock phase and light level drive sanity; an empty stomach starves health.
          const phase = getClockTime(elapsedRef.current).phase
          const drains = LIGHT_DRAINS[models.sanity.mode]
          models.sanity.rate = phase === "day" ? drains.day : drains[settingsRef.current.light]
          if (models.hunger.current <= 0) models.health.conditions.add("starving")
          else models.health.conditions.delete("starving")
        }
        models.hunger.advance(dt)
        models.health.advance(dt)
        models.sanity.advance(dt)
        render()
        if (now - lastUpdate >= 100) {
          setState(snapshot(models, elapsedRef.current))
          lastUpdate = now
        }
        request = requestAnimationFrame(tick)
      }
      request = requestAnimationFrame(tick)
    }).catch(reason => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : String(reason))
    })
    return () => {
      cancelled = true
      observer?.disconnect()
      cancelAnimationFrame(request)
      document.title = previousTitle
    }
  }, [])

  const models = modelsRef.current
  const act = (action: () => void) => {
    action()
    setState(snapshot(models, elapsedRef.current))
  }
  const togglePaused = () => act(() => {
    const paused = !models.hunger.serverPaused
    models.hunger.serverPaused = models.health.serverPaused = models.sanity.serverPaused = paused
  })
  const reset = () => act(() => {
    modelsRef.current = { hunger: new HungerBadgeModel(), health: new HealthBadgeModel(), sanity: new SanityBadgeModel() }
    elapsedRef.current = 0
  })
  const changeHudSize = (value: number) => {
    settingsRef.current.hudSize = value
    setHudSize(value)
    relayoutRef.current()
  }
  const changeLight = (value: Light) => {
    settingsRef.current.light = value
    setLight(value)
  }
  const toggleShowAll = () => {
    showAllRef.current = !showAllRef.current
    setShowAll(showAllRef.current)
  }

  return <main className={styles.page} data-phase={state.phase} data-light={light}>
    <div className={styles.screen} ref={screenRef}>
      {Z_ORDER.map((name, index) => <canvas key={name} ref={element => { canvasRefs.current[name] = element }} className={styles.layer} style={{ zIndex: index + 1 } as CSSProperties} aria-hidden="true" />)}
      {Z_ORDER.map(name => <div key={name} ref={element => { hitRefs.current[name] = element }} className={styles.hit} tabIndex={0}
        role="img" aria-label={name === "clock" ? `Day ${state.day}, ${state.phase}` : name === "stomach" ? `Hunger ${state.hunger}` : name === "heart" ? `Health ${state.health}` : `Sanity ${state.sanity}`}
        onMouseEnter={() => { focusRef.current = name }} onMouseLeave={() => { focusRef.current = undefined }}
        onFocus={() => { focusRef.current = name }} onBlur={() => { focusRef.current = undefined }} />)}
      {!ready && <p className={styles.loading} role="status">{error ? `HUD could not load: ${error}` : "Loading HUD…"}</p>}
    </div>

    <aside className={styles.panel} aria-label="HUD controls">
      <header>
        <p>DON&apos;T STARVE TOGETHER</p>
        <h1>HUD</h1>
        <span>Day {state.day} · {state.phase} · scale {scale.toFixed(2)}</span>
      </header>

      <dl className={styles.stats}>
        <div><dt>Hunger</dt><dd>{state.hunger}<small>/150</small></dd></div>
        <div><dt>Health</dt><dd>{state.health}<small>/150</small></dd></div>
        <div><dt>{state.mode === "lunacy" ? "Enlight." : "Sanity"}</dt><dd>{state.sanity}<small>/200</small></dd></div>
      </dl>
      <p className={styles.links}>
        Sanity rate <code>{state.sanityRate >= 0 ? "+" : ""}{state.sanityRate.toFixed(3)}/s</code>
        {state.starving && <> · <strong>starving</strong></>}
      </p>

      <label className={styles.slider}>
        <span>HUD size <code>GetHUDScale()</code></span>
        <input type="range" min={.75} max={1.1} step={.05} value={hudSize} onChange={event => changeHudSize(Number(event.target.value))} />
        <output>{hudSize.toFixed(2)}</output>
      </label>

      <div className={styles.group}>
        <span>Light at night</span>
        <div role="radiogroup" aria-label="Light at night">
          {(["light", "dim", "dark"] as const).map(item => <button key={item} role="radio" aria-checked={light === item} onClick={() => changeLight(item)}>{item}</button>)}
        </div>
      </div>
      <div className={styles.group}>
        <span>Sanity mode</span>
        <div role="radiogroup" aria-label="Sanity mode">
          {(["insanity", "lunacy"] as const).map(item => <button key={item} role="radio" aria-checked={state.mode === item} onClick={() => act(() => models.sanity.setMode(item))}>{item === "insanity" ? "sanity" : "lunacy"}</button>)}
        </div>
      </div>

      <div className={styles.actions}>
        <button onClick={() => act(() => models.hunger.delta(25, false))}>Eat +25</button>
        <button onClick={() => act(() => models.health.healthDelta(-25, false))}>Hit −25</button>
        <button onClick={() => act(() => models.health.healthDelta(25, false))}>Heal +25</button>
        <button onClick={() => act(() => models.sanity.doDelta(25))}>Sanity +25</button>
        <button onClick={() => act(() => models.sanity.doDelta(-25))}>Sanity −25</button>
        <button aria-pressed={showAll} onClick={toggleShowAll}>Show numbers</button>
        <button aria-pressed={state.paused} onClick={togglePaused}>{state.paused ? "Unpause" : "Pause"}</button>
        <button onClick={reset}>Reset</button>
      </div>

      <nav className={styles.links} aria-label="Component pages">
        <a href="/uiclock">Clock</a> · <a href="/hungerbadge">Hunger</a> · <a href="/healthbadge">Health</a> · <a href="/sanitybadge">Sanity</a>
      </nav>
    </aside>
  </main>
}
