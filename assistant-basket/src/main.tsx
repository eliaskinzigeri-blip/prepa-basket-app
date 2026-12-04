import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "./design-system/tokens.css";
import "./design-system/bundle.css";
import "./design-system/layout.css";
import "./design-system/relief.css";
import "./design-system/relief-screens.css";
import "./app-extra.css";
import { App } from "./App";
import { StoreProvider } from "./lib/store";
import { initMotion } from "./lib/motion";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </HashRouter>
  </StrictMode>,
);

// Animations au défilement et retours tactiles, après le rendu initial.
initMotion();
