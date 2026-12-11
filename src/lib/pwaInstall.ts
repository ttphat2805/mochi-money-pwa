import { trackEvent } from '@/lib/analytics'

// ── PWA install: platform detection + deferred install prompt ──
// Chrome / Edge / Samsung Internet fire `beforeinstallprompt` once, early in
// page load. `initInstallPrompt()` is called from main.tsx so the event is
// never missed; React reads it through `useInstallPrompt`.

/** Chromium's install prompt event (not in lib.dom yet). */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

/**
 * Where the app is running, for picking install instructions.
 * - `installed`  : already opened from the home screen / as an app
 * - `in-app`     : inside Zalo / Facebook / Instagram… webview — cannot install
 * - `ios-safari` : iOS / iPadOS Safari
 * - `ios-other`  : Chrome / Firefox / Edge on iOS (share menu, iOS ≥ 16.4)
 * - `android`    : any Android browser
 * - `desktop`    : everything else
 */
export type InstallPlatform =
  | 'installed'
  | 'in-app'
  | 'ios-safari'
  | 'ios-other'
  | 'android'
  | 'desktop'

export interface PlatformEnv {
  userAgent: string
  maxTouchPoints: number
  standalone: boolean
}

const IN_APP_RE = /FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\/|TikTok|musical_ly|BytedanceWebview|Messenger/i
const IOS_OTHER_RE = /CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser/i

/** Pure: classify a user agent. Exported for tests. */
export function detectInstallPlatform({ userAgent, maxTouchPoints, standalone }: PlatformEnv): InstallPlatform {
  if (standalone) return 'installed'
  if (IN_APP_RE.test(userAgent)) return 'in-app'
  // iPadOS 13+ reports itself as a Mac — tell them apart by touch support
  const isIOS = /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)
  if (isIOS) return IOS_OTHER_RE.test(userAgent) ? 'ios-other' : 'ios-safari'
  if (/Android/i.test(userAgent)) return 'android'
  return 'desktop'
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  )
}

export function getInstallPlatform(): InstallPlatform {
  if (typeof window === 'undefined') return 'desktop'
  return detectInstallPlatform({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone: isStandalone(),
  })
}

/** Human name of the in-app browser, for the "open in browser" hint. */
export function inAppBrowserName(userAgent = navigator.userAgent): string {
  if (/Zalo/i.test(userAgent)) return 'Zalo'
  if (/Instagram/i.test(userAgent)) return 'Instagram'
  if (/Messenger/i.test(userAgent)) return 'Messenger'
  if (/FBAN|FBAV|FB_IAB/i.test(userAgent)) return 'Facebook'
  if (/TikTok|musical_ly|Bytedance/i.test(userAgent)) return 'TikTok'
  if (/Line\//i.test(userAgent)) return 'LINE'
  return 'ứng dụng này'
}

/** Desktop browsers differ in how (and whether) they install web apps. */
export type DesktopBrowser = 'chromium' | 'safari' | 'firefox'

/** Pure: which desktop browser family a user agent belongs to. */
export function detectDesktopBrowser(userAgent: string): DesktopBrowser {
  if (/Firefox\//i.test(userAgent)) return 'firefox'
  if (/Chrome\/|Chromium\/|Edg\//i.test(userAgent)) return 'chromium'
  if (/Safari\//i.test(userAgent)) return 'safari'
  return 'chromium'
}

// ── Deferred prompt store (useSyncExternalStore-compatible) ───

let deferredPrompt: BeforeInstallPromptEvent | null = null
let installedThisSession = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

let initialized = false

export function initInstallPrompt(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // keep the mini-infobar away; we show our own UI
    deferredPrompt = e as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    installedThisSession = true
    emit()
    trackEvent('app_installed', { platform: getInstallPlatform() })
  })
}

export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function canPromptInstall(): boolean {
  return deferredPrompt !== null
}

export function wasInstalledThisSession(): boolean {
  return installedThisSession
}

/**
 * Show the browser's native install dialog. Resolves to the user's choice, or
 * `'unavailable'` when the browser has not offered a prompt.
 * A prompt can only be used once, so it is cleared afterwards.
 */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = deferredPrompt
  if (!event) return 'unavailable'
  try {
    await event.prompt()
  } catch {
    // e.g. not called from a user gesture — the event is still usable
    return 'unavailable'
  }
  // A shown prompt cannot be reused
  deferredPrompt = null
  emit()
  try {
    const { outcome } = await event.userChoice
    return outcome
  } catch {
    return 'dismissed'
  }
}

/**
 * Ask the browser not to evict our IndexedDB under storage pressure.
 * Installed PWAs are usually granted this silently. Best effort, never throws.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
