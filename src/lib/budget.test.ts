import { describe, expect, it } from 'vitest'
import {
  FORECAST_MIN_DAYS,
  getDailyAllowance,
  getMonthlyBudget,
  getPlannedDailyBudget,
  getRemainingBudget,
  getSpendingForecast,
  getSpentPct,
} from '@/lib/budget'

describe('getMonthlyBudget', () => {
  it('is income + extra income − saving goal', () => {
    expect(getMonthlyBudget({ income: 15_000_000, extraIncome: 2_000_000, savingTarget: 5_000_000 })).toBe(
      12_000_000,
    )
  })

  it('treats missing / null values as 0', () => {
    expect(getMonthlyBudget({})).toBe(0)
    expect(getMonthlyBudget({ income: null, savingTarget: null })).toBe(0)
    expect(getMonthlyBudget({ income: 10_000_000 })).toBe(10_000_000)
  })

  it('never goes below 0 when the saving goal exceeds income', () => {
    expect(getMonthlyBudget({ income: 3_000_000, savingTarget: 5_000_000 })).toBe(0)
  })
})

describe('getRemainingBudget', () => {
  it('can go negative when over budget', () => {
    expect(getRemainingBudget(1_000_000, 400_000)).toBe(600_000)
    expect(getRemainingBudget(1_000_000, 1_250_000)).toBe(-250_000)
  })
})

describe('getDailyAllowance', () => {
  it('splits the remaining budget over the days left', () => {
    expect(getDailyAllowance(600_000, 10)).toBe(60_000)
  })

  it('returns null once the budget is used up', () => {
    expect(getDailyAllowance(0, 10)).toBeNull()
    expect(getDailyAllowance(-50_000, 10)).toBeNull()
  })

  it('guards against 0 days left', () => {
    expect(getDailyAllowance(100_000, 0)).toBe(100_000)
  })
})

describe('getSpentPct', () => {
  it('is unclamped and 0 without a budget', () => {
    expect(getSpentPct(500_000, 1_000_000)).toBe(50)
    expect(getSpentPct(1_500_000, 1_000_000)).toBe(150)
    expect(getSpentPct(500_000, 0)).toBe(0)
  })
})

describe('getSpendingForecast', () => {
  it(`is null before ${FORECAST_MIN_DAYS} days have elapsed`, () => {
    expect(getSpendingForecast(500_000, FORECAST_MIN_DAYS - 1, 30, 3_000_000)).toBeNull()
  })

  it('projects the month-end total at the current pace', () => {
    expect(getSpendingForecast(1_000_000, 10, 30, 2_500_000)).toEqual({
      dailyAverage: 100_000,
      projectedTotal: 3_000_000,
      vsBudget: 500_000,
    })
  })

  it('has no budget comparison without a budget', () => {
    expect(getSpendingForecast(1_000_000, 10, 30, 0)?.vsBudget).toBeNull()
  })
})

describe('getPlannedDailyBudget', () => {
  it('floors budget / days in month', () => {
    expect(getPlannedDailyBudget(1_000_000, 30)).toBe(33_333)
    expect(getPlannedDailyBudget(1_000_000, 0)).toBe(0)
  })
})
