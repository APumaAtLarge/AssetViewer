import { FormEvent, CSSProperties, useEffect, useState } from "react"
import AtlasSprite from "../MainScreenPage/AtlasSprite"
import AnimatedAvatarGrid from "../AnimatedHeadsPage/AnimatedAvatarGrid"
import "./fonts.css"
import styles from "./style.module.css"

type Adventurer = {
  id: string
  name: string
  color: string
  portraitId?: string
}

const ADVENTURERS: Adventurer[] = [
  { id: "wilson", name: "威尔逊", color: "#b9beb3" },
  { id: "willow", name: "薇洛", color: "#8e899c" },
  { id: "wolfgang", name: "沃尔夫冈", color: "#b6a58e" },
  { id: "wendy", name: "温蒂", color: "#d1c580" },
  { id: "wx78", name: "WX-78", color: "#bb8955" },
  { id: "wickerbottom", name: "薇克巴顿", color: "#c2b9ab" },
  { id: "woodie", name: "伍迪", color: "#aa7549" },
  { id: "wes", name: "韦斯", color: "#c1a7a4" },
  { id: "maxwell", portraitId: "waxwell", name: "麦斯威尔", color: "#9caaa9" },
  { id: "wigfrid", portraitId: "wathgrithr", name: "薇格弗德", color: "#b85c4d" },
  { id: "webber", name: "韦伯", color: "#615b70" },
  { id: "winona", name: "薇诺娜", color: "#b48378" },
  { id: "warly", name: "沃利", color: "#9c8b78" },
  { id: "wortox", name: "沃拓克斯", color: "#b84f40" },
  { id: "wormwood", name: "沃姆伍德", color: "#a9bc55" },
  { id: "wurt", name: "沃特", color: "#8eafa2" },
  { id: "walter", name: "沃尔特", color: "#b59777" },
  { id: "wanda", name: "旺达", color: "#a39391" },
]

const WOODIE_TRAITS = [
  "有一把可爱的斧头……",
  "跟森林在交战中",
  "受到海狸的诅咒！",
  "还有鹿人和鹅人的诅咒……",
  "对丰收心怀感恩",
]

function Ornament({ className = "" }: { className?: string }) {
  return <div className={`${styles.ornament} ${className}`} aria-hidden="true"><span>‹ ◇ ‹ ◇ › ◇ ›</span></div>
}

function CharacterCardFrame() {
  return <span className={styles.cardFrame} aria-hidden="true">
    <AtlasSprite assetRoot="/lobby-assets/ui" atlas="global_redux" sprite="char_selection.tex" className={styles.cardFrameNormal} />
    <AtlasSprite assetRoot="/lobby-assets/ui" atlas="global_redux" sprite="char_selection_hover.tex" className={styles.cardFrameHover} />
  </span>
}

export default function AdventurerSelectPage() {
  const [selectedId, setSelectedId] = useState("woodie")
  const [chat, setChat] = useState("")
  const [messages, setMessages] = useState(["AAA 已经加入游戏。"])
  const [connected, setConnected] = useState(true)
  const [headsLoaded, setHeadsLoaded] = useState(false)
  const adventurer = ADVENTURERS.find(item => item.id === selectedId)!
  const isWoodie = selectedId === "woodie"
  const portraitId = adventurer.portraitId || adventurer.id

  useEffect(() => {
    const previousTitle = document.title
    document.title = "选择冒险家"
    return () => { document.title = previousTitle }
  }, [])

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!chat.trim() || !connected) return
    setMessages(current => [...current.slice(-7), `AAA：${chat.trim()}`])
    setChat("")
  }

  return (
    <main className={styles.page}>
      <div className={styles.screen}>
        <div className={styles.background} aria-hidden="true" />

        <aside className={styles.sidebar} aria-label="玩家和聊天">
          <header className={styles.playersHeading}><h2>玩家</h2><span>{connected ? "1/1" : "0/1"}</span></header>
          <Ornament className={styles.playersDivider} />
          {connected && <div className={styles.player}>
            <span className={styles.playerBadge} aria-hidden="true" />
            <span className={styles.playerAvatar} aria-hidden="true" />
            <span className={styles.playerName}>JASHINCHAN</span>
          </div>}

          <section className={styles.chatPanel} aria-label="聊天消息">
            <Ornament />
            <div className={styles.messages} role="log" aria-live="polite">
              {messages.map((message, index) => <p key={index}><span aria-hidden="true" />{message}</p>)}
            </div>
          </section>

          <form className={styles.chatForm} onSubmit={sendMessage}>
            <label className={styles.chatInput}>
              <input aria-label="输入聊天消息" value={chat} onChange={event => setChat(event.target.value)} maxLength={100} disabled={!connected} />
            </label>
            <button className={styles.send} type="submit" aria-label="发送聊天消息" disabled={!connected}>
              <span aria-hidden="true">↵</span>
            </button>
          </form>
        </aside>

        <section className={styles.selection} aria-labelledby="selection-heading">
          <h2 id="selection-heading">选择冒险家</h2>
          <div className={styles.characterGrid}>
            {ADVENTURERS.map(item => <button
              key={item.id}
              className={styles.characterCard}
              style={{ "--character-color": item.color } as CSSProperties}
              onClick={() => setSelectedId(item.id)}
              aria-label={`选择${item.name}`}
              aria-pressed={selectedId === item.id}
              title={item.name}
            >
              <CharacterCardFrame />
              {!headsLoaded && <span className={styles.avatarBlock} aria-hidden="true">{item.name === "WX-78" ? "WX" : item.name.slice(0, 1)}</span>}
            </button>)}
            <button className={`${styles.characterCard} ${styles.randomCard}`} aria-label="随机选择冒险家" title="随机选择" onClick={() => {
              const candidates = ADVENTURERS.filter(item => item.id !== selectedId)
              setSelectedId(candidates[Math.floor(Math.random() * candidates.length)].id)
            }}>
              <CharacterCardFrame />
              <span className={styles.randomBlock} aria-hidden="true">?</span>
            </button>
            <AnimatedAvatarGrid characters={ADVENTURERS} totalSlots={ADVENTURERS.length + 1} className={styles.avatarCanvas} onLoadedChange={setHeadsLoaded} />
          </div>
        </section>

        <section className={styles.details} aria-label={`${adventurer.name}的角色详情`}>
          <h1 className={styles.characterName} style={{ fontSize: `${Math.min(11.7, 27 / adventurer.name.length)}cqw` }}>{adventurer.name}</h1>
          <div className={styles.portrait}>
            <AtlasSprite key={adventurer.id} assetRoot="/lobby-assets/portraits" atlas={`${portraitId}_none`} sprite={`${portraitId}_none_oval.tex`} alt={adventurer.name} />
          </div>
          <div className={styles.stats} aria-label="角色属性">
            {[{ label: "生命", value: 150, color: "#aa4c47" }, { label: "饥饿", value: 150, color: "#c1ae50" }, { label: "理智", value: 200, color: "#c19350" }].map(stat => <div className={styles.stat} key={stat.label} aria-label={`${stat.label} ${isWoodie ? stat.value : "未知"}`}>
              <span className={styles.statCircle} style={{ "--stat-color": stat.color } as CSSProperties}><i /></span>
              <span className={styles.statValue}>{isWoodie ? stat.value : "—"}</span>
            </div>)}
          </div>
          <div className={styles.difficulty}><h3>生存几率</h3><p>{isWoodie ? "渺茫" : "未知"}</p></div>
          <div className={styles.description}>
            <h3>{isWoodie ? "伐木工" : adventurer.name}</h3>
            {isWoodie && <ul>{WOODIE_TRAITS.map(trait => <li key={trait}>{trait}</li>)}</ul>}
          </div>
          {isWoodie && <div className={styles.startingItem}>
            <h3>带着这个进入永恒领域：</h3>
            <div className={styles.itemSlot} role="img" aria-label="露西斧头占位"><span /></div>
          </div>}
        </section>

        <button className={styles.disconnect} onClick={() => {
          setConnected(current => !current)
          setMessages(current => [...current.slice(-7), connected ? "已断开联线。" : "JASHINCHAN 已经加入游戏。"])
        }}>
          <span className={styles.disconnectIcon} aria-hidden="true">↶</span>
          {connected ? "断开联线" : "重新联线"}
        </button>
      </div>
    </main>
  )
}
