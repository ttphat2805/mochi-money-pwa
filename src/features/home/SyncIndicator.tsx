import { useSyncExternalStore } from 'react'
import { CloudAlert, CloudCheck, CloudOff, CloudUpload, type LucideIcon } from 'lucide-react'
import { getCloudState, isPasskeySupported, subscribeCloudState } from '@/lib/cloudBackup'
import { getSyncStatus, type SyncKind } from '@/lib/syncStatus'
import { triggerHaptic } from '@/lib/haptic'
import { cn } from '@/lib/utils'

const subscribeOnline = (cb: () => void) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

const ICONS: Record<SyncKind, LucideIcon> = {
  off: CloudOff,
  syncing: CloudUpload,
  pending: CloudUpload,
  offline: CloudOff,
  error: CloudAlert,
  synced: CloudCheck,
}

/** Corner dot: amber nudges to turn backup on, red asks for attention */
const DOT: Partial<Record<SyncKind, string>> = {
  off: 'bg-warning',
  error: 'bg-danger',
}

/**
 * Cloud backup status on the home header (accent band, white icons).
 * Tap → Settings, where the backup card lives.
 */
export function SyncIndicator({ onOpen }: { onOpen: () => void }) {
  const state = useSyncExternalStore(subscribeCloudState, getCloudState)
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine)
  if (!state.enabled && !isPasskeySupported()) return null

  const status = getSyncStatus(state, online)
  const Icon = ICONS[status.kind]
  const dot = DOT[status.kind]

  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic('light')
        onOpen()
      }}
      title={status.text}
      aria-label={`Sao lưu: ${status.text}`}
      className="glass-on-accent relative !min-h-11 flex size-11 shrink-0 items-center justify-center rounded-[16px] active:scale-95 transition-transform"
    >
      <Icon
        className={cn('size-[18px]', status.kind === 'syncing' && 'sync-pulse', status.kind === 'off' && 'opacity-80')}
        aria-hidden
      />
      {dot && (
        <span
          className={cn('absolute right-2 top-2 size-2 rounded-full ring-2 ring-white/70', dot)}
          aria-hidden
        />
      )}
    </button>
  )
}
