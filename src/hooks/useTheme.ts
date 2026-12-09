import { useSyncExternalStore } from 'react'
import { getPersonalization, type ThemePreference } from '@/lib/personalization'
import { resolveTheme, setThemePreference, subscribeTheme, type ResolvedTheme } from '@/lib/theme'

// Snapshot is a primitive string so useSyncExternalStore can compare it.
const getSnapshot = () => {
  const pref = getPersonalization().theme
  return `${pref}:${resolveTheme(pref)}`
}

/** Current theme preference + the theme actually shown, kept in sync app-wide. */
export function useTheme() {
  const snapshot = useSyncExternalStore(subscribeTheme, getSnapshot)
  const [preference, resolved] = snapshot.split(':') as [ThemePreference, ResolvedTheme]
  return { preference, resolved, setPreference: setThemePreference }
}
