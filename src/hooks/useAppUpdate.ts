import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { triggerHaptic } from '@/lib/haptic'
import { coverAndUpdate, revealUpdatedApp } from '@/lib/updateSplash'

/**
 * Registers the service worker and offers new versions through a toast.
 * The new version only takes over after a tap, so the app never reloads
 * while the user is typing. If ignored, it applies on the next cold start.
 *
 * `ready`: the <Toaster> is on screen. A toast fired before that is lost.
 */
export function useAppUpdate(ready: boolean) {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, reg) => setRegistration(reg) })

  // An installed app is resumed far more often than it is reloaded, and the
  // browser only looks for a new version on load — so ask on every resume.
  useEffect(() => {
    if (!registration) return
    const check = () => {
      if (document.visibilityState !== 'visible') return
      registration.update().catch(() => {
        // Offline or a flaky network: the next resume tries again
      })
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [registration])

  // Second half of the update animation, once the new version is ready
  useEffect(() => {
    if (!ready) return
    void revealUpdatedApp().then((updated) => {
      if (updated) toast.success('Đã lên bản mới')
    })
  }, [ready])

  useEffect(() => {
    if (!ready || !needRefresh) return
    toast('Có bản cập nhật mới', {
      id: 'app-update',
      action: {
        label: 'Cập nhật',
        // Activates the waiting version; the page reloads once it takes over
        onClick: () => {
          triggerHaptic('medium')
          void coverAndUpdate(() => updateServiceWorker(true))
        },
      },
      // Closes the toast and stays quiet for the rest of this session
      cancel: { label: 'Để sau', onClick: () => {} },
      duration: Infinity,
    })
  }, [ready, needRefresh, updateServiceWorker])
}
