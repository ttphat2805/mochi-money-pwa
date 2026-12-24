import { useEffect } from 'react'
import { isTextField, revealFieldInContainer } from '@/lib/focus'

/**
 * useIOSKeyboard
 *
 * Fixes the infamous iOS Safari / PWA keyboard bug where:
 *  1. Tapping an input pushes the whole UI upward (bounces layout).
 *  2. After blur, the viewport leaves a blank gap equal to the keyboard height.
 *
 * Root cause: iOS does NOT resize `window.innerHeight` or `dvh` correctly when
 * the soft keyboard opens — instead it translates the layout frame, smashing
 * fixed/absolute elements and leaving dead space after keyboard hides.
 *
 * Fix strategy — `visualViewport` API:
 *  • `vv.height`     → actual visible area (shrinks when keyboard opens)
 *  • `vv.offsetTop`  → how many px the viewport has scrolled INTO the page
 *                       (iOS sets this to push content above the keyboard)
 *
 * We pin #root with `position: fixed` so it tracks the visual viewport
 * exactly. Because fixed elements are anchored to the layout viewport (not
 * the visual viewport on iOS), we compensate with `top: offsetTop`.
 *
 * Max-width centering: fixed elements can't use `margin: auto`, so we centre
 * via `left: 50%; transform: translateX(-50%)` while capping at 480 px.
 *
 * Android: Chrome keeps the layout height and lays the keyboard over the page,
 * so #root is pinned the same way, but only while the keyboard is up.
 */

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    // iPad on iOS 13+ reports itself as MacIntel
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

function isAndroid(): boolean {
  return typeof navigator !== 'undefined' && /Android/.test(navigator.userAgent)
}

/** Launched from the home screen (not a Safari tab) */
function isStandalone(): boolean {
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  )
}

/** vv.height below this share of innerHeight means the soft keyboard is up */
const KEYBOARD_RATIO = 0.85

export function useIOSKeyboard() {
  useEffect(() => {
    // ── Global: blur any focused input when Enter is pressed ──────────────
    // This gives a "Done" behaviour on iOS keyboard across ALL inputs in the app.
    const handleEnterKey = (e: KeyboardEvent) => {
      // isComposing: Enter is confirming a Vietnamese (Telex/VNI) syllable
      if (e.key === 'Enter' && !e.isComposing) {
        const target = e.target as HTMLElement
        if (
          target &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
          !(target as HTMLInputElement).form // not in a form that should submit
        ) {
          e.preventDefault()
          target.blur()
        }
      }
    }
    document.addEventListener('keydown', handleEnterKey)

    // ── Phones: pin root to visualViewport ─────────────────────────────────
    const ios = isIOS()
    if (!ios && !isAndroid()) {
      return () => {
        document.removeEventListener('keydown', handleEnterKey)
      }
    }

    const vv = window.visualViewport
    if (!vv) {
      return () => {
        document.removeEventListener('keydown', handleEnterKey)
      }
    }

    const root = document.getElementById('root')
    if (!root) {
      return () => {
        document.removeEventListener('keydown', handleEnterKey)
      }
    }

    // Centre via transform (position:fixed removes element from normal flow,
    // so margin:auto does not work for horizontal centering)
    const centre = () => {
      root.style.left = '50%'
      root.style.transform = 'translateX(-50%)'
      root.style.margin = '0'
    }
    const resetStyles = () => {
      for (const prop of ['position', 'top', 'bottom', 'left', 'width', 'height', 'maxWidth', 'transform', 'margin'] as const) {
        root.style[prop] = ''
      }
    }
    if (ios) centre()

    let wasOpen = false
    let cancelReveal: (() => void) | null = null

    let rafId: number | null = null

    const syncViewport = () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        // Keyboard closed → fill the whole screen (top:0 + bottom:0). Sizing
        // to vv.height here left a blank strip under the tab bar in iOS 26
        // home-screen apps, whose visual viewport excludes the status bar.
        // Keyboard open → the layout viewport keeps its height while vv
        // shrinks, so track vv to keep inputs above the keyboard.
        const keyboardOpen = vv.height < window.innerHeight * KEYBOARD_RATIO
        // Only follow the keyboard for fields inside #root. Sheets are portaled
        // to <body> and size themselves (useKeyboardInset); shrinking the page
        // behind them re-laid out the tab bar and every framer `layoutId` pill,
        // which then sprang up and down on each focus.
        const field = document.activeElement
        const pinned = keyboardOpen && root.contains(field)
        document.documentElement.toggleAttribute('data-keyboard', pinned)
        // The page just got shorter: bring the field being typed in into view
        if (pinned && !wasOpen && isTextField(field)) {
          const scroller = field.closest<HTMLElement>('.overflow-y-auto')
          cancelReveal?.()
          cancelReveal = scroller ? revealFieldInContainer(field, scroller, 60) : null
        }
        wasOpen = pinned

        if (!ios && !pinned) {
          resetStyles()
          return
        }
        if (!ios) centre()
        // Respect max-width: 480px; use full visual width on narrower screens
        root.style.position = 'fixed'
        root.style.width = `${Math.min(vv.width, 480)}px`
        root.style.maxWidth = '100%'

        if (pinned) {
          root.style.top = `${vv.offsetTop}px`
          root.style.bottom = ''
          root.style.height = `${vv.height}px`
        } else if (isStandalone()) {
          // iOS 26 home-screen apps (WebKit 301108): 100%, 100dvh and
          // 100svh — and innerHeight — stop one status-bar height (~59pt)
          // short of the screen; only 100lvh reaches the bottom edge. html
          // and body get the same height in index.css, or they clip #root.
          root.style.top = '0'
          root.style.bottom = ''
          root.style.height = '100lvh'
        } else {
          root.style.top = '0'
          root.style.bottom = '0'
          root.style.height = 'auto'
        }
      })
    }

    // Sync once immediately (keyboard might already be open e.g. after refresh)
    syncViewport()

    vv.addEventListener('resize', syncViewport)
    vv.addEventListener('scroll', syncViewport)

    // Block the body from scrolling when iOS auto-scrolls on input focus
    const blockBodyScroll = (e: Event) => e.preventDefault()
    document.body.addEventListener('scroll', blockBodyScroll, { passive: false })

    return () => {
      document.removeEventListener('keydown', handleEnterKey)
      vv.removeEventListener('resize', syncViewport)
      vv.removeEventListener('scroll', syncViewport)
      document.body.removeEventListener('scroll', blockBodyScroll)

      cancelReveal?.()
      document.documentElement.removeAttribute('data-keyboard')
      resetStyles()
    }
  }, [])
}
