import { track } from '@vercel/analytics'

/**
 * Anonymous product events (Vercel Web Analytics). Only the names and small
 * enum-like properties below are ever sent: never amounts, categories, notes
 * or anything else from the user's data.
 */
type AppEvent =
  | { name: 'onboarding_finished'; props: { action: 'start_adding' | 'explore' | 'skip'; step: number; platform: string } }
  | { name: 'install_guide_opened'; props: { source: 'banner' | 'settings' } }
  | { name: 'install_prompt'; props: { outcome: 'accepted' | 'dismissed' | 'unavailable'; source: 'onboarding' | 'sheet' } }
  | { name: 'app_installed'; props: { platform: string } }

export function trackEvent<N extends AppEvent['name']>(
  name: N,
  props: Extract<AppEvent, { name: N }>['props'],
): void {
  try {
    track(name, props)
  } catch {
    // Analytics must never break the app (blocked script, offline, …)
  }
}
