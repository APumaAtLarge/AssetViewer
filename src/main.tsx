import React from "react"
import ReactDOM from "react-dom/client"
import "normalize.css"
import "./styles.css"

const root = ReactDOM.createRoot(document.getElementById("root"))
const isUIClockPage = window.location.pathname === "/uiclock" || window.location.pathname === "/ui-clock"
const isHungerBadgePage = window.location.pathname === "/hungerbadge" || window.location.pathname === "/hunger-badge"
const isHealthBadgePage = window.location.pathname === "/healthbadge" || window.location.pathname === "/health-badge"
const isSanityBadgePage = window.location.pathname === "/sanitybadge" || window.location.pathname === "/sanity-badge"
const isHudPage = window.location.pathname === "/hud"
const isAdventurerSelectPage = window.location.pathname === "/adventurer-select"
const isAnimatedHeadsShowcase = window.location.pathname === "/animated-heads" || window.location.pathname === "/avatar-animations"
const isHamletMainScreenShowcase = window.location.pathname === "/mainscreen-hamlet"
const isMainScreenShowcase = window.location.pathname === "/mainscreen"
const isPiggybackShowcase = window.location.pathname === "/ui-piggyback-2x6"
const isLobbyScreenShowcase = window.location.pathname === "/lobbyscreen" || window.location.pathname === "/lobby"
const isCharacterSelectShowcase = window.location.pathname === "/characterselect" || window.location.pathname === "/character-select"
const isMakeTextEntryBoxShowcase = window.location.pathname === "/make-text-entry-box" || window.location.pathname === "/chatbox"
const isWebShowcase = !("__TAURI_INTERNALS__" in window) || window.location.pathname === "/generating-world"

if (isUIClockPage) {
  import("./pages/UIClockPage").then(({ default: UIClockPage }) => {
    root.render(
      <React.StrictMode>
        <UIClockPage />
      </React.StrictMode>
    )
  })
} else if (isHungerBadgePage) {
  import("./pages/HungerBadgePage").then(({ default: HungerBadgePage }) => {
    root.render(
      <React.StrictMode>
        <HungerBadgePage />
      </React.StrictMode>
    )
  })
} else if (isHealthBadgePage) {
  import("./pages/HealthBadgePage").then(({ default: HealthBadgePage }) => {
    root.render(
      <React.StrictMode>
        <HealthBadgePage />
      </React.StrictMode>
    )
  })
} else if (isSanityBadgePage) {
  import("./pages/SanityBadgePage").then(({ default: SanityBadgePage }) => {
    root.render(
      <React.StrictMode>
        <SanityBadgePage />
      </React.StrictMode>
    )
  })
} else if (isHudPage) {
  import("./pages/HudPage").then(({ default: HudPage }) => {
    root.render(
      <React.StrictMode>
        <HudPage />
      </React.StrictMode>
    )
  })
} else if (isAdventurerSelectPage) {
  import("./pages/AdventurerSelectPage").then(({ default: AdventurerSelectPage }) => {
    root.render(
      <React.StrictMode>
        <AdventurerSelectPage />
      </React.StrictMode>
    )
  })
} else if (isAnimatedHeadsShowcase) {
  import("./pages/AnimatedHeadsPage").then(({ default: AnimatedHeadsPage }) => {
    root.render(
      <React.StrictMode>
        <AnimatedHeadsPage />
      </React.StrictMode>
    )
  })
} else if (isLobbyScreenShowcase) {
  import("./pages/LobbyScreenPage").then(({ default: LobbyScreenPage }) => {
    root.render(
      <React.StrictMode>
        <LobbyScreenPage />
      </React.StrictMode>
    )
  })
} else if (isCharacterSelectShowcase) {
  import("./pages/CharacterSelectPage").then(({ default: CharacterSelectPage }) => {
    root.render(
      <React.StrictMode>
        <CharacterSelectPage />
      </React.StrictMode>
    )
  })
} else if (isMakeTextEntryBoxShowcase) {
  import("./pages/MakeTextEntryBoxPage").then(({ default: MakeTextEntryBoxPage }) => {
    root.render(
      <React.StrictMode>
        <MakeTextEntryBoxPage />
      </React.StrictMode>
    )
  })
} else if (isHamletMainScreenShowcase) {
  import("./pages/HamletMainScreenPage").then(({ default: HamletMainScreenPage }) => {
    root.render(
      <React.StrictMode>
        <HamletMainScreenPage />
      </React.StrictMode>
    )
  })
} else if (isMainScreenShowcase) {
  import("./pages/MainScreenPage").then(({ default: MainScreenPage }) => {
    root.render(
      <React.StrictMode>
        <MainScreenPage />
      </React.StrictMode>
    )
  })
} else if (isPiggybackShowcase) {
  import("./pages/PiggybackPage").then(({ default: PiggybackPage }) => {
    root.render(
      <React.StrictMode>
        <PiggybackPage />
      </React.StrictMode>
    )
  })
} else if (isWebShowcase) {
  import("./pages/GeneratingWorldPage").then(({ default: GeneratingWorldPage }) => {
    root.render(
      <React.StrictMode>
        <GeneratingWorldPage />
      </React.StrictMode>
    )
  })
} else {
  import("./TauriAppRoot").then(({ default: TauriAppRoot }) => {
    root.render(<TauriAppRoot />)
  })
}
