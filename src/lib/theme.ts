import { accentBandColors, getPersonalization, savePersonalization, type ThemePreference } from '@/lib/personalization'

// ── Light / dark theme ────────────────────────────────────────────
// The preference lives in localStorage['personalization'].theme. The inline
// script in index.html resolves it before first paint (no flash); this module
// keeps <html data-theme> in sync afterwards and notifies subscribers.

export type ResolvedTheme = 'light' | 'dark'

const DARK_QUERY = '(prefers-color-scheme: dark)'

/** Browser chrome color = top of the .app-frame band (see index.css). */
const DARK_THEME_COLOR = '#16244D'

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref !== 'system') return pref
  return window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light'
}

/** Write the resolved theme to <html> and the theme-color meta tag. */
export function applyTheme(pref: ThemePreference = getPersonalization().theme): ResolvedTheme {
  const theme = resolveTheme(pref)
  const root = document.documentElement
  root.dataset.theme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  const accent = getPersonalization().accentColor
  // Match the band's top color (light accents are darkened for white text)
  meta?.setAttribute('content', theme === 'dark' ? DARK_THEME_COLOR : accentBandColors(accent)?.from ?? accent)
  return theme
}

// ── Subscription (for useSyncExternalStore) ──
const listeners = new Set<() => void>()

function notify() {
  applyTheme()
  listeners.forEach((l) => l())
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener)
  const media = window.matchMedia?.(DARK_QUERY)
  // Only matters while following the OS, but cheap to always listen
  media?.addEventListener('change', notify)
  return () => {
    listeners.delete(listener)
    media?.removeEventListener('change', notify)
  }
}

export function setThemePreference(pref: ThemePreference) {
  savePersonalization({ theme: pref })
  notify()
}

/** Re-sync the theme-color meta after the accent changes (light theme uses it). */
export function refreshThemeColor() {
  applyTheme()
}
