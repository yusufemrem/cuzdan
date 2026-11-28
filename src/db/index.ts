import Dexie, { type EntityTable } from 'dexie'
import type { Category, MetaEntry, Transaction } from '@/types'
import { DEFAULT_CATEGORIES } from './seed'

/**
 * Tüm veriler cihazdaki IndexedDB'de tutulur. Ağ isteği yoktur.
 * Şema değişikliklerinde yeni bir `version(n)` eklenir; eski sürümler silinmez.
 *  - Aşama 2: budgets (aylık/kategori limitleri)
 *  - Aşama 3: goals, goalMoves, recurring
 */
export class FinanceDB extends Dexie {
  transactions!: EntityTable<Transaction, 'id'>
  categories!: EntityTable<Category, 'id'>
  meta!: EntityTable<MetaEntry, 'key'>

  constructor(name = 'personal-finance') {
    super(name)
    this.version(1).stores({
      transactions: 'id, date, type, categoryId, createdAt, recurringId',
      categories: 'id, kind, order, archived',
      meta: 'key',
    })
    this.on('populate', (tx) => {
      tx.table('categories').bulkAdd(DEFAULT_CATEGORIES)
    })
  }
}

export const db = new FinanceDB()

/** Tarayıcıdan, depolama baskısında verileri silmemesini ister (Android'de PWA kurulunca genelde onaylanır). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
