import 'fake-indexeddb/auto'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { importBackup, restoreBackup, type BackupData } from '@/lib/backup'
import type { BudgetCategory, Transaction } from '@/types'

// ── Test helpers ────────────────────────────────────────────────

/** Node has File but no FileReader — minimal stand-in for importBackup. */
beforeAll(() => {
  if (typeof globalThis.FileReader !== 'undefined') return
  class TestFileReader {
    onload: ((e: { target: { result: string } }) => void) | null = null
    onerror: (() => void) | null = null
    readAsText(file: Blob) {
      file.text().then(
        (result) => this.onload?.({ target: { result } }),
        () => this.onerror?.(),
      )
    }
  }
  globalThis.FileReader = TestFileReader as unknown as typeof FileReader
})

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

const category = (over: Partial<BudgetCategory> = {}): BudgetCategory => ({
  id: 1,
  name: 'Ăn uống',
  icon: 'utensils',
  color: '#F59E0B',
  limitPerMonth: null,
  sortOrder: 0,
  ...over,
})

const tx = (over: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  amount: 35_000,
  categoryId: 1,
  date: '2026-12-01',
  type: 'manual',
  createdAt: '2026-12-01T01:00:00Z',
  ...over,
})

function makeBackup(data: Partial<BackupData['data']> = {}): BackupData {
  return {
    version: 1,
    exportedAt: '2026-12-09T00:00:00Z',
    appVersion: '1.0.0',
    data: {
      categories: [category()],
      transactions: [tx()],
      recurringTemplates: [],
      fixedExpenses: [],
      settings: [],
      extraIncomes: [],
      debts: [],
      debtPayments: [],
      ...data,
    },
  }
}

const jsonFile = (value: unknown) => new File([JSON.stringify(value)], 'backup.json', { type: 'application/json' })

// ── importBackup (parse + validate, no writes) ──────────────────

describe('importBackup', () => {
  it('parses a valid file and summarizes it, ignoring soft-deleted rows', async () => {
    const backup = makeBackup({
      transactions: [
        tx({ id: 1, date: '2026-10-05' }),
        tx({ id: 2, date: '2026-12-01' }),
        tx({ id: 3, date: '2025-01-01', deletedAt: '2026-12-01T00:00:00Z' }),
      ],
    })
    const result = await importBackup(jsonFile(backup))

    expect(result.success).toBe(true)
    expect(result.summary).toMatchObject({ transactionCount: 2, categoryCount: 1, monthRange: 'T10 → T12' })
    expect(await db.transactions.count()).toBe(0) // parse only
  })

  it('rejects broken JSON, wrong versions and incomplete data', async () => {
    const broken = await importBackup(new File(['{not json'], 'x.json'))
    expect(broken).toEqual({ success: false, error: 'File không hợp lệ hoặc bị hỏng' })

    const wrongVersion = await importBackup(jsonFile({ ...makeBackup(), version: 2 }))
    expect(wrongVersion.error).toBe('Phiên bản backup không tương thích')

    const minimal = await importBackup(jsonFile({ version: 1, data: { categories: [], transactions: [] } }))
    expect(minimal.success).toBe(true)
    expect(minimal.summary?.recurringCount).toBe(0)

    const missing = await importBackup(jsonFile({ version: 1, data: { categories: [] } }))
    expect(missing.error).toBe('Dữ liệu backup không đầy đủ')
  })
})

// ── restoreBackup ───────────────────────────────────────────────

describe('restoreBackup', () => {
  it('replace mode wipes existing data, including the debt book', async () => {
    await db.transactions.add(tx({ id: 99, amount: 1 }))
    await db.debts.add({
      id: 5,
      direction: 'borrow',
      kind: 'money',
      personName: 'Lan',
      amount: 100_000,
      date: '2026-11-01',
      createdAt: '2026-11-01T00:00:00Z',
    })

    await restoreBackup(makeBackup(), 'replace')

    expect((await db.transactions.toArray()).map((t) => t.id)).toEqual([1])
    expect(await db.debts.count()).toBe(0)
  })

  it('merge mode keeps existing rows and overwrites rows with the same id', async () => {
    await db.transactions.bulkAdd([tx({ id: 1, amount: 1 }), tx({ id: 2, amount: 2 })])

    await restoreBackup(makeBackup({ transactions: [tx({ id: 1, amount: 35_000 })] }), 'merge')

    const rows = await db.transactions.orderBy('id').toArray()
    expect(rows.map((t) => [t.id, t.amount])).toEqual([
      [1, 35_000],
      [2, 2],
    ])
  })

  it('round-trips notes, soft-deleted rows and debts unchanged', async () => {
    const backup = makeBackup({
      transactions: [
        tx({ id: 1, isNote: true, amount: 900_000 }),
        tx({ id: 2, deletedAt: '2026-12-02T00:00:00Z' }),
      ],
      debts: [
        {
          id: 1,
          direction: 'lend',
          kind: 'money',
          personName: 'Tuấn',
          amount: 500_000,
          date: '2026-12-01',
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
      debtPayments: [{ id: 1, debtId: 1, amount: 200_000, date: '2026-12-05', createdAt: '2026-12-05T00:00:00Z' }],
    })

    await restoreBackup(backup, 'replace')

    expect(await db.transactions.orderBy('id').toArray()).toEqual(backup.data.transactions)
    expect(await db.debts.toArray()).toEqual(backup.data.debts)
    expect(await db.debtPayments.toArray()).toEqual(backup.data.debtPayments)
  })

  it('normalizes legacy (emoji) categories but leaves current colors alone', async () => {
    await restoreBackup(
      makeBackup({
        categories: [
          category({ id: 1, icon: '🍜', color: '#E8A020' }),
          category({ id: 2, icon: 'coffee', color: '#F59E0B', sortOrder: 1 }),
        ],
      }),
      'replace',
    )

    const cats = await db.categories.orderBy('id').toArray()
    expect(cats.map((c) => [c.icon, c.color])).toEqual([
      ['utensils', '#F59E0B'],
      ['coffee', '#F59E0B'], // was turned into #FBBF24 before the fix
    ])
  })

  it('restores an old backup made before extra incomes and the debt book existed', async () => {
    const old = makeBackup()
    delete (old.data as Partial<BackupData['data']>).extraIncomes
    delete old.data.debts
    delete old.data.debtPayments

    await expect(restoreBackup(old, 'replace')).resolves.toBeUndefined()
    expect(await db.transactions.count()).toBe(1)
    expect(await db.categories.count()).toBe(1)
  })
})
