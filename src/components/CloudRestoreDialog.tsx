import { ConfirmDialog } from '@/components/ConfirmDialog'
import { formatBackupTime } from '@/lib/backupTime'
import type { CloudSnapshot } from '@/lib/cloudBackup'

/** Confirms replacing local data with a downloaded cloud snapshot. */
export function CloudRestoreDialog({
  snapshot,
  loading,
  onCancel,
  onConfirm,
}: {
  snapshot: CloudSnapshot | null
  loading: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <ConfirmDialog
      open={!!snapshot}
      onClose={onCancel}
      onConfirm={onConfirm}
      loading={loading}
      variant="warning"
      title="Khôi phục bản sao lưu?"
      description={
        snapshot
          ? `Sao lưu ${formatBackupTime(snapshot.createdAt)} · ${snapshot.transactionCount} giao dịch. Dữ liệu hiện có trên máy sẽ được thay bằng bản này.`
          : undefined
      }
      confirmLabel="Khôi phục"
    />
  )
}
