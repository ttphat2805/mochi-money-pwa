import { useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import {
  applyCloudSnapshot,
  deleteCloudData,
  disableCloudBackup,
  enableCloudBackup,
  fetchCloudSnapshot,
  getCloudState,
  isUserCancel,
  reauthenticate,
  subscribeCloudState,
  uploadNow,
  type CloudSnapshot,
} from '@/lib/cloudBackup'

type Busy = 'enable' | 'upload' | 'reauth' | 'fetch' | 'restore' | 'delete' | null

/** Cloud backup state + actions with toasts, shared by Settings and Home. */
export function useCloudBackup() {
  const state = useSyncExternalStore(subscribeCloudState, getCloudState)
  const [busy, setBusy] = useState<Busy>(null)
  /** Snapshot downloaded and waiting for the user to confirm the restore */
  const [pending, setPending] = useState<CloudSnapshot | null>(null)

  const run = async (kind: Exclude<Busy, null>, fn: () => Promise<void>) => {
    setBusy(kind)
    try {
      await fn()
    } catch (err) {
      if (!isUserCancel(err)) toast.error(err instanceof Error ? err.message : 'Có lỗi xảy ra')
    } finally {
      setBusy(null)
    }
  }

  return {
    state,
    busy,
    pending,
    enable: () => run('enable', async () => {
      await enableCloudBackup()
      toast.success('Đã bật sao lưu tự động')
    }),
    backupNow: () => run('upload', async () => {
      await uploadNow()
      toast.success('Đã sao lưu')
    }),
    reauth: () => run('reauth', reauthenticate),
    /** Face ID → download the newest snapshot → ask before replacing local data */
    startRestore: () => run('fetch', async () => {
      const snap = await fetchCloudSnapshot()
      if (!snap) toast('Passkey này chưa có bản sao lưu nào')
      else setPending(snap)
    }),
    cancelRestore: () => setPending(null),
    confirmRestore: () => run('restore', async () => {
      if (!pending) return
      await applyCloudSnapshot(pending)
      setPending(null)
      toast.success('Đã khôi phục dữ liệu')
      setTimeout(() => window.location.reload(), 800)
    }),
    disable: () => {
      disableCloudBackup()
      toast('Đã tắt sao lưu trên máy này')
    },
    deleteCloud: () => run('delete', async () => {
      await deleteCloudData()
      toast.success('Đã xoá dữ liệu trên cloud')
    }),
  }
}
