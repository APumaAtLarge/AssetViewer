import React from "react"
import App from "./App"
import "./blueprint.css"
import "@blueprintjs/icons/lib/css/blueprint-icons.css"
import "@blueprintjs/popover2/lib/css/blueprint-popover2.css"
import { BrowserRouter } from "react-router-dom"
import { Provider } from "react-redux"
import { ErrorBoundary } from "react-error-boundary"
import store from "./redux/store"
import "./pixiconfig"
import "./polyfill"
import KeepAliveProvider from "./components/KeepAlive/KeepAliveProvider"
import ErrorDisplay from "./components/ErrorDisplay"

export default function TauriAppRoot() {
  return (
    <React.StrictMode>
      <ErrorBoundary FallbackComponent={ErrorDisplay}>
        <BrowserRouter>
          <Provider store={store}>
            <KeepAliveProvider>
              <App />
            </KeepAliveProvider>
          </Provider>
        </BrowserRouter>
      </ErrorBoundary>
    </React.StrictMode>
  )
}
