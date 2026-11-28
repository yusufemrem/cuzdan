import type { Category, Kurus, MetaEntry, PaymentMethod, Transaction, TxType } from '@/types'
import { newId } from '@/lib/id'
import { MAX_AMOUNT } from '@/lib/money'
import { db, requestPersistence } from './index'
import { DEFAULT_CATEGORIES } from './seed'

/** Veri erişim katmanı. UI doğrudan Dexie'ye dokunmaz. */

export interface TxInput {
  type: TxType
  amount: Kurus
  categoryId: string
  date: string
  note?: string
  paymentMethod?: PaymentMethod
}

export class ValidationError extends Error {}

function validate(input: TxInput) {
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new ValidationError('Tutar sıfırdan büyük olmalı.')
  if (input.amount > MAX_AMOUNT) throw new ValidationError('Tutar çok büyük.')
  if (!input.categoryId) throw new ValidationError('Bir kategori seç.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new ValidationError('Tarih geçersiz.')
}

function clean(input: TxInput) {
  const note = input.note?.trim()
  return {
    type: input.type,
    amount: input.amount,
    categoryId: input.categoryId,
    date: input.date,
    note: note ? note.slice(0, 200) : undefined,
    paymentMethod: input.paymentMethod,
  }
}

let persistAsked = false

export async function addTransaction(input: TxInput): Promise<Transaction> {
  validate(input)
  const now = Date.now()
  const tx: Transaction = { id: newId(), ...clean(input), createdAt: now, updatedAt: now }
  await db.transactions.add(tx)
  if (!persistAsked) {
    persistAsked = true
    void requestPersistence()
  }
  return tx
}

export async function updateTransaction(id: string, input: TxInput): Promise<void> {
  validate(input)
  const existing = await db.transactions.get(id)
  if (!existing) throw new ValidationError('İşlem bulunamadı.')
  await db.transactions.put({ ...existing, ...clean(input), updatedAt: Date.now() })
}

/** Silinen kaydı döndürür; "Geri al" için restoreTransaction ile geri konur. */
export async function deleteTransaction(id: string): Promise<Transaction | undefined> {
  return db.transaction('rw', db.transactions, async () => {
    const t = await db.transactions.get(id)
    if (t) await db.transactions.delete(id)
    return t
  })
}

export async function restoreTransaction(t: Transaction): Promise<void> {
  await db.transactions.put(t)
}

/* ---------- Kategoriler ---------- */

export async function addCategory(c: Pick<Category, 'kind' | 'name' | 'icon' | 'color'>): Promise<Category> {
  const name = c.name.trim()
  if (!name) throw new ValidationError('Kategori adı boş olamaz.')
  const same = await db.categories.where('kind').equals(c.kind).toArray()
  const order = same.reduce((m, x) => Math.max(m, x.order), -1) + 1
  const cat: Category = { ...c, name: name.slice(0, 32), id: newId(), order, archived: 0, createdAt: Date.now() }
  await db.categories.add(cat)
  return cat
}

export async function updateCategory(id: string, patch: Partial<Pick<Category, 'name' | 'icon' | 'color'>>) {
  if (patch.name !== undefined) {
    patch.name = patch.name.trim().slice(0, 32)
    if (!patch.name) throw new ValidationError('Kategori adı boş olamaz.')
  }
  await db.categories.update(id, patch)
}

/**
 * İşlemi olmayan kategori tamamen silinir; işlemi olan arşivlenir
 * (seçim listelerinden kalkar, geçmiş kayıtlar adını korur).
 */
export async function removeCategory(id: string): Promise<'deleted' | 'archived'> {
  return db.transaction('rw', db.categories, db.transactions, async () => {
    const used = await db.transactions.where('categoryId').equals(id).count()
    if (used > 0) {
      await db.categories.update(id, { archived: 1 })
      return 'archived'
    }
    await db.categories.delete(id)
    return 'deleted'
  })
}

export async function unarchiveCategory(id: string) {
  await db.categories.update(id, { archived: 0 })
}

/** Verilen sırayla order alanını yeniden yazar. */
export async function reorderCategories(orderedIds: string[]) {
  await db.transaction('rw', db.categories, async () => {
    await Promise.all(orderedIds.map((id, i) => db.categories.update(id, { order: i })))
  })
}

/* ---------- Ayarlar (meta) ---------- */

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined
}

export async function setMeta<T>(key: string, value: T) {
  await db.meta.put({ key, value } as MetaEntry)
}

/* ---------- Tüm verileri silme ---------- */

export async function wipeAllData() {
  await db.transaction('rw', db.transactions, db.categories, db.meta, async () => {
    await db.transactions.clear()
    await db.meta.clear()
    await db.categories.clear()
    await db.categories.bulkAdd(DEFAULT_CATEGORIES)
  })
}

/* ---------- Yedekten geri yükleme ---------- */

/**
 * Tüm verileri tek bir veritabanı işleminde değiştirir: herhangi bir adım başarısız olursa
 * hiçbir şey değişmez (eski veriler aynen kalır).
 */
export async function replaceAllData(data: {
  transactions: Transaction[]
  categories: Category[]
  meta: MetaEntry[]
}): Promise<void> {
  await db.transaction('rw', db.transactions, db.categories, db.meta, async () => {
    const lastBackup = await db.meta.get('lastBackupAt')
    await db.transactions.clear()
    await db.categories.clear()
    await db.meta.clear()
    await db.categories.bulkAdd(data.categories)
    await db.transactions.bulkAdd(data.transactions)
    await db.meta.bulkPut(data.meta.filter((m) => m.key !== 'lastBackupAt'))
    if (lastBackup) await db.meta.put(lastBackup)
  })
}
