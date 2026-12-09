import { useEffect, useState, type CSSProperties } from 'react'

/**
 * useKeyboardInset
 *
 * Returns the height (px) of the on-screen keyboard currently covering the
 * bottom of the layout viewport, and the visible viewport height.
 *
 * Why not vaul's built-in `repositionInputs`: it toggles an internal
 * `keyboardIsOpen` flag on every visualViewport resize > 60px. iOS fires
 * several resize events while the keyboard + suggestion bar animate, so the
 * flag can end up inverted and the drawer keeps its shrunken inline height
 * after the keyboard closes (blank gap, clipped numpad).
 *
 * This hook is stateless with respect to "open/closed": every value is derived
 * from the current visualViewport, so closing the keyboard always yields 0.
 */

// Ignore small viewport changes (iOS toolbar / predictive bar jitter)
const MIN_KEYBOARD_HEIGHT = 80
/** vv.height below this share of innerHeight means the soft keyboard is up */
const KEYBOARD_RATIO = 0.85
/**
 * While the keyboard stays up, iOS nudges the viewport by a few px (suggestion
 * bar, pan) when focus moves between fields — ignore those so the sheet
 * doesn't twitch.
 */
const JITTER_PX = 32

function isJitter(prev: KeyboardInset, next: KeyboardInset): boolean {
  return (
    prev.open &&
    next.open &&
    Math.abs(prev.inset - next.inset) < JITTER_PX &&
    Math.abs(prev.viewportHeight - next.viewportHeight) < JITTER_PX
  )
}

interface KeyboardInset {
  /** px covered by the keyboard at the bottom of the layout viewport */
  inset: number
  /** visible viewport height (px) */
  viewportHeight: number
  /**
   * Soft keyboard is up. Not the same as `inset > 0`: iOS 26 home-screen apps
   * may pan the visual viewport all the way down instead, so nothing is
   * "covered" (inset 0) while the keyboard still takes half the screen.
   */
  open: boolean
}

function readInset(): KeyboardInset {
  const vv = window.visualViewport
  if (!vv) return { inset: 0, viewportHeight: window.innerHeight, open: false }

  const covered = window.innerHeight - vv.height - vv.offsetTop
  const inset = covered >= MIN_KEYBOARD_HEIGHT ? Math.round(covered) : 0
  return {
    inset,
    viewportHeight: Math.round(vv.height),
    open: inset > 0 || vv.height < window.innerHeight * KEYBOARD_RATIO,
  }
}

export function useKeyboardInset(enabled = true): KeyboardInset {
  const [state, setState] = useState<KeyboardInset>(() =>
    typeof window === 'undefined'
      ? { inset: 0, viewportHeight: 0, open: false }
      : readInset(),
  )

  useEffect(() => {
    if (!enabled) return
    const vv = window.visualViewport
    if (!vv) return

    let rafId: number | null = null
    let settleTimer: ReturnType<typeof setTimeout> | null = null

    const sync = () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        const next = readInset()
        setState((prev) =>
          (prev.inset === next.inset &&
            prev.viewportHeight === next.viewportHeight &&
            prev.open === next.open) ||
          isJitter(prev, next)
            ? prev
            : next,
        )
      })
    }

    // iOS standalone PWAs sometimes skip the final resize event after the
    // keyboard hides — re-measure once the dismiss animation has settled.
    const syncAfterBlur = () => {
      if (settleTimer) clearTimeout(settleTimer)
      settleTimer = setTimeout(sync, 350)
    }

    sync()
    vv.addEventListener('resize', sync)
    vv.addEventListener('scroll', sync)
    document.addEventListener('focusout', syncAfterBlur)

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      if (settleTimer) clearTimeout(settleTimer)
      vv.removeEventListener('resize', sync)
      vv.removeEventListener('scroll', sync)
      document.removeEventListener('focusout', syncAfterBlur)
    }
  }, [enabled])

  return enabled ? state : { inset: 0, viewportHeight: state.viewportHeight, open: false }
}

/**
 * Bottom-sheet style while the keyboard is up: sit on top of it and fit the
 * visible area below the status bar / Dynamic Island (the status bar overlays
 * the page in the home-screen app, so the visible top is under it).
 * `fill` uses a fixed height instead of a cap (Quick Add).
 */
export function keyboardSheetStyle(kb: KeyboardInset, fill = false): CSSProperties | undefined {
  if (!kb.open) return undefined
  const size = `calc(${kb.viewportHeight}px - env(safe-area-inset-top) - 8px)`
  return fill ? { bottom: kb.inset, height: size } : { bottom: kb.inset, maxHeight: size }
}
