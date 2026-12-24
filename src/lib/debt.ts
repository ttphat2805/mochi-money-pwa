import type { Debt, DebtDirection, DebtPayment } from '@/types'
import { CATEGORY_COLORS } from '@/types'
import { formatDateToString, formatVND, getTodayString } from '@/lib/utils'

/* ───────────────────────────────────────────
   Pure helpers for the debt book (Sổ nợ).
   No DB access here — keeps the rules testable and in one place.
   ─────────────────────────────────────────── */

/** Semantic colors — independent of the user's accent color on purpose. */
export const DEBT_COLORS: Record<DebtDirection, string> = {
  lend: 'var(--color-lend)', // money coming back to me
  borrow: 'var(--color-borrow)', // money I have to pay back
}

export const DEBT_LABELS: Record<DebtDirection, { short: string; long: string; verb: string }> = {
  lend: { short: 'Cho mượn', long: 'Người ta nợ mình', verb: 'nợ mình' },
  borrow: { short: 'Đi mượn', long: 'Mình nợ người ta', verb: 'mình nợ' },
}

/** Days before the due date at which a debt counts as "due soon". */
export const DUE_SOON_DAYS = 3

/**
 * Grouping key for a person: "  Tuấn " and "tuấn" are the same person.
 * NFC keeps precomposed and decomposed Vietnamese diacritics equal.
 */
export function normalizePersonName(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi')
}

/** Display form of a typed name: trimmed, single spaces. */
export function cleanPersonName(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ')
}

/** Stable avatar color per person. */
export function getPersonColor(name: string): string {
  const key = normalizePersonName(name)
  let hash = 0
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0
  return CATEGORY_COLORS[Math.abs(hash) % CATEGORY_COLORS.length]
}

/** First letter of the last word — Vietnamese names are called by the given name. */
export function getPersonInitial(name: string): string {
  const words = cleanPersonName(name).split(' ')
  const last = words[words.length - 1] ?? ''
  return (last[0] ?? '?').toLocaleUpperCase('vi')
}

/** Whole days from `from` to `to` (both 'YYYY-MM-DD'); negative if `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000)
}

/** 'YYYY-MM-DD' + n days. */
export function addDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return dt.toISOString().slice(0, 10)
}

/** 'YYYY-MM-DD' → 'd/M' (or 'd/M/yy' when not the current year). */
export function formatDebtDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const thisYear = Number(getTodayString().slice(0, 4))
  return y === thisYear ? `${d}/${m}` : `${d}/${m}/${String(y).slice(2)}`
}

/** Local (VN) day a debt was settled. settledAt is UTC, so slicing it is a day off before 7am. */
export function getSettledDate(debt: Debt): string {
  return debt.settledAt ? formatDateToString(new Date(debt.settledAt)) : debt.date
}

export function sumPayments(payments: DebtPayment[]): number {
  return payments.reduce((s, p) => s + p.amount, 0)
}

/** Amount still outstanding; never negative. Items with no value → 0. */
export function getRemaining(debt: Debt, paid: number): number {
  if (debt.settledAt) return 0
  return Math.max(0, debt.amount - paid)
}

export type DueState =
  | { kind: 'none' }
  | { kind: 'overdue'; days: number }
  | { kind: 'today' }
  | { kind: 'soon'; days: number }
  | { kind: 'later'; days: number }

export function getDueState(debt: Debt, today = getTodayString()): DueState {
  if (!debt.dueDate || debt.settledAt) return { kind: 'none' }
  const days = daysBetween(today, debt.dueDate)
  if (days < 0) return { kind: 'overdue', days: -days }
  if (days === 0) return { kind: 'today' }
  if (days <= DUE_SOON_DAYS) return { kind: 'soon', days }
  return { kind: 'later', days }
}

/** Short human label for a due state, or null when there is nothing to show. */
export function getDueLabel(state: DueState): string | null {
  switch (state.kind) {
    case 'overdue':
      return `Quá hạn ${state.days} ngày`
    case 'today':
      return 'Đến hạn hôm nay'
    case 'soon':
      return `Còn ${state.days} ngày`
    case 'later':
      return `Hạn còn ${state.days} ngày`
    default:
      return null
  }
}

/** Human label for what the debt is about. */
export function getDebtSubject(debt: Debt): string {
  if (debt.kind === 'item') return debt.title || 'Đồ vật'
  return debt.title || (debt.amount > 0 ? `${formatVND(debt.amount)}đ` : 'Tiền')
}

/**
 * Friendly reminder message for the share sheet.
 * Lend → nudge the friend; borrow → a note to self / confirmation to the lender.
 */
export function buildReminderText(debt: Debt, remaining: number): string {
  const when = formatDebtDate(debt.date)
  if (debt.direction === 'lend') {
    if (debt.kind === 'item') {
      return `Ê ${debt.personName} ơi, nhớ trả mình ${debt.title || 'món đồ'} mượn hôm ${when} nha 😄`
    }
    const what = debt.title ? ` (${debt.title})` : ''
    return `Ê ${debt.personName} ơi, nhớ vụ ${formatVND(remaining)}đ${what} mượn hôm ${when} nha 😄`
  }
  if (debt.kind === 'item') {
    return `${debt.personName} ơi, mình vẫn nhớ đang mượn ${debt.title || 'đồ'} của bạn từ ${when} nha, sẽ trả sớm 🙏`
  }
  return `${debt.personName} ơi, mình còn nợ bạn ${formatVND(remaining)}đ từ ${when} nha, sẽ trả sớm 🙏`
}

/* ── Settle rules ───────────────────────────────────────── */

/**
 * settledAt after editing a debt.
 * - money fully covered by payments → settled (keep the original timestamp)
 * - money with payments but now short (amount raised) → reopened
 * - otherwise unchanged (manual settle / items)
 */
export function settledAtAfterEdit(args: {
  kind: Debt['kind']
  amount: number
  paid: number
  currentSettledAt: string | null | undefined
  now: string
}): string | null {
  const { kind, amount, paid, currentSettledAt, now } = args
  if (kind === 'money' && amount > 0 && paid >= amount) return currentSettledAt ?? now
  if (kind === 'money' && paid > 0) return null
  return currentSettledAt ?? null
}

/* ── Mutual offset (bù trừ) ─────────────────────────────── */

export interface OffsetCandidate {
  debtId: number
  remaining: number
  /** 'YYYY-MM-DD' — oldest is cleared first */
  date: string
}

export interface OffsetPlan {
  amount: number
  payments: { debtId: number; amount: number }[]
}

/**
 * When I owe someone and they owe me, cancel out min(both) money.
 * Each side is cleared oldest-first, so the newest debts are what remains.
 */
export function planOffset(lend: OffsetCandidate[], borrow: OffsetCandidate[]): OffsetPlan {
  const sum = (xs: OffsetCandidate[]) => xs.reduce((s, x) => s + Math.max(0, x.remaining), 0)
  const amount = Math.min(sum(lend), sum(borrow))
  if (amount <= 0) return { amount: 0, payments: [] }

  const allocate = (xs: OffsetCandidate[]) => {
    let left = amount
    const out: { debtId: number; amount: number }[] = []
    for (const x of [...xs].sort((a, b) => a.date.localeCompare(b.date) || a.debtId - b.debtId)) {
      if (left <= 0) break
      const take = Math.min(left, Math.max(0, x.remaining))
      if (take > 0) {
        out.push({ debtId: x.debtId, amount: take })
        left -= take
      }
    }
    return out
  }

  return { amount, payments: [...allocate(lend), ...allocate(borrow)] }
}

/* ── Person-level reminder ──────────────────────────────── */

/** One message covering everything a person owes me (money + items). */
export function buildPersonReminderText(
  name: string,
  open: { debt: Debt; remaining: number }[],
): string {
  const lend = open.filter((o) => o.debt.direction === 'lend')
  if (lend.length === 1) return buildReminderText(lend[0].debt, lend[0].remaining)
  const money = lend.filter((o) => o.debt.kind === 'money').reduce((s, o) => s + o.remaining, 0)
  const items = lend.filter((o) => o.debt.kind === 'item').map((o) => o.debt.title || 'đồ')
  const parts = [money > 0 && `${formatVND(money)}đ`, items.length > 0 && items.join(', ')].filter(Boolean)
  return `Ê ${name} ơi, tổng kết sổ nợ nè: ${parts.join(' + ')} nha 😄`
}

/* ── Lending history ────────────────────────────────────── */

export interface LendRecord {
  debt: Debt
  payments: DebtPayment[]
  remaining: number
}

export interface BorrowerStats {
  key: string
  name: string
  /** All money ever lent to this person, repaid or not */
  totalLent: number
  /** Money still outstanding */
  remaining: number
  /** Times they borrowed (money + items) */
  count: number
  itemCount: number
  openItemCount: number
  /** Most recent borrow, 'YYYY-MM-DD' */
  lastDate: string
}

export interface LendHistory {
  /** Everyone who ever borrowed, biggest total first */
  borrowers: BorrowerStats[]
  totalLent: number
  /** Most money that was out at the same time, and the first day it happened */
  peak: { amount: number; date: string } | null
  largest: Debt | null
}

/** Who has borrowed from me, how much, and the most I ever had lent out. */
export function buildLendHistory(records: LendRecord[]): LendHistory {
  const people = new Map<string, BorrowerStats>()
  // Per day: money going out and coming back
  const flow = new Map<string, { out: number; back: number }>()
  const addFlow = (date: string, side: 'out' | 'back', amount: number) => {
    const day = flow.get(date) ?? { out: 0, back: 0 }
    day[side] += amount
    flow.set(date, day)
  }
  let totalLent = 0
  let largest: Debt | null = null

  for (const { debt, payments, remaining } of records) {
    if (debt.direction !== 'lend') continue
    const key = normalizePersonName(debt.personName)
    let person = people.get(key)
    if (!person) {
      person = {
        key,
        name: debt.personName,
        totalLent: 0,
        remaining: 0,
        count: 0,
        itemCount: 0,
        openItemCount: 0,
        lastDate: debt.date,
      }
      people.set(key, person)
    }
    person.count++
    if (debt.date > person.lastDate) person.lastDate = debt.date

    if (debt.kind === 'item') {
      person.itemCount++
      if (!debt.settledAt) person.openItemCount++
      continue
    }
    person.totalLent += debt.amount
    person.remaining += remaining
    totalLent += debt.amount
    if (!largest || debt.amount > largest.amount) largest = debt

    addFlow(debt.date, 'out', debt.amount)
    // Never let one debt pay back more than it lent, or before it was lent
    let left = debt.amount
    for (const p of [...payments].sort((a, b) => a.date.localeCompare(b.date))) {
      const amount = Math.min(left, p.amount)
      addFlow(p.date < debt.date ? debt.date : p.date, 'back', amount)
      left -= amount
    }
    if (debt.settledAt && left > 0) addFlow(getSettledDate(debt), 'back', left)
  }

  let current = 0
  let peak: LendHistory['peak'] = null
  for (const [date, { out, back }] of [...flow].sort(([a], [b]) => a.localeCompare(b))) {
    current += out // before same-day repayments: that money was out that day
    if (current > (peak?.amount ?? 0)) peak = { amount: current, date }
    current -= back
  }

  return {
    borrowers: [...people.values()].sort(
      (a, b) => b.totalLent - a.totalLent || b.itemCount - a.itemCount || a.name.localeCompare(b.name, 'vi'),
    ),
    totalLent,
    peak,
    largest,
  }
}
