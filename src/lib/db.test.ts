import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Migration tests: build the database the way an older app version left it,
// then load the current schema (src/lib/db.ts) and check the upgrade path.
// Users' data is on-device only, so a broken upgrade cannot be fixed later.

const DB_NAME = 'ChiTieuDB'

/** The v4 schema exactly as declared in db.ts (last version before the v5 data upgrade). */
const V4_STORES = {
  transactions: '++id, date, categoryId, [date+categoryId], type, deletedAt',
  categories: '++id, sortOrder',
  recurringTemplates: '++id, active',
  fixedExpenses: '++id, payDay, active',
  settings: '++id',
  extraIncomes: '++id, monthKey',
}

/** Load a fresh copy of the current db module (it opens lazily on first query). */
async function loadCurrentDb() {
  vi.resetModules()
  const { db } = await import('@/lib/db')
  return db
}

let opened: Dexie | undefined

beforeEach(async () => {
  await Dexie.delete(DB_NAME)
})

afterEach(() => {
  opened?.close()
  opened = undefined
})

describe('Dexie migrations', () => {
  it('upgrades a v4 database: normalizes legacy categories and keeps all data', async () => {
    const legacy = new Dexie(DB_NAME)
    legacy.version(4).stores(V4_STORES)
    await legacy.table('categories').bulkAdd([
      { name: 'Ăn uống', icon: '🍜', color: '#E8A020', limitPerMonth: 3_000_000, sortOrder: 0 },
      { name: 'Lạ', icon: '🦄', color: '#123456', limitPerMonth: null, sortOrder: 1 },
      { name: 'Mới', icon: 'coffee', color: '#F59E0B', limitPerMonth: null, sortOrder: 2 },
    ])
    await legacy.table('transactions').bulkAdd([
      { amount: 35_000, categoryId: 1, date: '2026-03-01', type: 'manual', createdAt: '2026-03-01T01:00:00Z' },
      {
        amount: 900_000,
        categoryId: 1,
        date: '2026-03-02',
        type: 'manual',
        createdAt: '2026-03-02T01:00:00Z',
        isNote: true,
      },
    ])
    await legacy.table('extraIncomes').add({
      name: 'Thưởng',
      amount: 2_000_000,
      monthKey: '2026-03',
      createdAt: '2026-03-01T00:00:00Z',
    })
    legacy.close()

    const db = await loadCurrentDb()
    opened = db

    const categories = await db.categories.orderBy('sortOrder').toArray()
    expect(categories.map((c) => [c.icon, c.color])).toEqual([
      ['utensils', '#F59E0B'], // emoji → icon name, light-theme color → dark palette
      ['package', '#123456'], // unknown emoji → fallback icon, unknown color untouched
      ['coffee', '#F59E0B'], // already current → unchanged
    ])
    expect(categories[0].limitPerMonth).toBe(3_000_000)

    const txs = await db.transactions.orderBy('date').toArray()
    expect(txs).toHaveLength(2)
    expect(txs[1]).toMatchObject({ amount: 900_000, isNote: true, date: '2026-03-02' })

    // Compound index from v1 still usable after the upgrade
    const march1 = await db.transactions.where('[date+categoryId]').equals(['2026-03-01', 1]).toArray()
    expect(march1).toHaveLength(1)

    expect(await db.extraIncomes.where('monthKey').equals('2026-03').count()).toBe(1)
  })

  it('adds the v6 debt tables with their indexes', async () => {
    const legacy = new Dexie(DB_NAME)
    legacy.version(4).stores(V4_STORES)
    await legacy.open()
    legacy.close()

    const db = await loadCurrentDb()
    opened = db

    const debtId = (await db.debts.add({
      direction: 'lend',
      kind: 'money',
      personName: 'Tuấn',
      amount: 500_000,
      date: '2026-12-01',
      createdAt: '2026-12-01T00:00:00Z',
    })) as number // auto-increment key is always set after add()
    await db.debtPayments.add({ debtId, amount: 200_000, date: '2026-12-05', createdAt: '2026-12-05T00:00:00Z' })

    expect(await db.debts.where('direction').equals('lend').count()).toBe(1)
    expect(await db.debtPayments.where('debtId').equals(debtId).count()).toBe(1)
  })

  it('creates a fresh database at the latest version', async () => {
    const db = await loadCurrentDb()
    opened = db
    await db.open()

    expect(db.verno).toBe(6)
    expect(db.tables.map((t) => t.name).sort()).toEqual([
      'categories',
      'debtPayments',
      'debts',
      'extraIncomes',
      'fixedExpenses',
      'recurringTemplates',
      'settings',
      'transactions',
    ])
  })
})
