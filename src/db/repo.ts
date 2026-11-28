import type { Category, CategoryBudget, Goal, GoalMove, Kurus, MetaEntry, PaymentMethod, Transaction, TxType } from '@/types'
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
  return db.transaction('rw', db.categories, db.transactions, db.budgets, async () => {
    await db.budgets.delete(id)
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

/* ---------- Kategori limitleri ---------- */

/** amount null/0 → limit kaldırılır */
export async function setCategoryBudget(categoryId: string, amount: Kurus | null) {
  if (!amount) return db.budgets.delete(categoryId)
  if (!Number.isInteger(amount) || amount < 0 || amount > MAX_AMOUNT) throw new ValidationError('Limit geçersiz.')
  await db.budgets.put({ categoryId, amount })
}

/** Toplam bütçe + kategori limitlerini tek seferde yazar (önerilen plan). Mevcut limitlerin yerine geçer. */
export async function applyBudgetPlan(total: Kurus | null, limits: CategoryBudget[]) {
  await db.transaction('rw', db.budgets, db.meta, async () => {
    await db.budgets.clear()
    await db.budgets.bulkPut(limits.filter((l) => l.amount > 0))
    await db.meta.put({ key: 'monthlyBudget', value: total })
  })
}

/* ---------- Birikim hedefleri ---------- */

export interface GoalInput {
  name: string
  icon: string
  color: string
  target: Kurus
  targetDate?: string
}

function validateGoal(g: GoalInput): GoalInput {
  const name = g.name.trim().slice(0, 40)
  if (!name) throw new ValidationError('Hedefe bir ad ver.')
  if (!Number.isInteger(g.target) || g.target <= 0 || g.target > MAX_AMOUNT) throw new ValidationError('Hedef tutarı gir.')
  if (g.targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(g.targetDate)) throw new ValidationError('Tarih geçersiz.')
  return { ...g, name, targetDate: g.targetDate || undefined }
}

export async function addGoal(input: GoalInput): Promise<Goal> {
  const g = validateGoal(input)
  const order = ((await db.goals.orderBy('order').last())?.order ?? -1) + 1
  const goal: Goal = { id: newId(), ...g, order, createdAt: Date.now() }
  await db.goals.add(goal)
  return goal
}

export async function updateGoal(id: string, input: GoalInput) {
  await db.goals.update(id, { ...validateGoal(input), targetDate: input.targetDate || undefined })
}

/** Hedefi hareketleriyle birlikte siler; geri almak için silinenleri döndürür. */
export async function deleteGoal(id: string): Promise<{ goal: Goal; moves: GoalMove[] } | null> {
  return db.transaction('rw', db.goals, db.goalMoves, async () => {
    const goal = await db.goals.get(id)
    if (!goal) return null
    const moves = await db.goalMoves.where('goalId').equals(id).toArray()
    await db.goalMoves.bulkDelete(moves.map((m) => m.id))
    await db.goals.delete(id)
    return { goal, moves }
  })
}

export async function restoreGoal(data: { goal: Goal; moves: GoalMove[] }) {
  await db.transaction('rw', db.goals, db.goalMoves, async () => {
    await db.goals.put(data.goal)
    await db.goalMoves.bulkPut(data.moves)
  })
}

export async function goalBalance(goalId: string): Promise<Kurus> {
  const moves = await db.goalMoves.where('goalId').equals(goalId).toArray()
  return moves.reduce((s, m) => s + m.amount, 0)
}

/** amount > 0: ekle, < 0: çek. Hedefteki tutardan fazlası çekilemez. */
export async function addGoalMove(goalId: string, amount: Kurus, date: string, note?: string): Promise<GoalMove> {
  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > MAX_AMOUNT) throw new ValidationError('Tutar gir.')
  return db.transaction('rw', db.goals, db.goalMoves, async () => {
    if (!(await db.goals.get(goalId))) throw new ValidationError('Hedef bulunamadı.')
    if (amount < 0 && (await goalBalance(goalId)) + amount < 0) throw new ValidationError('Hedefteki tutardan fazlasını çekemezsin.')
    const move: GoalMove = { id: newId(), goalId, amount, date, note: note?.trim() || undefined, createdAt: Date.now() }
    await db.goalMoves.add(move)
    return move
  })
}

export async function deleteGoalMove(id: string): Promise<GoalMove | undefined> {
  return db.transaction('rw', db.goalMoves, async () => {
    const m = await db.goalMoves.get(id)
    if (m) await db.goalMoves.delete(id)
    return m
  })
}

export async function restoreGoalMove(m: GoalMove) {
  await db.goalMoves.put(m)
}

/* ---------- Tüm verileri silme ---------- */

const ALL_TABLES = () => [db.transactions, db.categories, db.meta, db.budgets, db.goals, db.goalMoves]

export async function wipeAllData() {
  await db.transaction('rw', ALL_TABLES(), async () => {
    for (const t of ALL_TABLES()) await t.clear()
    await db.categories.bulkAdd(DEFAULT_CATEGORIES)
  })
}

/* ---------- Yedekten geri yükleme ---------- */

export interface FullData {
  transactions: Transaction[]
  categories: Category[]
  meta: MetaEntry[]
  budgets: CategoryBudget[]
  goals: Goal[]
  goalMoves: GoalMove[]
}

/**
 * Tüm verileri tek bir veritabanı işleminde değiştirir: herhangi bir adım başarısız olursa
 * hiçbir şey değişmez (eski veriler aynen kalır).
 */
export async function replaceAllData(data: FullData): Promise<void> {
  await db.transaction('rw', ALL_TABLES(), async () => {
    const lastBackup = await db.meta.get('lastBackupAt')
    for (const t of ALL_TABLES()) await t.clear()
    await db.categories.bulkAdd(data.categories)
    await db.transactions.bulkAdd(data.transactions)
    await db.meta.bulkPut(data.meta.filter((m) => m.key !== 'lastBackupAt'))
    await db.budgets.bulkAdd(data.budgets)
    await db.goals.bulkAdd(data.goals)
    await db.goalMoves.bulkAdd(data.goalMoves)
    if (lastBackup) await db.meta.put(lastBackup)
  })
}
