import Dexie, { type EntityTable } from 'dexie'
import type { Category, CategoryBudget, Goal, GoalMove, MetaEntry, Transaction } from '@/types'
import { DEFAULT_CATEGORIES } from './seed'

/**
 * Tüm veriler cihazdaki IndexedDB'de tutulur. Ağ isteği yoktur.
 * Şema değişikliklerinde yeni bir `version(n)` eklenir; eski sürümler silinmez.
 *  - v2: budgets (kategori limitleri), goals, goalMoves (birikim hedefleri)
 *  - sonraki: recurring (tekrarlayan işlemler)
 */
export class FinanceDB extends Dexie {
  transactions!: EntityTable<Transaction, 'id'>
  categories!: EntityTable<Category, 'id'>
  meta!: EntityTable<MetaEntry, 'key'>
  budgets!: EntityTable<CategoryBudget, 'categoryId'>
  goals!: EntityTable<Goal, 'id'>
  goalMoves!: EntityTable<GoalMove, 'id'>

  constructor(name = 'personal-finance') {
    super(name)
    this.version(1).stores({
      transactions: 'id, date, type, categoryId, createdAt, recurringId',
      categories: 'id, kind, order, archived',
      meta: 'key',
    })
    // v2: yalnızca yeni tablolar eklenir, mevcut veriler olduğu gibi kalır
    this.version(2).stores({
      budgets: 'categoryId',
      goals: 'id, order',
      goalMoves: 'id, goalId, date',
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
