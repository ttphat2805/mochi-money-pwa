import { describe, expect, it } from 'vitest'
import {
  addDays,
  buildLendHistory,
  buildPersonReminderText,
  buildReminderText,
  cleanPersonName,
  daysBetween,
  getDueLabel,
  getDueState,
  getPersonInitial,
  getRemaining,
  getSettledDate,
  normalizePersonName,
  planOffset,
  settledAtAfterEdit,
  sumPayments,
} from '@/lib/debt'
import type { Debt, DebtPayment } from '@/types'

const base: Debt = {
  direction: 'lend',
  kind: 'money',
  personName: 'Tuấn',
  amount: 500_000,
  date: '2026-12-01',
  createdAt: '2026-12-01T00:00:00.000Z',
}

describe('person names', () => {
  it('groups case, spacing and NFC/NFD variants', () => {
    expect(normalizePersonName('  tuấn  ')).toBe(normalizePersonName('Tuấn'))
    expect(normalizePersonName('Tuấn'.normalize('NFD'))).toBe(normalizePersonName('Tuấn'))
    expect(normalizePersonName('Nguyễn   Văn  A')).toBe('nguyễn văn a')
    expect(cleanPersonName('  Lan   Anh ')).toBe('Lan Anh')
  })

  it('uses the given (last) name for the avatar initial', () => {
    expect(getPersonInitial('Nguyễn Văn Ánh')).toBe('Á')
    expect(getPersonInitial('tuấn')).toBe('T')
    expect(getPersonInitial('   ')).toBe('?')
  })
})

describe('dates', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(daysBetween('2026-12-08', '2026-12-01')).toBe(-7)
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
  })
})

describe('amounts', () => {
  it('remaining is never negative and zero once settled', () => {
    expect(getRemaining(base, 200_000)).toBe(300_000)
    expect(getRemaining(base, 900_000)).toBe(0)
    expect(getRemaining({ ...base, settledAt: '2026-12-02T00:00:00Z' }, 0)).toBe(0)
    expect(
      sumPayments([
        { debtId: 1, amount: 1, date: '', createdAt: '' },
        { debtId: 1, amount: 2, date: '', createdAt: '' },
      ]),
    ).toBe(3)
  })
})

describe('getDueState', () => {
  const today = '2026-12-08'

  it('classifies overdue / today / soon / later / none', () => {
    expect(getDueState({ ...base, dueDate: '2026-12-05' }, today)).toEqual({ kind: 'overdue', days: 3 })
    expect(getDueState({ ...base, dueDate: today }, today)).toEqual({ kind: 'today' })
    expect(getDueState({ ...base, dueDate: '2026-12-11' }, today)).toEqual({ kind: 'soon', days: 3 })
    expect(getDueState({ ...base, dueDate: '2026-12-12' }, today)).toEqual({ kind: 'later', days: 4 })
    expect(getDueState(base, today)).toEqual({ kind: 'none' })
  })

  it('never reports a settled debt as overdue', () => {
    expect(getDueState({ ...base, dueDate: '2026-12-01', settledAt: 'x' }, today)).toEqual({ kind: 'none' })
  })

  it('labels', () => {
    expect(getDueLabel({ kind: 'overdue', days: 3 })).toBe('Quá hạn 3 ngày')
    expect(getDueLabel({ kind: 'none' })).toBeNull()
  })
})

describe('settledAtAfterEdit', () => {
  const now = 'NOW'

  it('settles when the amount is lowered to what was paid', () => {
    expect(settledAtAfterEdit({ kind: 'money', amount: 300, paid: 300, currentSettledAt: null, now })).toBe('NOW')
  })
  it('keeps the original settle timestamp', () => {
    expect(settledAtAfterEdit({ kind: 'money', amount: 300, paid: 300, currentSettledAt: 'T0', now })).toBe('T0')
  })
  it('reopens when the amount is raised above payments', () => {
    expect(settledAtAfterEdit({ kind: 'money', amount: 500, paid: 300, currentSettledAt: 'T0', now })).toBeNull()
  })
  it('leaves unpaid money and items unchanged', () => {
    expect(settledAtAfterEdit({ kind: 'money', amount: 500, paid: 0, currentSettledAt: null, now })).toBeNull()
    expect(settledAtAfterEdit({ kind: 'item', amount: 0, paid: 0, currentSettledAt: 'T0', now })).toBe('T0')
  })
})

describe('planOffset (bù trừ)', () => {
  it('cancels min(both sides), oldest debts first', () => {
    const plan = planOffset(
      [
        { debtId: 1, remaining: 300, date: '2026-12-05' },
        { debtId: 2, remaining: 200, date: '2026-12-01' },
      ],
      [{ debtId: 3, remaining: 400, date: '2026-12-03' }],
    )
    expect(plan.amount).toBe(400)
    expect(plan.payments).toEqual([
      { debtId: 2, amount: 200 }, // oldest lend first
      { debtId: 1, amount: 200 },
      { debtId: 3, amount: 400 },
    ])
  })

  it('is a no-op when only one side owes', () => {
    expect(planOffset([{ debtId: 1, remaining: 100, date: '2026-12-01' }], [])).toEqual({ amount: 0, payments: [] })
  })
})

describe('reminder texts', () => {
  it('mention the right amount and item', () => {
    expect(buildReminderText(base, 300_000)).toMatch(/300\.000đ/)
    expect(buildReminderText({ ...base, kind: 'item', title: 'Sạc MacBook' }, 0)).toMatch(/Sạc MacBook/)
    expect(buildReminderText({ ...base, direction: 'borrow' }, 500_000)).toMatch(/mình còn nợ bạn 500\.000đ/)
  })

  it('person-level text sums only what they owe me', () => {
    const text = buildPersonReminderText('Tuấn', [
      { debt: base, remaining: 300_000 },
      { debt: { ...base, amount: 200_000 }, remaining: 200_000 },
      { debt: { ...base, kind: 'item', title: 'Sách' }, remaining: 0 },
      { debt: { ...base, direction: 'borrow' }, remaining: 999 }, // I owe this — ignored
    ])
    expect(text).toMatch(/500\.000đ \+ Sách/)
  })
})

describe('getSettledDate', () => {
  it('uses the Vietnam day, not the UTC one', () => {
    // 06:30 on 2 Dec in Vietnam
    expect(getSettledDate({ ...base, settledAt: '2026-12-01T23:30:00.000Z' })).toBe('2026-12-02')
  })
})

describe('buildLendHistory', () => {
  const pay = (amount: number, date: string): DebtPayment => ({ debtId: 1, amount, date, createdAt: '' })
  const rec = (debt: Partial<Debt>, payments: DebtPayment[] = [], remaining = 0) => ({
    debt: { ...base, ...debt },
    payments,
    remaining,
  })

  it('is empty without lending, and ignores what I borrowed', () => {
    const empty = { borrowers: [], totalLent: 0, peak: null, largest: null }
    expect(buildLendHistory([])).toEqual(empty)
    expect(buildLendHistory([rec({ direction: 'borrow' })])).toEqual(empty)
  })

  it('totals per person across repaid and open debts, biggest first', () => {
    const h = buildLendHistory([
      rec({ personName: 'Lan', amount: 700_000 }, [], 700_000),
      rec({ personName: 'Tuấn', amount: 500_000, settledAt: '2026-12-05T05:00:00Z' }, [pay(500_000, '2026-12-05')]),
      rec({ personName: 'tuấn ', amount: 300_000, date: '2026-12-10' }, [], 300_000),
      rec({ personName: 'Tuấn', kind: 'item', title: 'Sạc', amount: 900_000 }),
    ])
    expect(h.borrowers.map((b) => b.name)).toEqual(['Tuấn', 'Lan'])
    expect(h.borrowers[0]).toMatchObject({
      totalLent: 800_000,
      remaining: 300_000,
      count: 3,
      itemCount: 1,
      openItemCount: 1,
      lastDate: '2026-12-10',
    })
    expect(h.totalLent).toBe(1_500_000)
    expect(h.largest?.amount).toBe(700_000)
  })

  it('finds the most money out at the same time', () => {
    const h = buildLendHistory([
      rec({ amount: 500_000, date: '2026-12-01' }, [pay(500_000, '2026-12-03')]),
      rec({ amount: 400_000, date: '2026-12-02' }, [], 400_000),
      rec({ amount: 300_000, date: '2026-12-04' }, [], 300_000),
    ])
    expect(h.peak).toEqual({ amount: 900_000, date: '2026-12-02' })
  })

  it('counts money lent and repaid on the same day, and caps overpayment', () => {
    const h = buildLendHistory([
      rec({ amount: 100_000, date: '2026-12-01' }, [pay(250_000, '2026-12-01')]),
      rec({ amount: 200_000, date: '2026-12-02' }, [], 200_000),
    ])
    expect(h.peak).toEqual({ amount: 200_000, date: '2026-12-02' })
  })
})
