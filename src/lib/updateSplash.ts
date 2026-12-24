/**
 * Full-screen cover shown while the app starts or swaps to a new version.
 *
 * The element and its styles live in index.html, not in React: the same cover
 * has to be on screen before the reload and from the first paint after it, so
 * the switch looks like one continuous animation instead of a white flash.
 * `html[data-boot]` drives it: "in" (fading in), "on" (after the reload), "out",
 * or "start" for a normal launch.
 */

/** Set right before the reload; read by the inline script in index.html */
const FLAG = 'app-updating'
const FADE_IN_MS = 260
/** Long enough to read, so the cover never just flashes by */
const MIN_VISIBLE_MS = 900
/** The new version did not take over: reload anyway rather than hang */
const STUCK_MS = 6000
/** Lets the first screen paint its data behind the cover */
const SETTLE_MS = 300
const FADE_OUT_MS = 380

const root = () => document.documentElement
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Cover the app, then run `activate`, which ends in a page reload. */
export async function coverAndUpdate(activate: () => Promise<void>) {
  if (root().hasAttribute('data-boot')) return // double tap
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  root().style.setProperty('--boot-phase', `-${Date.now() % 1200}ms`)
  root().setAttribute('data-boot', 'in')
  await wait(Math.max(FADE_IN_MS, MIN_VISIBLE_MS))
  try {
    sessionStorage.setItem(FLAG, '1')
  } catch {
    // Storage blocked: the update still works, only without the second half
  }
  setTimeout(() => window.location.reload(), STUCK_MS)
  await activate()
}

/** The app is ready: lift the cover. Resolves to true if this was an update. */
export async function revealApp(): Promise<boolean> {
  // Normal launch: get out of the way at once
  if (root().getAttribute('data-boot') === 'start') root().removeAttribute('data-boot')
  if (root().getAttribute('data-boot') !== 'on') return false
  await wait(SETTLE_MS)
  root().setAttribute('data-boot', 'out')
  await wait(FADE_OUT_MS)
  root().removeAttribute('data-boot')
  return true
}
