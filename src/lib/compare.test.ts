import { describe, expect, it } from 'vitest'
import { getPrevMonthKey, lastNMonthKeys, monthChange, samePeriodLastMonth, sumByCategory, sumByMonth, trendStats } from './compare'

describe('getPrevMonthKey', () => {
  it('steps back a month, wrapping the year', () => {
    expect(getPrevMonthKey('2026-12')).toBe('2026-11')
    expect(getPrevMonthKey('2027-01')).toBe('2026-12')
  })
})

describe('samePeriodLastMonth', () => {
  it('covers day 1 … same day of last month', () => {
    expect(samePeriodLastMonth('2026-12-09')).toEqual({ from: '2026-11-01', to: '2026-11-09', endDay: 9 })
  })

  it('clamps to the end of a shorter month', () => {
    expect(samePeriodLastMonth('2026-03-31').to).toBe('2026-02-28')
    expect(samePeriodLastMonth('2028-03-30').to).toBe('2028-02-29') // leap year
    expect(samePeriodLastMonth('2026-12-31').to).toBe('2026-11-30')
  })

  it('crosses the year boundary', () => {
    expect(samePeriodLastMonth('2027-01-15')).toEqual({ from: '2026-12-01', to: '2026-12-15', endDay: 15 })
  })
})

describe('sumByCategory', () => {
  it('sums per category and skips notes and deleted rows', () => {
    const totals = sumByCategory([
      { categoryId: 1, amount: 100 },
      { categoryId: 1, amount: 50 },
      { categoryId: 2, amount: 70 },
      { categoryId: 2, amount: 999, isNote: true },
      { categoryId: 1, amount: 999, deletedAt: '2026-12-01T00:00:00Z' },
    ])
    expect(totals.get(1)).toBe(150)
    expect(totals.get(2)).toBe(70)
  })
})

describe('monthChange', () => {
  it('reports the difference and the relative change', () => {
    expect(monthChange(80, 100)).toEqual({ diff: -20, pct: -20 })
    expect(monthChange(150, 100)).toEqual({ diff: 50, pct: 50 })
  })

  it('has no percentage without a previous value', () => {
    expect(monthChange(100, 0)).toEqual({ diff: 100, pct: null })
  })
})

describe('lastNMonthKeys', () => {
  it('lists n months ending with the current one, across years', () => {
    expect(lastNMonthKeys('2027-02-10', 4)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
    expect(lastNMonthKeys('2026-12-09', 1)).toEqual(['2026-12'])
  })
})

describe('sumByMonth', () => {
  it('zero-fills, ignores other months, notes and deleted rows', () => {
    expect(
      sumByMonth(
        [
          { date: '2026-11-03', amount: 100 },
          { date: '2026-11-20', amount: 50 },
          { date: '2026-12-01', amount: 30 },
          { date: '2026-12-02', amount: 999, isNote: true },
          { date: '2026-12-02', amount: 999, deletedAt: '2026-12-02T00:00:00Z' },
          { date: '2026-08-01', amount: 999 },
        ],
        ['2026-10', '2026-11', '2026-12'],
      ),
    ).toEqual([
      { monthKey: '2026-10', total: 0 },
      { monthKey: '2026-11', total: 150 },
      { monthKey: '2026-12', total: 30 },
    ])
  })
})

describe('trendStats', () => {
  const months = [
    { monthKey: '2026-09', total: 300 },
    { monthKey: '2026-10', total: 100 },
    { monthKey: '2026-11', total: 200 },
    { monthKey: '2026-12', total: 10 }, // running month
  ]

  it('excludes the running month from average, highest and lowest', () => {
    expect(trendStats(months, '2026-12')).toEqual({
      average: 200,
      highest: { monthKey: '2026-09', total: 300 },
      lowest: { monthKey: '2026-10', total: 100 },
    })
  })

  it('skips empty months before the first spending', () => {
    const withLead = [{ monthKey: '2026-07', total: 0 }, { monthKey: '2026-08', total: 0 }, ...months]
    expect(trendStats(withLead, '2026-12').lowest).toEqual({ monthKey: '2026-10', total: 100 })
    expect(trendStats(withLead, '2026-12').average).toBe(200)
  })

  it('keeps empty months after the first spending', () => {
    const gap = [{ monthKey: '2026-10', total: 100 }, { monthKey: '2026-11', total: 0 }, { monthKey: '2026-12', total: 5 }]
    expect(trendStats(gap, '2026-12')).toEqual({ average: 50, highest: { monthKey: '2026-10', total: 100 }, lowest: { monthKey: '2026-11', total: 0 } })
  })

  it('returns nulls when only the running month exists', () => {
    expect(trendStats([{ monthKey: '2026-12', total: 5 }], '2026-12')).toEqual({ average: 0, highest: null, lowest: null })
  })
})
