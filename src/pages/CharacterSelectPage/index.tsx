import { useEffect, useState } from "react"
import AtlasSprite from "../MainScreenPage/AtlasSprite"
import mainStyles from "../MainScreenPage/style.module.css"
import BigPortrait from "./BigPortrait"
import styles from "./style.module.css"

type Character = {
  id: string
  name: string
  epithet: string
  quote: string
}

const CHARACTERS: Character[] = [
  { id: "wilson", name: "威尔逊", epithet: "绅士科学家", quote: "我将用科学的力量征服一切！" },
  { id: "willow", name: "薇洛", epithet: "纵火者", quote: "一切在燃烧时都更美。" },
  { id: "wolfgang", name: "沃尔夫冈", epithet: "大力士", quote: "沃尔夫冈比所有人都强壮！" },
  { id: "wendy", name: "温蒂", epithet: "丧失亲人者", quote: "阿比盖尔？回来吧，我还没玩够。" },
  { id: "wx78", name: "WX-78", epithet: "没有灵魂的自动机", quote: "情感模块：未安装。" },
  { id: "woodie", name: "伍迪", epithet: "伐木工", quote: "露西和我会处理好这一切。" },
  { id: "random", name: "随机", epithet: "命运的选择", quote: "让传送门决定吧。" },
]

const ASSETS = [
  ["直接", "46–48", "bigportraits/*.xml", "*_none.tex", "中心大肖像 · Image() · SetScale(.85)"],
  ["直接", "50–58", "bigportraits/*.xml", "*_none.tex", "左右小肖像 · ImageButton · SetScale(.3) · SetTint(1,1,1,.4)"],
  ["直接", "60–68", "bigportraits/*.xml", "*_none.tex", "左右中肖像 · ImageButton · SetScale(.55) · SetTint(1,1,1,.6)"],
  ["直接", "102–116", "images/lobbyscreen.xml", "DSTMenu_PlayerLobby_arrow_paper_*.tex", "左右翻页箭头 · ImageButton · SetScale(.6)"],
  ["间接", "95", "GetSelectableCharacterList()", "ExceptionArrays(MODCHARACTEREXCEPTIONS_DST)", "角色列表 · 排除 MOD 异常角色"],
  ["逻辑", "32–42", "CharacterSelect:WrapIndex()", "循环索引", "小肖像点击跳 ±2，箭头跳 ±1"],
  ["回调", "125–157", "SetPortrait()", "SetTexture(bigportraits/*.xml, *_none.tex)", "根据 characterIdx 刷新五张肖像纹理"],
]

function wrapIndex(index: number, length: number): number {
  if (index < 0) return index + length
  if (index >= length) return index - length
  return index
}

export default function CharacterSelectPage() {
  const [characterIdx, setCharacterIdx] = useState(0)
  const [notice, setNotice] = useState("CharacterSelect() · BUILDING CHARACTER LIST")

  const count = CHARACTERS.length
  const hero = CHARACTERS[characterIdx]
  const leftSmall = CHARACTERS[wrapIndex(characterIdx - 2, count)]
  const left = CHARACTERS[wrapIndex(characterIdx - 1, count)]
  const right = CHARACTERS[wrapIndex(characterIdx + 1, count)]
  const rightSmall = CHARACTERS[wrapIndex(characterIdx + 2, count)]

  useEffect(() => {
    document.title = "CharacterSelect.lua · Animation Archive"
  }, [])

  const navigate = (delta: number) => {
    const next = wrapIndex(characterIdx + delta, count)
    setCharacterIdx(next)
    setNotice(`SetPortrait() · ${CHARACTERS[next].id}`)
  }

  const selectPortrait = (id: string) => {
    const idx = CHARACTERS.findIndex(c => c.id === id)
    if (idx >= 0) {
      setCharacterIdx(idx)
      setNotice(`Portrait:OnClick() · ${id}`)
    }
  }

  return (
    <main className={`${mainStyles.page} ${styles.page}`}>
      <header className={mainStyles.header}>
        <div>
          <span className={mainStyles.kicker}>DST · LUA WIDGET RECONSTRUCTION · 006</span>
          <h1>CHARACTERSELECT.LUA</h1>
        </div>
        <div className={mainStyles.headerMeta}>
          <span>DON&apos;T STARVE TOGETHER · CHARACTER SELECT WIDGET</span>
          <span>5-PORTRAIT FIXED PANEL · INDEX JUMP · INTERACTIVE</span>
        </div>
      </header>

      <section className={mainStyles.showcase}>
        <div className={mainStyles.showcaseTopline}>
          <span>LOBBY WIDGET · scripts/widgets/characterselect.lua</span>
          <span className={mainStyles.live}><i /> BIGPORTRAITS · LIVE</span>
        </div>

        <div className={`${mainStyles.gameViewport} ${styles.gameViewport}`}>
          <div className={styles.portalBackground}><i /><i /><i /></div>
          <div className={styles.vignette} />

          {/* 5 fixed portrait slots — Lua: positions hardcoded, only textures swap via SetPortrait() */}
          <div className={styles.portraitPanel}>
            <button className={`${styles.portrait} ${styles.leftSmall}`} onClick={() => selectPortrait(leftSmall.id)} title={leftSmall.name}>
              <BigPortrait character={leftSmall.id} tint={[1, 1, 0.4]} alt={leftSmall.name} />
            </button>
            <button className={`${styles.portrait} ${styles.left}`} onClick={() => selectPortrait(left.id)} title={left.name}>
              <BigPortrait character={left.id} tint={[1, 1, 0.6]} alt={left.name} />
            </button>
            <button className={`${styles.portrait} ${styles.hero}`} onClick={() => selectPortrait(hero.id)} title={hero.name}>
              <BigPortrait character={hero.id} alt={hero.name} />
            </button>
            <button className={`${styles.portrait} ${styles.right}`} onClick={() => selectPortrait(right.id)} title={right.name}>
              <BigPortrait character={right.id} tint={[1, 1, 0.6]} alt={right.name} />
            </button>
            <button className={`${styles.portrait} ${styles.rightSmall}`} onClick={() => selectPortrait(rightSmall.id)} title={rightSmall.name}>
              <BigPortrait character={rightSmall.id} tint={[1, 1, 0.4]} alt={rightSmall.name} />
            </button>
          </div>

          <div className={styles.heroName}>{hero.name}</div>
          <div className={styles.heroEpithet}>{hero.epithet}</div>
          <p className={styles.quote}>{hero.quote}</p>

          {/* arrow buttons — Lua: ImageButton("images/lobbyscreen.xml", "DSTMenu_PlayerLobby_arrow_paper_L.tex", ...) */}
          <button className={`${styles.arrow} ${styles.arrowLeft}`} onClick={() => navigate(-1)} aria-label="上一个角色">
            <AtlasSprite assetRoot="/lobby-assets/ui" atlas="lobbyscreen" sprite="DSTMenu_PlayerLobby_arrow_paper_L.tex" alt="左箭头" />
          </button>
          <button className={`${styles.arrow} ${styles.arrowRight}`} onClick={() => navigate(1)} aria-label="下一个角色">
            <AtlasSprite assetRoot="/lobby-assets/ui" atlas="lobbyscreen" sprite="DSTMenu_PlayerLobby_arrow_paper_R.tex" alt="右箭头" />
          </button>

          <div className={styles.runtime}>{notice}</div>
        </div>
      </section>

      <section className={mainStyles.assetSection}>
        <div className={mainStyles.sectionHeading}>
          <div><span>01</span><h2>CharacterSelect 资源调用图谱</h2></div>
          <p>按原始 `scripts/widgets/characterselect.lua` 的构造顺序，复原五肖像固定预览面板与索引跳转逻辑。</p>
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

      <section className={mainStyles.assetSection}>
        <div className={mainStyles.sectionHeading}>
          <div><span>02</span><h2>角色列表</h2></div>
          <p>原始 Lua 通过 `GetSelectableCharacterList()` 获取，排除 `MODCHARACTEREXCEPTIONS_DST`。</p>
        </div>
        <div className={styles.characterGrid}>
          {CHARACTERS.map((char, index) => (
            <button
              key={char.id}
              className={`${styles.characterCard} ${index === characterIdx ? styles.characterCardActive : ""}`}
              onClick={() => selectPortrait(char.id)}
            >
              <BigPortrait character={char.id} alt={char.name} />
              <span>{char.name}</span>
              <small>{char.epithet}</small>
            </button>
          ))}
        </div>
      </section>

      <footer className={mainStyles.footer}>
        <span>ASSET ARCHIVE · SOURCE-DRIVEN WEB STUDY</span>
        <span>CHARACTERSELECT.LUA / DON&apos;T STARVE TOGETHER</span>
      </footer>
    </main>
  )
}
