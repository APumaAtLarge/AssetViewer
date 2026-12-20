import { FormEvent, useEffect, useMemo, useState } from "react"
import AtlasSprite from "../MainScreenPage/AtlasSprite"
import mainStyles from "../MainScreenPage/style.module.css"
import styles from "./style.module.css"

const ASSET_ROOT = "/lobby-assets/ui"
const PORTRAIT_ROOT = "/lobby-assets/portraits"

type LobbyStep = "selection" | "loadout" | "ready"

type Survivor = {
  id: string
  name: string
  epithet: string
  quote: string
  details: string[]
}

const SURVIVORS: Survivor[] = [
  { id: "wilson", name: "威尔逊", epithet: "绅士科学家", quote: "“我将用科学的力量征服一切！”", details: ["长出一把华丽的大胡子", "能够制作特殊的科学物品"] },
  { id: "willow", name: "薇洛", epithet: "纵火者", quote: "“一切在燃烧时都更美。”", details: ["免疫火焰伤害", "有一只可靠的打火机"] },
  { id: "wolfgang", name: "沃尔夫冈", epithet: "大力士", quote: "“沃尔夫冈比所有人都强壮！”", details: ["饱腹时力大无穷", "害怕黑暗和怪物"] },
  { id: "wendy", name: "温蒂", epithet: "丧失亲人者", quote: "“阿比盖尔？回来吧，我还没玩够。”", details: ["受到黑暗的伤害更少", "能召唤孪生姐妹的幽灵"] },
  { id: "wx78", name: "WX-78", epithet: "没有灵魂的自动机", quote: "“情感模块：未安装。”", details: ["可以用齿轮升级", "被雨水淋湿会受伤"] },
  { id: "woodie", name: "伍迪", epithet: "伐木工", quote: "“露西和我会处理好这一切。”", details: ["有一把可爱的斧头", "隐藏着一个可怕的秘密"] },
  { id: "random", name: "随机", epithet: "命运的选择", quote: "“让传送门决定吧。”", details: ["随机选择一名冒险家", "适合无法作出决定的人"] },
]

const ASSETS = [
  ["直接", "74–101", "bg_spiral_anim*.xml", "spiral_bg.tex / spiral_ol.tex", "全屏传送门背景、覆盖层与 FRONTEND_PORTAL_COLOUR 染色"],
  ["直接", "344–348", "images/lobbyscreen.xml", "playerlobby_leftcolumn_bg.tex", "玩家列表与聊天区域的左侧纸张面板"],
  ["直接", "383–421", "images/lobbyscreen.xml", "playerlobby_whitebg_type.tex / button_send*.tex", "聊天输入框与发送按钮状态"],
  ["直接", "447–477", "images/lobbyscreen.xml + ui.xml", "playerlobby_whitebg_chat.tex / line_*.tex", "聊天记录底纸与四边装饰线"],
  ["间接", "248", "CharacterSelect", "bigportraits/*_none.tex", "角色选择卡、名字、台词与能力说明"],
  ["间接", "181", "DressupPanel", "frontend.xml / lobbyscreen.xml", "装扮分类、皮肤格与角色预览"],
  ["状态", "663–731", "LobbyScreen", "selection → loadout → ready", "选择角色、配置装扮、等待玩家三个界面状态"],
  ["声音", "322–339", "dontstarve/together_FE", "DST_theme_portaled / portal_swirl", "大厅音乐与传送门环境音循环"],
]

function PaperButton({ children, onClick, wide = false }: { children: React.ReactNode; onClick: () => void; wide?: boolean }) {
  const [hovered, setHovered] = useState(false)
  return (
    <button
      className={`${styles.paperButton} ${wide ? styles.paperButtonWide : ""}`}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <AtlasSprite assetRoot={ASSET_ROOT} atlas="ui" sprite={hovered ? "button_large_over.tex" : "button_large.tex"} />
      <span>{children}</span>
    </button>
  )
}

function Portrait({ survivor, selected, onClick }: { survivor: Survivor; selected: boolean; onClick: () => void }) {
  return (
    <button className={`${styles.portraitCard} ${selected ? styles.portraitSelected : ""}`} onClick={onClick} aria-pressed={selected}>
      <AtlasSprite assetRoot={ASSET_ROOT} atlas="ui" sprite="portrait_bg.tex" className={styles.portraitFrame} />
      <AtlasSprite
        assetRoot={PORTRAIT_ROOT}
        atlas={`${survivor.id}_none`}
        sprite={`${survivor.id}_none_oval.tex`}
        className={styles.portraitImage}
        alt={survivor.name}
      />
      <span>{survivor.name}</span>
    </button>
  )
}

export default function LobbyScreenPage() {
  const [step, setStep] = useState<LobbyStep>("selection")
  const [selectedId, setSelectedId] = useState("wilson")
  const [messages, setMessages] = useState(["本地世界种子为：1097823817", "5秒内回档服务器……", "JASHINCHAN 已经加入游戏。"])
  const [chat, setChat] = useState("")
  const [notice, setNotice] = useState("LobbyScreen:StartSelection()")
  const [showDisconnect, setShowDisconnect] = useState(false)
  const survivor = useMemo(() => SURVIVORS.find(item => item.id === selectedId) || SURVIVORS[0], [selectedId])

  useEffect(() => {
    document.title = "LobbyScreen.lua · Animation Archive"
  }, [])

  const selectSurvivor = (id: string) => {
    setSelectedId(id)
    setNotice(`SelectPortrait() · ${id}`)
  }

  const randomize = () => {
    const choices = SURVIVORS.filter(item => item.id !== "random")
    const picked = choices[Math.floor(Math.random() * choices.length)]
    selectSurvivor(picked.id)
  }

  const submitChat = (event: FormEvent) => {
    event.preventDefault()
    const value = chat.trim()
    if (!value) return
    setMessages(current => [...current.slice(-3), value])
    setChat("")
    setNotice("TheNet:Say(chat_string)")
  }

  const goLoadout = () => {
    const nextId = selectedId === "random" ? SURVIVORS[Math.floor(Math.random() * 6)].id : selectedId
    setSelectedId(nextId)
    setStep("loadout")
    setNotice("LobbyScreen:StartLoadout()")
  }

  const goReady = () => {
    setStep("ready")
    setNotice("TheNet:SendLobbyCharacterRequestToServer(...) · READY")
  }

  return (
    <main className={`${mainStyles.page} ${styles.page}`}>
      <header className={mainStyles.header}>
        <div>
          <span className={mainStyles.kicker}>DST · LUA SCREEN RECONSTRUCTION · 005</span>
          <h1>LOBBYSCREEN.LUA</h1>
        </div>
        <div className={mainStyles.headerMeta}>
          <span>DON&apos;T STARVE TOGETHER · LEGACY LOBBY</span>
          <span>3 UI STATES · ORIGINAL KTEX</span>
        </div>
      </header>

      <section className={mainStyles.showcase} aria-label="饥荒联机版大厅界面 Web 复刻">
        <div className={mainStyles.showcaseTopline}>
          <span>1280 × 720 REFERENCE SPACE</span>
          <span className={mainStyles.live}><i /> PORTAL LOBBY · INTERACTIVE</span>
        </div>

        <div className={`${mainStyles.gameViewport} ${styles.gameViewport}`}>
          <div className={styles.portalBackground}><i /><i /><i /></div>
          <div className={styles.vignette} />

          <aside className={styles.sidebar}>
            <AtlasSprite assetRoot={ASSET_ROOT} atlas="lobbyscreen" sprite="playerlobby_leftcolumn_bg.tex" className={styles.sidebarPaper} />
            <div className={styles.playersHeading}><b>玩家</b><span>1/6</span></div>
            <div className={styles.flourish}>◆ ─── ◇ ─── ◆</div>
            <div className={styles.playerEntry}>
              <span className={styles.statusOrb} />
              <div className={styles.playerAvatar}>{survivor.name.slice(0, 1)}</div>
              <b>JASHINCHAN</b>
              <small>{step === "ready" ? "准备完毕" : "正在选择"}</small>
            </div>

            <div className={styles.chatPanel}>
              <AtlasSprite assetRoot={ASSET_ROOT} atlas="lobbyscreen" sprite="playerlobby_whitebg_chat.tex" />
              <div className={styles.chatMessages}>
                {messages.map((message, index) => <p key={`${message}-${index}`}><i />{message}</p>)}
              </div>
            </div>
            <form className={styles.chatForm} onSubmit={submitChat}>
              <AtlasSprite assetRoot={ASSET_ROOT} atlas="lobbyscreen" sprite="playerlobby_whitebg_type.tex" />
              <input value={chat} onChange={event => setChat(event.target.value)} maxLength={100} aria-label="大厅聊天" />
              <button type="submit" aria-label="发送聊天消息">
                <AtlasSprite assetRoot={ASSET_ROOT} atlas="lobbyscreen" sprite="button_send.tex" />
              </button>
            </form>

            <button className={styles.disconnect} onClick={() => setShowDisconnect(true)}><i>↩</i> {step === "selection" ? "断开联线" : "返回"}</button>
          </aside>

          <section className={styles.lobbyContent}>
            {step === "selection" && (
              <div className={styles.selectionView}>
                <header><span>选择冒险家</span><button onClick={randomize} title="随机角色">↻ 随机</button></header>
                <p className={styles.characterQuote}>{survivor.quote}</p>
                <div className={styles.portraitGrid}>
                  {SURVIVORS.map(item => <Portrait key={item.id} survivor={item} selected={item.id === selectedId} onClick={() => selectSurvivor(item.id)} />)}
                </div>
                <div className={styles.characterDetails}>
                  <h2>{survivor.epithet}</h2>
                  {survivor.details.map(detail => <p key={detail}>◆ {detail}</p>)}
                </div>
                <div className={styles.primaryAction}><PaperButton wide onClick={goLoadout}>选择</PaperButton></div>
              </div>
            )}

            {step === "loadout" && (
              <div className={styles.loadoutView}>
                <header><span>JASHINCHAN 的衣柜</span><button onClick={randomize}>↻ 随机装扮</button></header>
                <div className={styles.heroPreview}>
                  <h2>{survivor.name}</h2>
                  <AtlasSprite assetRoot={PORTRAIT_ROOT} atlas={`${survivor.id}_none`} sprite={`${survivor.id}_none_oval.tex`} alt={survivor.name} />
                  <p>{survivor.quote}</p>
                </div>
                <div className={styles.wardrobe}>
                  <nav>{["人", "头", "身", "手", "腿", "足"].map((label, index) => <button key={label} className={index === 0 ? styles.activeSlot : ""}>{label}</button>)}</nav>
                  <div className={styles.inventoryTop}><button>全部</button><button>已拥有</button><span>5/25</span></div>
                  <div className={styles.skinGrid}>{Array.from({ length: 15 }, (_, index) => <button key={index} className={index === 0 ? styles.chosenSkin : ""}><span>{index === 0 ? "✓" : index % 4 === 0 ? "◆" : "?"}</span></button>)}</div>
                </div>
                <div className={styles.primaryAction}><PaperButton wide onClick={goReady}>出发！</PaperButton></div>
              </div>
            )}

            {step === "ready" && (
              <div className={styles.readyView}>
                <span className={styles.readyKicker}>WAITING FOR PLAYERS</span>
                <h2>等待其他玩家</h2>
                <p>你的冒险家已经准备就绪。</p>
                <div className={styles.readyCards}>
                  <div><AtlasSprite assetRoot={PORTRAIT_ROOT} atlas={`${survivor.id}_none`} sprite={`${survivor.id}_none_oval.tex`} /><b>JASHINCHAN</b><span>准备完毕</span></div>
                  {Array.from({ length: 5 }, (_, index) => <div className={styles.emptyPlayer} key={index}><i>?</i><b>等待玩家</b><span>空位 {index + 2}</span></div>)}
                </div>
                <button className={styles.cancelReady} onClick={() => { setStep("loadout"); setNotice("LobbyScreen:StartLoadout()") }}>返回装扮</button>
              </div>
            )}
          </section>

          <div className={styles.runtime}>{notice}</div>
          {showDisconnect && (
            <div className={mainStyles.dialogBackdrop} role="presentation" onClick={() => setShowDisconnect(false)}>
              <div className={mainStyles.dialog} role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
                <h2>{step === "selection" ? "断开与服务器的联线？" : "返回角色选择？"}</h2>
                <p>这是静态复刻页面，不会影响真实游戏。</p>
                <div>
                  <PaperButton onClick={() => { setShowDisconnect(false); setStep("selection"); setNotice("LobbyScreen:StartSelection()") }}>是</PaperButton>
                  <PaperButton onClick={() => setShowDisconnect(false)}>否</PaperButton>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className={mainStyles.assetSection}>
        <div className={mainStyles.sectionHeading}>
          <div><span>01</span><h2>资源与状态调用图谱</h2></div>
          <p>按原始 `scripts/screens/lobbyscreen.lua` 的构造顺序，复原背景、玩家栏、聊天与三段大厅流程。</p>
        </div>
        <div className={mainStyles.assetTable}>
          <div className={mainStyles.tableHead}><span>类型</span><span>来源</span><span>图集 / 事件</span><span>用途</span></div>
          {ASSETS.map(asset => (
            <div className={mainStyles.assetRow} key={`${asset[1]}-${asset[3]}`}>
              <span><i data-kind={asset[0]} />{asset[0]}</span>
              <span>LINE {asset[1]}</span>
              <span><b>{asset[2]}</b><code>{asset[3]}</code></span>
              <span>{asset[4]}</span>
            </div>
          ))}
        </div>
      </section>

      <footer className={mainStyles.footer}>
        <span>ASSET ARCHIVE · SOURCE-DRIVEN WEB STUDY</span>
        <span>LOBBYSCREEN.LUA / DON&apos;T STARVE TOGETHER</span>
      </footer>
    </main>
  )
}
