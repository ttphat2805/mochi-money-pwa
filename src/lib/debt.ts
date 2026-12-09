import type { Debt, DebtDirection, DebtPayment } from '@/types'
import { CATEGORY_COLORS } from '@/types'
import { formatVND, getTodayString } from '@/lib/utils'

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

/* ── Search ─────────────────────────────────────────────── */

/** Lowercase + strip Vietnamese diacritics so "tuan" finds "Tuấn". */
export function foldVietnamese(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

export function debtMatchesQuery(debt: Debt, query: string): boolean {
  const q = foldVietnamese(query)
  if (!q) return true
  return [debt.personName, debt.title ?? '', debt.note ?? ''].some((f) => foldVietnamese(f).includes(q))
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
