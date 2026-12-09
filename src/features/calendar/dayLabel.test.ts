import { describe, expect, it } from 'vitest'
import { getDayLabel } from './dayLabel'

describe('getDayLabel', () => {
  const today = '2026-12-09' // Wednesday

  it('names today, yesterday and tomorrow', () => {
    expect(getDayLabel('2026-12-09', today).title).toBe('Hôm nay')
    expect(getDayLabel('2026-12-08', today).title).toBe('Hôm qua')
    expect(getDayLabel('2026-12-10', today).title).toBe('Ngày mai')
  })

  it('uses the weekday otherwise, with a dd/MM/yyyy date line', () => {
    expect(getDayLabel('2026-10-26', today)).toEqual({ title: 'Thứ Hai', sub: '26/10/2026' })
    expect(getDayLabel('2026-12-06', today).title).toBe('Chủ nhật')
  })

  it('handles month and year boundaries for yesterday / tomorrow', () => {
    expect(getDayLabel('2026-12-31', '2027-01-01').title).toBe('Hôm qua')
    expect(getDayLabel('2027-01-01', '2026-12-31').title).toBe('Ngày mai')
  })
})
