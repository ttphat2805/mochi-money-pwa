import { useState, useEffect } from 'react'
import { Smartphone } from 'lucide-react'
import { CloseButton } from '@/components/CloseButton'
import { useInstallPrompt } from '@/hooks/useInstallPrompt'
import { trackEvent } from '@/lib/analytics'
import { triggerHaptic } from '@/lib/haptic'
import { useAppStore } from '@/stores/appStore'

const DISMISS_KEY = 'install-banner-dismissed'
const SHOW_DELAY_MS = 3000

function isDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) !== null
  } catch {
    return false
  }
}

/**
 * Small "install Mochi" nudge above the bottom nav. Shown on iOS (share menu)
 * and wherever the browser offered a native install prompt. Hidden during the onboarding, which has its own
 * install step, and for the rest of that visit.
 */
export function InstallBanner() {
  const { platform, canPrompt, justInstalled } = useInstallPrompt()
  const onboardingShown = useAppStore((s) => s.onboardingShownThisSession)
  const openGuide = useAppStore((s) => s.setInstallGuideOpen)
  const [ready, setReady] = useState(false)
  const [dismissed, setDismissed] = useState(isDismissed)

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), SHOW_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])

  // Android/desktop: only when the browser offers a prompt — Chrome never does
  // once Mochi is installed, so installed users opening a tab aren't nagged.
  const installable = canPrompt || platform === 'ios-safari' || platform === 'ios-other'
  const visible =
    ready && installable && !justInstalled && !dismissed && !onboardingShown

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Storage blocked — hidden for this visit only
    }
    setDismissed(true)
  }

  if (!visible) return null

  return (
    <div
      className="fixed left-4 right-4 z-40 mx-auto max-w-[448px]"
      style={{
        bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))',
        animation: 'slideUp 0.3s ease-out',
      }}
    >
      <div
        className="flex items-center gap-3 rounded-2xl border border-border p-3 pl-4"
        style={{ backgroundColor: 'var(--color-surface2)' }}
      >
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light')
            trackEvent('install_guide_opened', { source: 'banner' })
            openGuide(true)
          }}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <Smartphone size={22} className="shrink-0 text-accent-dark" />
          <span className="min-w-0 flex-1">
            <span className="mb-0.5 block text-sm font-semibold text-text">Cài Mochi lên màn hình chính</span>
            <span className="block text-[12px] text-text-muted">
              Mở nhanh, dùng offline · <span className="font-semibold text-accent-dark">Xem cách cài</span>
            </span>
          </span>
        </button>
        <CloseButton onClick={dismiss} size="sm" label="Ẩn gợi ý cài đặt" />
      </div>
    </div>
  )
}
