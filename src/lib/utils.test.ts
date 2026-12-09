import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  formatBudgetPct,
  formatDateToString,
  formatShort,
  getCurrentMonthString,
  getDateLabel,
  getDateNDaysAgo,
  getDaysInMonth,
  getDaysLeftInMonth,
  getLast6Months,
  getLast7Days,
  getMonthLabel,
  getShortWeekday,
  getTodayString,
  getVietnameseDateLabel,
  parseVNDInput,
  sumSpent,
} from '@/lib/utils'

/** Freeze "now" at an absolute instant (UTC ISO string). */
function setNow(iso: string) {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(iso))
}

afterEach(() => {
  vi.useRealTimers()
})

// ── Spending totals ─────────────────────────────────────────────

describe('sumSpent', () => {
  it('sums plain transactions', () => {
    expect(sumSpent([{ amount: 35_000 }, { amount: 120_000 }])).toBe(155_000)
  })

  it('excludes notes (isNote) from totals', () => {
    expect(
      sumSpent([
        { amount: 35_000 },
        { amount: 1_000_000, isNote: true },
        { amount: 20_000, isNote: false },
      ]),
    ).toBe(55_000)
  })

  it('returns 0 for an empty list or notes only', () => {
    expect(sumSpent([])).toBe(0)
    expect(sumSpent([{ amount: 50_000, isNote: true }])).toBe(0)
  })
})

// ── Amount parsing / formatting ─────────────────────────────────

describe('parseVNDInput', () => {
  it('strips dot separators and non-digits', () => {
    expect(parseVNDInput('1.200.000')).toBe(1_200_000)
    expect(parseVNDInput('35.000đ')).toBe(35_000)
  })

  it('returns 0 for empty or non-numeric input', () => {
    expect(parseVNDInput('')).toBe(0)
    expect(parseVNDInput('abc')).toBe(0)
  })
})

describe('formatShort', () => {
  it.each([
    [0, '0đ'],
    [-5_000, '0đ'],
    [500, '500đ'],
    [95_000, '95k'],
    [999_499, '999k'],
    [999_600, '1tr'],
    [1_500_000, '1,5tr'],
    [2_000_000, '2tr'],
    [2_500_000_000, '2,5tỷ'],
  ])('%d → %s', (amount, expected) => {
    expect(formatShort(amount)).toBe(expected)
  })
})

describe('formatBudgetPct', () => {
  it('shows plain percentages up to 100', () => {
    expect(formatBudgetPct(42.4)).toBe('42%')
    expect(formatBudgetPct(100)).toBe('100%')
  })

  it('shows the overspent part above 100', () => {
    expect(formatBudgetPct(135)).toBe('Vượt 35%')
  })
})

// ── Dates (Asia/Ho_Chi_Minh, UTC+7, stored as 'YYYY-MM-DD') ─────

describe('today / month in Vietnam time', () => {
  it('uses Vietnam time, not UTC: 17:30 UTC on Dec 31 is already Jan 1', () => {
    setNow('2026-12-31T17:30:00Z')
    expect(getTodayString()).toBe('2027-01-01')
    expect(getCurrentMonthString()).toBe('2027-01')
  })

  it('stays on the same day just before Vietnam midnight', () => {
    setNow('2026-12-31T16:59:00Z')
    expect(getTodayString()).toBe('2026-12-31')
  })

  it('formatDateToString returns a zero-padded YYYY-MM-DD string', () => {
    expect(formatDateToString(new Date('2026-03-04T03:00:00Z'))).toBe('2026-03-04')
  })
})

describe('getDateNDaysAgo', () => {
  it('crosses month and year boundaries', () => {
    setNow('2027-01-01T05:00:00Z')
    expect(getDateNDaysAgo(0)).toBe('2027-01-01')
    expect(getDateNDaysAgo(1)).toBe('2026-12-31')
    expect(getDateNDaysAgo(32)).toBe('2026-11-30')
  })

  it('handles leap days', () => {
    setNow('2028-03-01T05:00:00Z')
    expect(getDateNDaysAgo(1)).toBe('2028-02-29')
  })
})

describe('getLast7Days / getLast6Months', () => {
  it('lists 7 days oldest first, ending today', () => {
    setNow('2026-12-03T05:00:00Z')
    expect(getLast7Days()).toEqual([
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ])
  })

  it('lists 6 months oldest first across a year boundary', () => {
    setNow('2027-02-15T05:00:00Z')
    expect(getLast6Months()).toEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02'])
  })
})

describe('getDaysLeftInMonth', () => {
  it('counts today as a remaining day', () => {
    setNow('2026-12-09T05:00:00Z')
    expect(getDaysLeftInMonth()).toBe(23)
  })

  it('is 1 on the last day of the month', () => {
    setNow('2027-02-28T05:00:00Z')
    expect(getDaysLeftInMonth()).toBe(1)
  })
})

describe('getDaysInMonth', () => {
  it('handles month lengths and leap years', () => {
    expect(getDaysInMonth(2026, 2)).toBe(28)
    expect(getDaysInMonth(2028, 2)).toBe(29)
    expect(getDaysInMonth(2026, 12)).toBe(31)
    expect(getDaysInMonth(2026, 4)).toBe(30)
  })
})

describe('labels', () => {
  it('getShortWeekday maps to Vietnamese weekday labels', () => {
    expect(getShortWeekday('2026-12-06')).toBe('CN')
    expect(getShortWeekday('2026-12-07')).toBe('T2')
    expect(getShortWeekday('2026-12-12')).toBe('T7')
  })

  it('getMonthLabel drops the leading zero', () => {
    expect(getMonthLabel('2026-03')).toBe('T3')
    expect(getMonthLabel('2026-10')).toBe('T10')
  })

  it('date labels say today / yesterday, else a date', () => {
    setNow('2026-12-09T05:00:00Z')
    expect(getDateLabel('2026-12-09')).toBe('Hôm nay')
    expect(getDateLabel('2026-12-08')).toBe('Hôm qua')
    expect(getDateLabel('2026-12-01')).toBe('1/12')
    expect(getVietnameseDateLabel('2026-12-01')).toBe('01/12/2026')
  })
})
