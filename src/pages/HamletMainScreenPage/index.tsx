import { useEffect, useRef, useState } from "react"
import elsewhereKeyArt from "../../assets/1920px-DSE_key_art.jpg"
import { KleiAnimationAsset, loadKleiAnimationAsset, type Animation } from "../GeneratingWorldPage/kleiAnimation"
import AtlasSprite from "../MainScreenPage/AtlasSprite"
import mainStyles from "../MainScreenPage/style.module.css"
import { createHamletStage, type HamletStage } from "./HamletStage"
import styles from "./style.module.css"

const ASSET_ROOT = "/hamlet-assets/ui"
const HAMLET_GREEN: [number, number, number] = [87 / 255, 164 / 255, 86 / 255]
const PIG_ACTIONS = ["idle_happy", "emote_hat", "emote_bow"]

const randomPigDelay = () => 2 + Math.floor(Math.random() * 4)

const ASSETS = [
  ["直接", "70–71", "images/ui.xml", "bg_plain.tex", "全屏背景并乘以 BGCOLOURS.GREEN"],
  ["动画", "84–89", "anim/hamlet_title_shield.zip", "title_hamlet · idle", "Hamlet 中央标题与装饰框"],
  ["直接", "118", "images/ui.xml", "update_banner.tex", "标题动画上的版本横幅"],
  ["动画", "170–176 / 632–642", "anim/corner_dude_townspig.zip", "idle → 随机 idle_happy / emote_hat / emote_bow", "左下角城镇猪角色；动作结束后回到 idle"],
  ["直接", "186", "images/globalpanels.xml", "panel.tex", "左上角 MOTD 面板"],
  ["间接", "Menu", "images/ui.xml", "button*.tex", "主菜单、论坛和商店按钮"],
  ["声音", "616", "dontstarve_DLC003/music", "theme", "Hamlet 主菜单循环音乐"],
  ["条件", "611–613", "movies", "intro.ogv", "非 PS4 首次启动影片"],
]

function HamletButton({ label, focused, onClick }: { label: string; focused?: boolean; onClick: () => void }) {
  const [hovered, setHovered] = useState(false)
  const active = focused || hovered
  return (
    <button
      className={`${styles.gameButton} ${active ? styles.gameButtonFocused : ""}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      onClick={onClick}
    >
      <AtlasSprite assetRoot={ASSET_ROOT} atlas="ui" sprite={active ? "button_over.tex" : "button.tex"} />
      <span>{label}</span>
    </button>
  )
}

function HamletLinkButton({ label, href }: { label: string; href: string }) {
  const [hovered, setHovered] = useState(false)
  return (
    <a
      className={`${styles.gameButton} ${hovered ? styles.gameButtonFocused : ""}`}
      href={href}
      target="_blank"
      rel="noreferrer"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <AtlasSprite assetRoot={ASSET_ROOT} atlas="ui" sprite={hovered ? "button_over.tex" : "button.tex"} />
      <span>{label}</span>
    </a>
  )
}

export default function HamletMainScreenPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HamletStage>()
  const titleAssetRef = useRef<KleiAnimationAsset>()
  const characterAssetRef = useRef<KleiAnimationAsset>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("DLC0003 MainScreen:DoInit() · HAMLET FRONTEND")
  const [showExit, setShowExit] = useState(false)
  const [viewportSize, setViewportSize] = useState({ width: 1280, height: 720 })

  useEffect(() => {
    document.title = "Hamlet MainScreen.lua · Animation Archive"
    Promise.all([
      loadKleiAnimationAsset("/hamlet-assets/hamlet-title"),
      loadKleiAnimationAsset("/hamlet-assets/corner-dude"),
    ]).then(([titleAsset, characterAsset]) => {
      titleAssetRef.current = titleAsset
      characterAssetRef.current = characterAsset
      setLoading(false)
    }).catch(reason => {
      setError(reason instanceof Error ? reason.message : String(reason))
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const observer = new ResizeObserver(([entry]) => {
      setViewportSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const titleAsset = titleAssetRef.current
    const characterAsset = characterAssetRef.current
    if (loading || !canvas || !titleAsset || !characterAsset) return
    const stage = createHamletStage(canvas, titleAsset, characterAsset)
    stage.resize(viewportSize.width, viewportSize.height)
    stageRef.current = stage
    return () => {
      stage.dispose()
      if (stageRef.current === stage) stageRef.current = undefined
    }
  }, [loading])

  useEffect(() => {
    stageRef.current?.resize(viewportSize.width, viewportSize.height)
  }, [viewportSize])

  useEffect(() => {
    let request = 0
    let previous = performance.now()
    let titleFrame = 0
    let characterFrame = 0
    let titleAccumulator = 0
    let characterAccumulator = 0
    let characterAnimation: Animation | undefined
    let nextPigAction = randomPigDelay()
    const tick = (time: number) => {
      const titleAsset = titleAssetRef.current
      const characterAsset = characterAssetRef.current
      const stage = stageRef.current
      const elapsed = Math.min(100, time - previous)
      if (titleAsset && characterAsset && stage) {
        const idleAnimation = characterAsset.animations.find(animation => animation.name === "idle") || characterAsset.animation
        if (!characterAnimation) characterAnimation = idleAnimation

        nextPigAction -= elapsed / 1000
        if (nextPigAction <= 0) {
          const actionName = PIG_ACTIONS[Math.floor(Math.random() * PIG_ACTIONS.length)]
          characterAnimation = characterAsset.animations.find(animation => animation.name === actionName) || idleAnimation
          characterFrame = 0
          characterAccumulator = 0
          nextPigAction = randomPigDelay()
        }

        titleAccumulator += elapsed * titleAsset.animation.framerate / 1000
        characterAccumulator += elapsed * characterAnimation.framerate / 1000
        if (titleAccumulator >= 1) {
          const advanced = Math.floor(titleAccumulator)
          titleAccumulator -= advanced
          titleFrame = (titleFrame + advanced) % titleAsset.animation.frames.length
        }
        if (characterAccumulator >= 1) {
          const advanced = Math.floor(characterAccumulator)
          characterAccumulator -= advanced
          const nextFrame = characterFrame + advanced
          if (characterAnimation !== idleAnimation && nextFrame >= characterAnimation.frames.length) {
            const completedLength = characterAnimation.frames.length
            characterAnimation = idleAnimation
            characterFrame = (nextFrame - completedLength) % idleAnimation.frames.length
          } else {
            characterFrame = nextFrame % characterAnimation.frames.length
          }
        }
        stage.render(titleFrame, characterAnimation, characterFrame)
      }
      previous = time
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [loading])

  const runAction = (action: string) => {
    if (action === "退出") {
      setShowExit(true)
      return
    }
    const calls: Record<string, string> = {
      "开始游戏！": "TheFrontEnd:PushScreen(LoadGameScreen())",
      "模组": "TheFrontEnd:PushScreen(ModsScreen(...))",
      "选项": "MainScreen:DoOptionsMenu()",
      "论坛": "MainScreen:Forums() · Hamlet community forum",
    }
    setNotice(calls[action])
  }

  return (
    <main className={`${mainStyles.page} ${styles.page}`}>
      <header className={mainStyles.header}>
        <div>
          <span className={mainStyles.kicker}>DLC0003 · LUA SCREEN RECONSTRUCTION · 004</span>
          <h1>HAMLET / MAINSCREEN.LUA</h1>
        </div>
        <div className={mainStyles.headerMeta}>
          <span>DON&apos;T STARVE · HAMLET DLC</span>
          <span>2 LIVE ANIMATIONS · ORIGINAL KTEX</span>
        </div>
      </header>

      <section className={mainStyles.showcase}>
        <div className={mainStyles.showcaseTopline}>
          <span>DLC0003 FRONTEND</span>
          <span className={mainStyles.live}><i /> TITLE_HAMLET + TOWNSPIG · LIVE</span>
        </div>

        <div className={`${mainStyles.gameViewport} ${styles.gameViewport}`} ref={viewportRef}>
          <AtlasSprite
            assetRoot={ASSET_ROOT}
            atlas="ui"
            sprite="bg_plain.tex"
            className={mainStyles.gameBackground}
            tint={HAMLET_GREEN}
            alt="Hamlet 绿色主菜单背景"
          />
          <div className={mainStyles.paperNoise} />
          <canvas className={styles.animationCanvas} ref={canvasRef} aria-label="Hamlet 标题与城镇猪动画" />

          <div className={styles.watermark}>猪镇抢先体验 · 测试分支 · 正在开发中</div>

          <div className={styles.updateBanner}>
            <AtlasSprite assetRoot={ASSET_ROOT} atlas="ui" sprite="update_banner.tex" />
            <span>由死亡来定义冒险</span>
          </div>

          <section className={styles.motd} aria-label="Don't Starve: Elsewhere">
            <AtlasSprite assetRoot={ASSET_ROOT} atlas="globalpanels" sprite="panel.tex" />
            <img src={elsewhereKeyArt} alt="Don't Starve: Elsewhere" />
            <div className={styles.motdButton}>
              <HamletLinkButton
                label="Elsewhere"
                href="https://store.steampowered.com/app/2239770/Dont_Starve_Elsewhere/"
              />
            </div>
          </section>

          <nav className={styles.menu} aria-label="Hamlet 主菜单">
            {["开始游戏！", "模组", "选项", "退出"].map((label, index) => (
              <HamletButton key={label} label={label} focused={index === 0} onClick={() => runAction(label)} />
            ))}
          </nav>
          <div className={styles.forum}><HamletButton label="论坛" onClick={() => runAction("论坛")} /></div>

          <div className={styles.runtime}>{notice}</div>
          {loading && <div className={styles.loading}><i /><span>LOADING DLC0003 ANIMATION ASSETS</span></div>}
          {error && <div className={styles.loading}><b>资源载入失败</b><span>{error}</span></div>}

          {showExit && (
            <div className={mainStyles.dialogBackdrop} role="presentation" onClick={() => setShowExit(false)}>
              <div className={mainStyles.dialog} role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
                <h2>确定要退出吗？</h2>
                <p>网页展示不会真正关闭游戏。</p>
                <div>
                  <HamletButton label="是" onClick={() => { setShowExit(false); setNotice("RequestShutdown()") }} />
                  <HamletButton label="否" onClick={() => setShowExit(false)} />
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className={mainStyles.assetSection}>
        <div className={mainStyles.sectionHeading}>
          <div><span>01</span><h2>Hamlet 资源调用图谱</h2></div>
          <p>DLC0003 同名脚本覆盖基础版 MainScreen，并替换背景色、标题动画、角色动画与音乐事件。</p>
        </div>
        <div className={mainStyles.assetTable}>
          <div className={mainStyles.tableHead}><span>类型</span><span>来源</span><span>图集 / 事件</span><span>用途</span></div>
          {ASSETS.map(([kind, line, atlas, item, use]) => (
            <div className={mainStyles.assetRow} key={`${atlas}-${item}`}>
              <span><i data-kind={kind} />{kind}</span>
              <span>LINE {line}</span>
              <span><b>{atlas}</b><code>{item}</code></span>
              <span>{use}</span>
            </div>
          ))}
        </div>
      </section>

      <footer className={mainStyles.footer}>
        <span>ASSET ARCHIVE · SOURCE-DRIVEN WEB STUDY</span>
        <span>DLC0003 / HAMLET MAINSCREEN</span>
      </footer>
    </main>
  )
}
