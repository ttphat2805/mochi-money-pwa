import { useMemo, useSyncExternalStore } from 'react'
import {
  canPromptInstall,
  getInstallPlatform,
  promptInstall,
  subscribeInstallPrompt,
  wasInstalledThisSession,
  type InstallPlatform,
} from '@/lib/pwaInstall'

export interface InstallPromptState {
  platform: InstallPlatform
  /** The browser offered a native install dialog (Chromium only). */
  canPrompt: boolean
  /** Installed during this visit (`appinstalled` fired). */
  justInstalled: boolean
  promptInstall: typeof promptInstall
}

export function useInstallPrompt(): InstallPromptState {
  const canPrompt = useSyncExternalStore(subscribeInstallPrompt, canPromptInstall, () => false)
  const justInstalled = useSyncExternalStore(subscribeInstallPrompt, wasInstalledThisSession, () => false)
  // UA / display mode do not change during a visit
  const platform = useMemo(() => getInstallPlatform(), [])
  return { platform, canPrompt, justInstalled, promptInstall }
}
