import { FormEvent, useEffect, useRef, useState } from "react"
import AtlasSprite from "../MainScreenPage/AtlasSprite"
import mainStyles from "../MainScreenPage/style.module.css"
import styles from "./style.module.css"

const MAX_CHAT_INPUT_LENGTH = 150

const ASSETS = [
  ["直接", "383", "images/lobbyscreen.xml", "playerlobby_whitebg_type.tex", "聊天输入背景 · Tint(1,1,1,.65) · ScaleToSize(240, 50)"],
  ["间接", "384", "images/textboxes.xml", "textbox2_small_grey.tex", "输入框灰色边框 · ScaleToSize(214, 33)"],
  ["间接", "393", "images/textboxes.xml", "textbox2_small_gold.tex", "聚焦时金色边框 · SetFocusedImage()"],
  ["直接", "399–403", "images/lobbyscreen.xml", "button_send.tex / _over / _down", "发送按钮三态 · Scale(.13) · Tint(.6,.6,.6,1)"],
  ["声音", "411", "dontstarve/HUD/Together_HUD", "chat_send", "发送消息音效"],
  ["逻辑", "406–414", "OnTextEntered()", "TheNet:Say(chat_string)", "去除首尾空白 → 校验长度 → 发送 → 清空 → 重新聚焦"],
  ["回调", "417–418", "OnGainFocus / OnLoseFocus", "textbox:OnGainFocus()", "聊天框获得焦点时高亮边框"],
  ["控制器", "421–427", "GetHelpText()", "CONTROL_ACCEPT + CHAT", "手柄按下 A 键开始输入聊天"],
]

export default function MakeTextEntryBoxPage() {
  const [chat, setChat] = useState("")
  const [focused, setFocused] = useState(false)
  const [messages, setMessages] = useState<string[]>([
    "本地世界种子为：1097823817",
    "5秒内回档服务器……",
    "JASHINCHAN 已经加入游戏。",
  ])
  const [notice, setNotice] = useState("LobbyScreen:MakeTextEntryBox(parent)")
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.title = "MakeTextEntryBox · Animation Archive"
  }, [])

  const submitChat = (event?: FormEvent) => {
    event?.preventDefault()
    const trimmed = chat.replace(/^\s+|\s+$/g, "")
    if (trimmed && trimmed.length <= MAX_CHAT_INPUT_LENGTH) {
      setMessages(prev => [...prev.slice(-6), trimmed])
      setNotice(`TheNet:Say("${trimmed.length > 30 ? trimmed.slice(0, 30) + "…" : trimmed}")`)
    }
    setChat("")
    inputRef.current?.focus()
  }

  const remaining = MAX_CHAT_INPUT_LENGTH - chat.length

  return (
    <main className={`${mainStyles.page} ${styles.page}`}>
      <header className={mainStyles.header}>
        <div>
          <span className={mainStyles.kicker}>DST · LUA WIDGET RECONSTRUCTION · 007</span>
          <h1>MAKETEXTENTRYBOX</h1>
        </div>
        <div className={mainStyles.headerMeta}>
          <span>LOBBYSCREEN.LUA · CHAT INPUT WIDGET</span>
          <span>INTERACTIVE · ORIGINAL KTEX</span>
        </div>
      </header>

      <section className={mainStyles.showcase}>
        <div className={mainStyles.showcaseTopline}>
          <span>LINE 379–434 · LobbyScreen:MakeTextEntryBox(parent)</span>
          <span className={mainStyles.live}><i /> TEXTBOX + BUTTON_SEND · LIVE</span>
        </div>

        <div className={`${mainStyles.gameViewport} ${styles.gameViewport}`}>
          <div className={styles.portalBackground}><i /><i /><i /></div>
          <div className={styles.vignette} />

          {/* chat history */}
          <div className={styles.chatHistory}>
            {messages.map((msg, index) => (
              <p key={`${msg}-${index}`} className={index === messages.length - 1 && msg === messages[messages.length - 1] ? styles.chatMessageSent : styles.chatMessage}>
                {msg}
              </p>
            ))}
          </div>

          {/* the chatbox widget — mirroring MakeTextEntryBox */}
          <form className={`${styles.chatbox} ${focused ? styles.chatboxFocused : ""}`} onSubmit={submitChat}>

            {/* chatbox.bg — Image("images/lobbyscreen.xml", "playerlobby_whitebg_type.tex") */}
            <div className={styles.chatboxBg}>
              <AtlasSprite
                assetRoot="/lobby-assets/ui"
                atlas="lobbyscreen"
                sprite="playerlobby_whitebg_type.tex"
                tint={[1, 1, 0.65]}
                alt="聊天输入背景"
              />
            </div>

            {/* chatbox.bg_outline — grey / gold focus states */}
            <div className={`${styles.chatboxOutline} ${styles.chatboxOutlineGrey}`}>
              <AtlasSprite
                assetRoot="/lobby-assets/ui"
                atlas="frontend"
                sprite="textbox_outline_grey.tex"
                alt="灰色边框"
              />
            </div>
            <div className={`${styles.chatboxOutline} ${styles.chatboxOutlineGold}`}>
              <AtlasSprite
                assetRoot="/lobby-assets/ui"
                atlas="frontend"
                sprite="textbox_outline_gold.tex"
                alt="金色边框"
              />
            </div>

            {/* chatbox.textbox — TextEdit NEWFONT 20, region 187×21, HAlign LEFT, VAlign MIDDLE */}
            <div className={styles.chatboxInputWrap}>
              <input
                ref={inputRef}
                className={styles.chatboxInput}
                type="text"
                value={chat}
                onChange={event => setChat(event.target.value.slice(0, MAX_CHAT_INPUT_LENGTH))}
                onFocus={() => { setFocused(true); setNotice("textbox:OnGainFocus()") }}
                onBlur={() => { setFocused(false); setNotice("textbox:OnLoseFocus()") }}
                maxLength={MAX_CHAT_INPUT_LENGTH}
                placeholder={focused ? "" : "按 Enter 聊天"}
                aria-label="大厅聊天输入"
              />
            </div>

            {/* chatbox.gobutton — ImageButton button_send three states */}
            <button className={styles.sendButton} type="submit" aria-label="发送聊天消息">
              <div className={`${styles.sendButtonState} ${styles.sendNormal}`}>
                <AtlasSprite
                  assetRoot="/lobby-assets/ui"
                  atlas="lobbyscreen"
                  sprite="button_send.tex"
                  alt="发送"
                />
              </div>
              <div className={`${styles.sendButtonState} ${styles.sendOver}`}>
                <AtlasSprite
                  assetRoot="/lobby-assets/ui"
                  atlas="lobbyscreen"
                  sprite="button_send_over.tex"
                  alt="发送(悬停)"
                />
              </div>
              <div className={`${styles.sendButtonState} ${styles.sendDown}`}>
                <AtlasSprite
                  assetRoot="/lobby-assets/ui"
                  atlas="lobbyscreen"
                  sprite="button_send_down.tex"
                  alt="发送(按下)"
                />
              </div>
            </button>
          </form>

          <div className={styles.helpText}>
            {focused ? `已输入 ${chat.length} / ${MAX_CHAT_INPUT_LENGTH}` : "LOBBY WIDGET · SetHelpTextApply(STRINGS.UI.LOBBYSCREEN.CHAT)"}
          </div>

          <div className={styles.runtime}>{notice}</div>
        </div>
      </section>

      <section className={mainStyles.assetSection}>
        <div className={mainStyles.sectionHeading}>
          <div><span>01</span><h2>MakeTextEntryBox 资源调用图谱</h2></div>
          <p>按原始 `LobbyScreen:MakeTextEntryBox(parent)` 的构造顺序，复原聊天输入框、边框聚焦态与发送按钮。</p>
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
          <div><span>02</span><h2>Lua 代码解读</h2></div>
          <p>原始构造函数的参数与布局逻辑。</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, fontSize: 12, lineHeight: 1.8 }}>
          <div>
            <h3 style={{ margin: "0 0 8px", fontSize: 14 }}>构造参数</h3>
            <p><code>box_size = 210</code> — 文本区域宽度</p>
            <p><code>box_y = 25</code> — 文本区域高度</p>
            <p><code>nudgex = 60, nudgey = -20</code> — 偏移修正</p>
            <p><code>NEWFONT, size 20</code> — DST 默认 UI 字体</p>
            <p><code>MAX_CHAT_INPUT_LENGTH</code> — 150 字符上限</p>
          </div>
          <div>
            <h3 style={{ margin: "0 0 8px", fontSize: 14 }}>行为逻辑</h3>
            <p><code>SetForceEdit(true)</code> — 始终可编辑</p>
            <p><code>EnableWordWrap(false)</code> — 禁用自动换行</p>
            <p><code>EnableScrollEditWindow(true)</code> — 超长文本可滚动</p>
            <p><code>SetFocusedImage()</code> — 聚焦时边框灰→金</p>
            <p><code>OnTextEntered</code> — 回车发送后清空并重新聚焦</p>
          </div>
        </div>
      </section>

      <footer className={mainStyles.footer}>
        <span>ASSET ARCHIVE · SOURCE-DRIVEN WEB STUDY</span>
        <span>MAKETEXTENTRYBOX / LOBBYSCREEN.LUA</span>
      </footer>
    </main>
  )
}
