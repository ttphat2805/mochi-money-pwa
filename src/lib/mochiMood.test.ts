import { describe, expect, it } from 'vitest'
import { getMochiSays, type MonthFacts } from '@/lib/mochiMood'

const base: MonthFacts = { isCurrentMonth: true, total: 5_000_000, prevTotal: 0, budget: 10_000_000, day: 15, daysInMonth: 30 }
const mood = (f: Partial<MonthFacts>) => getMochiSays({ ...base, ...f }).mood

describe('getMochiSays', () => {
  it('sleeps when nothing was spent', () => {
    expect(mood({ total: 0 })).toBe('sleepy')
  })

  it('is proud on pace, worried when too fast or over budget', () => {
    expect(getMochiSays(base)).toEqual({ mood: 'proud', text: 'Giỏi ghê! Còn 5tr cho 16 ngày nữa.' })
    expect(mood({ total: 7_000_000 })).toBe('worried')
    expect(mood({ total: 11_000_000 })).toBe('worried')
  })

  it('judges a finished month by its result, not its pace', () => {
    expect(mood({ isCurrentMonth: false, total: 9_900_000, day: 1 })).toBe('proud')
    expect(mood({ isCurrentMonth: false, total: 10_100_000 })).toBe('worried')
  })

  it('compares with the previous period when there is no budget', () => {
    expect(mood({ budget: 0, prevTotal: 6_000_000 })).toBe('proud')
    expect(mood({ budget: 0, prevTotal: 4_000_000 })).toBe('happy')
    expect(mood({ budget: 0 })).toBe('happy')
  })
})
