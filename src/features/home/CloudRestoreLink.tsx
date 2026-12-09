import { Fingerprint, Loader2 } from 'lucide-react'
import { CloudRestoreDialog } from '@/components/CloudRestoreDialog'
import { useCloudBackup } from '@/hooks/useCloudBackup'
import { isPasskeySupported } from '@/lib/cloudBackup'
import { triggerHaptic } from '@/lib/haptic'

/**
 * Empty-state shortcut for a fresh install: "used Mochi before?" → Face ID →
 * restore the newest cloud snapshot. Hidden once backup is on for this device.
 */
export function CloudRestoreLink() {
  const cloud = useCloudBackup()
  if (!isPasskeySupported() || cloud.state.enabled) return null

  return (
    <>
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light')
          void cloud.startRestore()
        }}
        disabled={cloud.busy !== null}
        className="mt-3 flex items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-accent-dark active:scale-95 transition-transform disabled:opacity-60"
      >
        {cloud.busy === 'fetch' ? <Loader2 size={15} className="animate-spin" /> : <Fingerprint size={15} aria-hidden />}
        Đã dùng Mochi trước đây? Khôi phục dữ liệu
      </button>
      <CloudRestoreDialog
        snapshot={cloud.pending}
        loading={cloud.busy === 'restore'}
        onCancel={cloud.cancelRestore}
        onConfirm={() => void cloud.confirmRestore()}
      />
    </>
  )
}
