import { useEffect, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { toast } from 'sonner'
import { db } from '@/lib/db'
import { formatVND, getTodayString } from '@/lib/utils'
import { useToday } from '@/hooks/useToday'
import {
  cleanPersonName,
  getDueState,
  getPersonColor,
  getRemaining,
  normalizePersonName,
  planOffset,
  planPersonPayment,
  settledAtAfterEdit,
  sumPayments,
  type DueState,
} from '@/lib/debt'
import type { Debt, DebtDirection, DebtPayment } from '@/types'

/* ───────────────────────────────────────────
   Debt book data layer. Reads/writes only the `debts` and
   `debtPayments` tables — never touches transactions.
   ─────────────────────────────────────────── */

export interface DebtView {
  debt: Debt
  /** Newest first */
  payments: DebtPayment[]
  paid: number
  remaining: number
  due: DueState
}

export interface PersonGroup {
  key: string
  name: string
  color: string
  views: DebtView[]
  /** Outstanding money across this person's open debts */
  totalRemaining: number
  /** Open item (đồ vật) count */
  itemCount: number
  overdueCount: number
}

export interface DebtTotals {
  lend: number
  borrow: number
  lendItems: number
  borrowItems: number
  overdue: number
  /** Due today or within DUE_SOON_DAYS */
  dueSoon: number
  openCount: number
}

export type DebtInput = Omit<Debt, 'id' | 'createdAt' | 'settledAt' | 'deletedAt'>

const EMPTY_DEBTS: Debt[] = []
const EMPTY_PAYMENTS: DebtPayment[] = []

/** Soft-deleted rows older than this are leftovers from a closed app — purge them. */
const STALE_DELETE_MS = 60_000

async function hardDeleteDebt(id: number): Promise<void> {
  await db.transaction('rw', [db.debts, db.debtPayments], async () => {
    await db.debtPayments.where('debtId').equals(id).delete()
    await db.debts.delete(id)
  })
}

async function purgeStaleDeleted(): Promise<void> {
  const cutoff = new Date(Date.now() - STALE_DELETE_MS).toISOString()
  const stale = await db.debts.filter((d) => !!d.deletedAt && d.deletedAt < cutoff).toArray()
  for (const d of stale) if (d.id != null) await hardDeleteDebt(d.id)
}

function groupByPerson(views: DebtView[]): PersonGroup[] {
  const map = new Map<string, PersonGroup>()
  for (const v of views) {
    const key = normalizePersonName(v.debt.personName)
    let g = map.get(key)
    if (!g) {
      g = {
        key,
        name: v.debt.personName,
        color: getPersonColor(v.debt.personName),
        views: [],
        totalRemaining: 0,
        itemCount: 0,
        overdueCount: 0,
      }
      map.set(key, g)
    }
    g.views.push(v)
    if (v.debt.kind === 'item') g.itemCount++
    else g.totalRemaining += v.remaining
    if (v.due.kind === 'overdue') g.overdueCount++
  }

  const groups = [...map.values()]
  for (const g of groups) {
    // Overdue first, then nearest due date, then newest
    g.views.sort((a, b) => {
      const ad = a.debt.dueDate ?? '9999'
      const bd = b.debt.dueDate ?? '9999'
      if (ad !== bd) return ad < bd ? -1 : 1
      return b.debt.date.localeCompare(a.debt.date)
    })
  }
  // People with overdue debts first, then by amount owed
  return groups.sort(
    (a, b) =>
      b.overdueCount - a.overdueCount ||
      b.totalRemaining - a.totalRemaining ||
      b.itemCount - a.itemCount ||
      a.name.localeCompare(b.name, 'vi'),
  )
}

export function useDebts() {
  useEffect(() => {
    void purgeStaleDeleted()
  }, [])

  const today = useToday()
  const rawDebts = useLiveQuery(() => db.debts.toArray(), [])
  const rawPayments = useLiveQuery(() => db.debtPayments.toArray(), [])
  const isLoading = rawDebts === undefined || rawPayments === undefined
  const debts = rawDebts ?? EMPTY_DEBTS
  const payments = rawPayments ?? EMPTY_PAYMENTS

  const derived = useMemo(() => {
    const byDebt = new Map<number, DebtPayment[]>()
    for (const p of payments) {
      const list = byDebt.get(p.debtId) ?? []
      list.push(p)
      byDebt.set(p.debtId, list)
    }

    const views: DebtView[] = debts
      .filter((d) => !d.deletedAt)
      .map((debt) => {
        const ps = (byDebt.get(debt.id ?? -1) ?? []).sort(
          (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
        )
        const paid = sumPayments(ps)
        return { debt, payments: ps, paid, remaining: getRemaining(debt, paid), due: getDueState(debt, today) }
      })

    const open = views.filter((v) => !v.debt.settledAt)
    const settled = views
      .filter((v) => !!v.debt.settledAt)
      .sort((a, b) => (b.debt.settledAt ?? '').localeCompare(a.debt.settledAt ?? ''))

    const totals: DebtTotals = {
      lend: 0,
      borrow: 0,
      lendItems: 0,
      borrowItems: 0,
      overdue: 0,
      dueSoon: 0,
      openCount: open.length,
    }
    for (const v of open) {
      const isLend = v.debt.direction === 'lend'
      if (v.debt.kind === 'item') {
        if (isLend) totals.lendItems++
        else totals.borrowItems++
      } else if (isLend) totals.lend += v.remaining
      else totals.borrow += v.remaining
      if (v.due.kind === 'overdue') totals.overdue++
      else if (v.due.kind === 'today' || v.due.kind === 'soon') totals.dueSoon++
    }

    // Distinct names, most recently used first — for autocomplete chips
    const seen = new Set<string>()
    const personNames: string[] = []
    for (const d of [...debts].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      if (d.deletedAt) continue
      const key = normalizePersonName(d.personName)
      if (seen.has(key)) continue
      seen.add(key)
      personNames.push(d.personName)
    }

    return {
      views,
      groups: {
        lend: groupByPerson(open.filter((v) => v.debt.direction === 'lend')),
        borrow: groupByPerson(open.filter((v) => v.debt.direction === 'borrow')),
      } satisfies Record<DebtDirection, PersonGroup[]>,
      settled,
      totals,
      personNames,
    }
  }, [debts, payments, today])

  return { isLoading, ...derived }
}

/* ── Mutations — plain async functions, usable without the hook ── */

/** Reuse the existing spelling for a person already in the book ("tuấn" → "Tuấn"). */
async function canonicalName(name: string): Promise<string> {
  const clean = cleanPersonName(name)
  const key = normalizePersonName(clean)
  const existing = await db.debts.filter((d) => !d.deletedAt && normalizePersonName(d.personName) === key).first()
  return existing?.personName ?? clean
}

export async function addDebt(input: DebtInput): Promise<void> {
  try {
    await db.debts.add({
      ...input,
      personName: await canonicalName(input.personName),
      settledAt: null,
      deletedAt: null,
      createdAt: new Date().toISOString(),
    })
    toast.success(input.direction === 'lend' ? 'Đã ghi khoản cho mượn' : 'Đã ghi khoản đi mượn')
  } catch {
    toast.error('Không lưu được, thử lại nhé')
    throw new Error('addDebt failed')
  }
}

export async function updateDebt(id: number, input: DebtInput): Promise<void> {
  try {
    await db.transaction('rw', [db.debts, db.debtPayments], async () => {
      const paid = sumPayments(await db.debtPayments.where('debtId').equals(id).toArray())
      const current = await db.debts.get(id)
      await db.debts.update(id, {
        ...input,
        personName: await canonicalName(input.personName),
        settledAt: settledAtAfterEdit({
          kind: input.kind,
          amount: input.amount,
          paid,
          currentSettledAt: current?.settledAt,
          now: new Date().toISOString(),
        }),
      })
    })
    toast.success('Đã cập nhật')
  } catch {
    toast.error('Không cập nhật được, thử lại nhé')
    throw new Error('updateDebt failed')
  }
}

/**
 * Current state of a debt that is still open, else null. Call inside a
 * transaction: a double tap then sees the first tap's result, not a stale row.
 */
async function getOpenDebt(id: number): Promise<{ debt: Debt; remaining: number } | null> {
  const debt = await db.debts.get(id)
  if (!debt || debt.settledAt || debt.deletedAt) return null
  const paid = sumPayments(await db.debtPayments.where('debtId').equals(id).toArray())
  return { debt, remaining: getRemaining(debt, paid) }
}

/** Record a (partial) repayment. Auto-settles when the debt is fully paid. */
export async function addPayment(debt: Debt, amount: number, date = getTodayString()): Promise<void> {
  if (debt.id == null || amount <= 0) return
  const debtId = debt.id
  try {
    let saved = false
    let settled = false
    await db.transaction('rw', [db.debts, db.debtPayments], async () => {
      const fresh = await getOpenDebt(debtId)
      if (!fresh) return
      const added = Math.min(amount, fresh.remaining)
      if (added > 0) await db.debtPayments.add({ debtId, amount: added, date, createdAt: new Date().toISOString() })
      saved = true
      if (added >= fresh.remaining) {
        await db.debts.update(debtId, { settledAt: new Date().toISOString() })
        settled = true
      }
    })
    if (!saved) return
    toast.success(settled ? 'Xong! Khoản này đã trả hết 🎉' : 'Đã ghi nhận lần trả')
  } catch {
    toast.error('Không lưu được, thử lại nhé')
  }
}

export async function deletePayment(debt: Debt, paymentId: number): Promise<void> {
  if (debt.id == null) return
  const debtId = debt.id
  try {
    await db.transaction('rw', [db.debts, db.debtPayments], async () => {
      await db.debtPayments.delete(paymentId)
      const paid = sumPayments(await db.debtPayments.where('debtId').equals(debtId).toArray())
      if (debt.settledAt && paid < debt.amount) await db.debts.update(debtId, { settledAt: null })
    })
    toast('Đã xoá lần trả')
  } catch {
    toast.error('Không xoá được, thử lại nhé')
  }
}

/**
 * Mark as fully settled. For money, the outstanding part is recorded as a
 * final payment so the history always adds up.
 */
export async function settleDebt(debt: Debt): Promise<void> {
  if (debt.id == null) return
  const debtId = debt.id
  let saved = false
  try {
    await db.transaction('rw', [db.debts, db.debtPayments], async () => {
      const fresh = await getOpenDebt(debtId)
      if (!fresh) return
      if (fresh.debt.kind === 'money' && fresh.remaining > 0) {
        await db.debtPayments.add({
          debtId,
          amount: fresh.remaining,
          date: getTodayString(),
          note: 'Trả hết',
          createdAt: new Date().toISOString(),
        })
      }
      await db.debts.update(debtId, { settledAt: new Date().toISOString() })
      saved = true
    })
    if (!saved) return
    toast.success(debt.kind === 'item' ? 'Đã đánh dấu trả đồ 🎉' : 'Xong! Khoản này đã trả hết 🎉', {
      action: {
        label: 'Hoàn tác',
        onClick: () => {
          void db.debts.get(debtId).then((fresh) => fresh && reopenDebt(fresh, { silent: true }))
        },
      },
    })
  } catch {
    toast.error('Không lưu được, thử lại nhé')
  }
}

/** Reopen a settled debt. Undoes the closing payment if it fully covered the debt. */
export async function reopenDebt(debt: Debt, opts: { silent?: boolean } = {}): Promise<void> {
  if (debt.id == null) return
  const debtId = debt.id
  try {
    await db.transaction('rw', [db.debts, db.debtPayments], async () => {
      if (debt.kind === 'money') {
        const ps = await db.debtPayments.where('debtId').equals(debtId).toArray()
        if (sumPayments(ps) >= debt.amount && ps.length) {
          const last = ps.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
          if (last.id != null) await db.debtPayments.delete(last.id)
        }
      }
      await db.debts.update(debtId, { settledAt: null })
    })
    if (!opts.silent) toast('Đã mở lại khoản này')
  } catch {
    toast.error('Không mở lại được, thử lại nhé')
  }
}

/** Soft delete with a 5s undo; hard delete (with payments) when the toast closes. */
export async function removeDebt(debt: Debt): Promise<void> {
  if (debt.id == null) return
  const id = debt.id
  try {
    await db.debts.update(id, { deletedAt: new Date().toISOString() })
  } catch {
    toast.error('Không xoá được, thử lại nhé')
    return
  }

  let undone = false
  const finalize = () => {
    if (!undone) void hardDeleteDebt(id)
  }
  toast('Đã xoá khoản nợ', {
    duration: 5000,
    action: {
      label: 'Hoàn tác',
      onClick: () => {
        undone = true
        void db.debts.update(id, { deletedAt: null })
      },
    },
    onAutoClose: finalize,
    onDismiss: finalize,
  })
}

/**
 * One repayment for everything open with a person (see planPersonPayment).
 * Pass Infinity to clear the whole balance.
 */
export async function payPerson(open: DebtView[], amount: number, date = getTodayString()): Promise<void> {
  const ids = open.flatMap((v) => (v.debt.kind === 'money' && v.debt.id != null ? [v.debt.id] : []))
  const now = new Date().toISOString()
  const paymentIds: number[] = []
  const settledIds: number[] = []
  let paid = 0
  let cleared = false
  try {
    await db.transaction('rw', [db.debts, db.debtPayments], async () => {
      const fresh = (await Promise.all(ids.map(getOpenDebt))).filter((d) => d !== null)
      const side = (direction: DebtDirection) =>
        fresh
          .filter((d) => d.debt.direction === direction)
          .map((d) => ({ debtId: d.debt.id!, remaining: d.remaining, date: d.debt.date }))
      const plan = planPersonPayment(side('lend'), side('borrow'), amount)
      for (const p of plan.payments) {
        paymentIds.push((await db.debtPayments.add({ debtId: p.debtId, amount: p.amount, date, createdAt: now })) as number)
        const remaining = fresh.find((d) => d.debt.id === p.debtId)?.remaining ?? 0
        if (p.amount >= remaining) {
          await db.debts.update(p.debtId, { settledAt: now })
          settledIds.push(p.debtId)
        }
      }
      paid = plan.amount
      cleared = paid > 0 && settledIds.length === fresh.length
    })
    if (paid <= 0) return
    toast.success(cleared ? 'Xong! Đã trả hết tiền 🎉' : `Đã ghi nhận ${formatVND(paid)}đ`, {
      action: {
        label: 'Hoàn tác',
        onClick: () => {
          void db
            .transaction('rw', [db.debts, db.debtPayments], async () => {
              await db.debtPayments.bulkDelete(paymentIds)
              for (const id of settledIds) await db.debts.update(id, { settledAt: null })
            })
            .catch(() => toast.error('Không hoàn tác được, thử lại nhé'))
        },
      },
    })
  } catch {
    toast.error('Không lưu được, thử lại nhé')
  }
}

/**
 * Bù trừ: when I owe a person and they owe me, cancel out the smaller side.
 * Recorded as payments (note "Bù trừ") so history stays explainable.
 */
export async function offsetPerson(open: DebtView[]): Promise<void> {
  const ids = open.flatMap((v) => (v.debt.kind === 'money' && v.debt.id != null ? [v.debt.id] : []))
  const today = getTodayString()
  const now = new Date().toISOString()
  let saved = false
  try {
    await db.transaction('rw', [db.debts, db.debtPayments], async () => {
      const fresh = (await Promise.all(ids.map(getOpenDebt))).filter((d) => d !== null)
      const side = (direction: DebtDirection) =>
        fresh
          .filter((d) => d.debt.direction === direction)
          .map((d) => ({ debtId: d.debt.id!, remaining: d.remaining, date: d.debt.date }))
      const plan = planOffset(side('lend'), side('borrow'))
      for (const p of plan.payments) {
        await db.debtPayments.add({ debtId: p.debtId, amount: p.amount, date: today, note: 'Bù trừ', createdAt: now })
        const remaining = fresh.find((d) => d.debt.id === p.debtId)?.remaining ?? 0
        if (p.amount >= remaining) await db.debts.update(p.debtId, { settledAt: now })
      }
      saved = plan.amount > 0
    })
    if (!saved) return
    toast.success('Đã bù trừ hai bên')
  } catch {
    toast.error('Không bù trừ được, thử lại nhé')
  }
}

export interface DebtDueSummary {
  overdue: number
  dueToday: number
  /** Up to 3 names, for the notification body */
  names: string[]
}

/** Open debts that need attention today — read straight from the DB (no React). */
export async function getDebtDueSummary(today = getTodayString()): Promise<DebtDueSummary> {
  const open = await db.debts.filter((d) => !d.deletedAt && !d.settledAt && !!d.dueDate).toArray()
  let overdue = 0
  let dueToday = 0
  const names: string[] = []
  for (const d of open) {
    const due = getDueState(d, today)
    if (due.kind !== 'overdue' && due.kind !== 'today') continue
    if (due.kind === 'overdue') overdue++
    else dueToday++
    if (names.length < 3 && !names.includes(d.personName)) names.push(d.personName)
  }
  return { overdue, dueToday, names }
}
