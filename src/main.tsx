import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { inject } from '@vercel/analytics';
import "./index.css";
import App from "./App";

import { getPersonalization, applyAccentColor } from './lib/personalization'
import { applyTheme } from './lib/theme'
import { initInstallPrompt } from './lib/pwaInstall'

inject();

// Catch Chromium's one-shot `beforeinstallprompt` before React mounts
initInstallPrompt()

// Apply personalization on app startup (index.html already set data-theme
// before first paint; applyTheme re-syncs it with the full logic)
const { accentColor } = getPersonalization()
applyAccentColor(accentColor)
applyTheme()

// ── iOS Safari --vh fix ───────────────────────────────────────
// On iOS Safari the viewport height changes when the address bar
// hides/shows. We store the real innerHeight in a CSS variable.
const setVH = () => {
  document.documentElement.style.setProperty(
    '--vh',
    `${window.innerHeight * 0.01}px`,
  )
}
window.addEventListener('resize', setVH)
setVH()

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element not found");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

