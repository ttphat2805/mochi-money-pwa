import { formatBackupTime } from './backupTime'
import type { CloudBackupState } from './cloudBackup'

export type SyncKind = 'off' | 'syncing' | 'pending' | 'offline' | 'error' | 'synced'

export interface SyncStatus {
  kind: SyncKind
  /** Short Vietnamese description (tooltip / aria-label / status line) */
  text: string
}

/** One status for the home header indicator, most urgent first. */
export function getSyncStatus(state: CloudBackupState, online: boolean, now = new Date()): SyncStatus {
  if (!state.enabled) return { kind: 'off', text: 'Chưa bật sao lưu tự động' }
  if (state.uploading) return { kind: 'syncing', text: 'Đang sao lưu…' }
  if (state.needsReauth) return { kind: 'error', text: 'Cần xác thực Face ID để tiếp tục sao lưu' }
  if (state.dirty && !online) return { kind: 'offline', text: 'Đang offline · sẽ sao lưu khi có mạng' }
  if (state.lastError) return { kind: 'error', text: `Chưa sao lưu được: ${state.lastError}` }
  if (state.dirty) return { kind: 'pending', text: 'Có thay đổi chờ sao lưu' }
  if (state.lastBackupAt) return { kind: 'synced', text: `Đã sao lưu ${formatBackupTime(state.lastBackupAt, now)}` }
  return { kind: 'pending', text: 'Chưa có bản sao lưu' }
}
