import { db } from '@/lib/db'
import type { InstallPlatform } from '@/lib/pwaInstall'

const DONE_KEY = 'onboarding-done'

export function isOnboardingDone(): boolean {
  try {
    return localStorage.getItem(DONE_KEY) !== null
  } catch {
    return true // storage blocked — don't trap the user in the intro every visit
  }
}

export function markOnboardingDone(): void {
  try {
    localStorage.setItem(DONE_KEY, new Date().toISOString())
  } catch {
    // Private mode / storage full — the intro may show again next visit
  }
}

/**
 * True when any table the user writes to has rows. Categories are left out:
 * they are seeded on every first launch.
 */
async function hasUserData(): Promise<boolean> {
  const counts = await Promise.all([
    db.transactions.limit(1).count(),
    db.recurringTemplates.limit(1).count(),
    db.fixedExpenses.limit(1).count(),
    db.debts.limit(1).count(),
    db.extraIncomes.limit(1).count(),
    db.settings.limit(1).count(),
  ])
  return counts.some((n) => n > 0)
}

/**
 * First visit = no "done" flag AND no data yet. People who used Mochi before
 * the intro existed already have data: they get the flag silently instead of
 * a tour of an app they know.
 */
export async function shouldShowOnboarding(): Promise<boolean> {
  if (isOnboardingDone()) return false
  try {
    if (await hasUserData()) {
      markOnboardingDone()
      return false
    }
    return true
  } catch {
    return false // never block the app on the intro
  }
}

// ── Browser history ───────────────────────────────────────────
// The intro pushes one history entry so Android back / back-swipe closes it
// instead of acting on the screen underneath. When the intro closes another
// way, that entry is removed with history.back(); App's popstate handler must
// then ignore the resulting event.

let ignoreNextPop = false

/** Remove the intro's history entry without App popping a screen. */
export function popOnboardingHistoryEntry(): void {
  ignoreNextPop = true
  window.history.back()
}

/** For App's popstate handler: true (once) if this pop was ours. */
export function consumeOnboardingPop(): boolean {
  const ours = ignoreNextPop
  ignoreNextPop = false
  return ours
}

// ── Slide order ───────────────────────────────────────────────

export type SlideId = 'welcome' | 'install' | 'quickAdd' | 'insights' | 'privacy'

/**
 * iOS keeps Safari data and home-screen-app data apart, so there the install
 * step comes right after the welcome (before any data is entered). Elsewhere
 * data is shared and the install step closes the tour. Already installed →
 * no install step.
 */
export function slideOrder(platform: InstallPlatform): SlideId[] {
  const tour: SlideId[] = ['quickAdd', 'insights', 'privacy']
  if (platform === 'installed') return ['welcome', ...tour]
  if (platform === 'ios-safari' || platform === 'ios-other' || platform === 'in-app') {
    return ['welcome', 'install', ...tour]
  }
  return ['welcome', ...tour, 'install']
}
