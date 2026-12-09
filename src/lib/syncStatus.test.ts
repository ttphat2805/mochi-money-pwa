import { describe, expect, it } from 'vitest'
import { getSyncStatus } from './syncStatus'

const now = new Date(2026, 11, 9, 15, 0)
const on = { enabled: true, token: 't' }

describe('getSyncStatus', () => {
  it('reports off when backup is disabled', () => {
    expect(getSyncStatus({ enabled: false }, true, now).kind).toBe('off')
  })

  it('orders states by urgency', () => {
    expect(getSyncStatus({ ...on, uploading: true, lastError: 'x' }, true, now).kind).toBe('syncing')
    expect(getSyncStatus({ ...on, needsReauth: true, dirty: true }, false, now).kind).toBe('error')
    expect(getSyncStatus({ ...on, dirty: true, lastError: 'x' }, false, now).kind).toBe('offline')
    expect(getSyncStatus({ ...on, dirty: true, lastError: 'Máy chủ lỗi' }, true, now)).toEqual({ kind: 'error', text: 'Chưa sao lưu được: Máy chủ lỗi' })
    expect(getSyncStatus({ ...on, dirty: true }, true, now).kind).toBe('pending')
  })

  it('shows when the last backup happened', () => {
    const at = new Date(2026, 11, 9, 14, 32).toISOString()
    expect(getSyncStatus({ ...on, lastBackupAt: at }, true, now)).toEqual({ kind: 'synced', text: 'Đã sao lưu lúc 14:32 hôm nay' })
  })
})
