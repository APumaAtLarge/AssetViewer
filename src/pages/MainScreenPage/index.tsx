import { useEffect, useState } from "react"
import AtlasSprite from "./AtlasSprite"
import styles from "./style.module.css"

type MenuAction = "play" | "mods" | "options" | "exit" | "forum"

const MAIN_MENU: Array<{ id: MenuAction; label: string; source: string }> = [
  { id: "play", label: "开始游戏！", source: "STRINGS.UI.MAINSCREEN.PLAY" },
  { id: "mods", label: "模组", source: "STRINGS.UI.MAINSCREEN.MODS" },
  { id: "options", label: "选项", source: "STRINGS.UI.MAINSCREEN.OPTIONS" },
  { id: "exit", label: "退出", source: "STRINGS.UI.MAINSCREEN.EXIT" },
]

const ASSETS = [
  { kind: "直接", line: "65", atlas: "images/ui.xml", item: "bg_plain.tex", use: "全屏背景；乘以 BGCOLOURS.RED" },
  { kind: "直接", line: "167", atlas: "images/fepanels.xml", item: "panel_shield.tex", use: "中央主视觉盾牌" },
  { kind: "直接", line: "171", atlas: "images/ui.xml", item: "update_banner.tex", use: "版本名称横幅" },
  { kind: "直接", line: "193", atlas: "images/globalpanels.xml", item: "panel.tex", use: "左侧 MOTD 面板" },
  { kind: "直接", line: "207", atlas: "images/global.xml", item: "square.tex", use: "MOTD 远程图片载入前的占位纹理" },
  { kind: "间接", line: "Menu / ImageButton", atlas: "images/ui.xml", item: "button*.tex", use: "菜单、论坛和商店按钮" },
  { kind: "条件", line: "91", atlas: "images/upgradepanels.xml", item: "DLC_all_promo_button.tex", use: "Windows Steam DLC 入口" },
  { kind: "条件", line: "245", atlas: "images/ui.xml", item: "special_button*.tex", use: "NaCl 购买或赠送按钮" },
  { kind: "动态", line: "632", atlas: "images/motd.xml", item: "motd.tex", use: "联网下载并缓存的公告图" },
  { kind: "条件", line: "609", atlas: "movies", item: "forbidden_knowledge.mp4", use: "PS4 首次启动影片" },
  { kind: "字体", line: "175 / 195 / 200", atlas: "fonts", item: "buttonfont · belisaplumilla100 · stint-ucr50", use: "版本横幅、标题及公告正文" },
]

const MAINSCREEN_TINT: [number, number, number] = [1, 89 / 255, 46 / 255]

function GameButton({ label, focused, onClick }: { label: string; focused?: boolean; onClick: () => void }) {
  const [hovered, setHovered] = useState(false)
  const active = hovered || focused
  return (
    <button
      className={`${styles.gameButton} ${active ? styles.gameButtonFocused : ""}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      onClick={onClick}
    >
      <AtlasSprite atlas="ui" sprite={active ? "button_over.tex" : "button.tex"} />
      <span>{label}</span>
    </button>
  )
}

export default function MainScreenPage() {
  const [notice, setNotice] = useState("页面已按 MainScreen:DoInit() 完成初始化")
  const [showExit, setShowExit] = useState(false)

  useEffect(() => {
    document.title = "MainScreen.lua · Animation Archive"
  }, [])

  const runAction = (action: MenuAction) => {
    if (action === "exit") {
      setShowExit(true)
      return
    }
    const messages: Record<Exclude<MenuAction, "exit">, string> = {
      play: "原脚本：TheFrontEnd:PushScreen(LoadGameScreen())",
      mods: "原脚本：TheFrontEnd:PushScreen(ModsScreen(...))",
      options: "原脚本：MainScreen:DoOptionsMenu()",
      forum: "原脚本：VisitURL(.../forum/5-dont-starve/)",
    }
    setNotice(messages[action])
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <span className={styles.kicker}>LUA SCREEN RECONSTRUCTION · 003</span>
          <h1>MAINSCREEN.LUA</h1>
        </div>
        <div className={styles.headerMeta}>
          <span>DON&apos;T STARVE · SINGLE PLAYER</span>
          <span>1280 × 720 REFERENCE SPACE</span>
        </div>
      </header>

      <section className={styles.showcase} aria-label="饥荒主菜单 Web 复刻">
        <div className={styles.showcaseTopline}>
          <span>WEB RECONSTRUCTION</span>
          <span className={styles.live}><i /> ORIGINAL KTEX ASSETS · LIVE</span>
        </div>

        <div className={styles.gameViewport}>
          <AtlasSprite
            atlas="ui"
            sprite="bg_plain.tex"
            className={styles.gameBackground}
            tint={MAINSCREEN_TINT}
            alt="mainscreen.lua 红色背景"
          />
          <div className={styles.paperNoise} />

          <div className={styles.shield}>
            <AtlasSprite atlas="fepanels" sprite="panel_shield.tex" alt="主菜单中央盾牌" />
            <div className={styles.updateBanner}>
              <AtlasSprite atlas="ui" sprite="update_banner.tex" />
              <span>麦斯威尔一切安好</span>
            </div>
          </div>

          <section className={styles.motd} aria-label="每日消息">
            <AtlasSprite atlas="globalpanels" sprite="panel.tex" />
            <div className={styles.motdCopy}>
              <h2>Klei商店</h2>
              <p>快来看看Klei商店<br />最新上架的好东西吧！</p>
              <GameButton label="Klei商店" onClick={() => setNotice("原脚本：VisitURL(Klei Store)")} />
            </div>
          </section>

          <button className={styles.dlcPromo} onClick={() => setNotice("DLCUpgrade:OnClick() · Steam DLC 页面")}>
            <AtlasSprite atlas="upgradepanels" sprite="DLC_all_promo_button.tex" alt="DLC 升级入口" />
          </button>

          <nav className={styles.gameMenu} aria-label="游戏主菜单">
            {MAIN_MENU.map((item, index) => (
              <GameButton
                key={item.id}
                label={item.label}
                focused={index === 0}
                onClick={() => runAction(item.id)}
              />
            ))}
          </nav>

          <div className={styles.forumButton}>
            <GameButton label="论坛" onClick={() => runAction("forum")} />
          </div>

          <div className={styles.runtimeStatus}>{notice}</div>
          <div className={styles.buildLabel}>ALL&apos;S WELL THAT MAXWELL · FRONTEND</div>

          {showExit && (
            <div className={styles.dialogBackdrop} role="presentation" onClick={() => setShowExit(false)}>
              <div className={styles.dialog} role="dialog" aria-modal="true" aria-label="退出确认" onClick={event => event.stopPropagation()}>
                <h2>确定要退出吗？</h2>
                <p>网页展示不会真正关闭应用。</p>
                <div>
                  <GameButton label="是" onClick={() => { setShowExit(false); setNotice("原脚本：RequestShutdown()") }} />
                  <GameButton label="否" onClick={() => setShowExit(false)} />
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className={styles.assetSection}>
        <div className={styles.sectionHeading}>
          <div><span>01</span><h2>资源调用图谱</h2></div>
          <p>基于 data/scripts/screens/mainscreen.lua 及其 Menu、ImageButton、DLCUpgrade 依赖。</p>
        </div>
        <div className={styles.assetTable}>
          <div className={styles.tableHead}><span>类型</span><span>来源</span><span>图集 / 事件</span><span>用途</span></div>
          {ASSETS.map(asset => (
            <div className={styles.assetRow} key={`${asset.atlas}-${asset.item}`}>
              <span><i data-kind={asset.kind} />{asset.kind}</span>
              <span>LINE {asset.line}</span>
              <span><b>{asset.atlas}</b><code>{asset.item}</code></span>
              <span>{asset.use}</span>
            </div>
          ))}
          <div className={styles.assetRow}>
            <span><i data-kind="声音" />声音</span><span>LINE 612</span>
            <span><b>dontstarve/music</b><code>music_FE</code></span><span>主菜单循环音乐 · music.fsb</span>
          </div>
          <div className={styles.assetRow}>
            <span><i data-kind="声音" />声音</span><span>LINE 322</span>
            <span><b>dontstarve/HUD</b><code>click_move</code></span><span>返回主菜单时的点击声 · sfx.fsb</span>
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <span>ASSET ARCHIVE · SOURCE-DRIVEN WEB STUDY</span>
        <span>MAINSCREEN.LUA / DON&apos;T STARVE</span>
      </footer>
    </main>
  )
}
