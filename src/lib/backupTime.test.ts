import { describe, expect, it } from 'vitest'
import { formatBackupTime } from './backupTime'

const now = new Date(2026, 11, 9, 15, 0)
const at = (y: number, m: number, d: number, h: number, min: number) => new Date(y, m, d, h, min).toISOString()

describe('formatBackupTime', () => {
  it('describes recent times relative to now', () => {
    expect(formatBackupTime(new Date(2026, 11, 9, 14, 59, 30).toISOString(), now)).toBe('vừa xong')
    expect(formatBackupTime(at(2026, 11, 9, 14, 32), now)).toBe('lúc 14:32 hôm nay')
    expect(formatBackupTime(at(2026, 11, 8, 9, 5), now)).toBe('lúc 09:05 hôm qua')
  })

  it('falls back to a date, with the year when it differs', () => {
    expect(formatBackupTime(at(2026, 11, 3, 8, 0), now)).toBe('lúc 08:00 · 03/12')
    expect(formatBackupTime(at(2025, 0, 2, 8, 0), now)).toBe('lúc 08:00 · 02/01/2025')
    expect(formatBackupTime('nope', now)).toBe('')
  })
})
