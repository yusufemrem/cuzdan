import type { Category, CategoryBudget, CategoryTotal, Goal, GoalMove, Kurus, MonthSummary, Transaction } from '@/types'
import { elapsedDaysInMonth, monthKeyOf, parseISODate, toISODate, type MonthKey, todayISO } from './date'

/** Saf fonksiyonlar: UI'dan bağımsız, test edilebilir iş mantığı. */

export function inMonth(txs: Transaction[], month: MonthKey): Transaction[] {
  return txs.filter((t) => monthKeyOf(t.date) === month)
}

export function sumBy(txs: Transaction[], type: Transaction['type']): Kurus {
  let s = 0
  for (const t of txs) if (t.type === type) s += t.amount
  return s
}

export function summarizeMonth(
  all: Transaction[],
  month: MonthKey,
  monthlyBudget: Kurus | null,
  today = todayISO(),
): MonthSummary {
  const txs = inMonth(all, month)
  const income = sumBy(txs, 'income')
  const expense = sumBy(txs, 'expense')
  const days = elapsedDaysInMonth(month, today)
  return {
    income,
    expense,
    net: income - expense,
    budgetLeft: monthlyBudget ? monthlyBudget - expense : null,
    budgetUsedRatio: monthlyBudget ? expense / monthlyBudget : null,
    dailyAverage: days > 0 ? Math.round(expense / days) : 0,
    daysCounted: days,
  }
}

/** Tüm zamanlar gelir − gider (Aşama 3'te birikim hedefleriyle zenginleşecek). */
export function allTimeNet(all: Transaction[]): Kurus {
  return sumBy(all, 'income') - sumBy(all, 'expense')
}

export function categoryTotals(txs: Transaction[], type: Transaction['type'] = 'expense'): CategoryTotal[] {
  const map = new Map<string, { total: number; count: number }>()
  let grand = 0
  for (const t of txs) {
    if (t.type !== type) continue
    const e = map.get(t.categoryId) ?? { total: 0, count: 0 }
    e.total += t.amount
    e.count++
    map.set(t.categoryId, e)
    grand += t.amount
  }
  return [...map.entries()]
    .map(([categoryId, e]) => ({ categoryId, ...e, share: grand ? e.total / grand : 0 }))
    .sort((a, b) => b.total - a.total)
}

/**
 * Kategorileri kullanım sıklığına göre sıralar: son 60 gündeki kullanım sayısı,
 * eşitlikte kullanıcının belirlediği sıra.
 */
export function rankCategories(
  categories: Category[],
  txs: Transaction[],
  kind: Category['kind'],
  today = todayISO(),
  windowDays = 60,
): Category[] {
  const since = parseISODate(today)
  since.setDate(since.getDate() - windowDays)
  const sinceIso = toISODate(since)
  const counts = new Map<string, number>()
  for (const t of txs) {
    if (t.type !== kind || t.date < sinceIso) continue
    counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1)
  }
  return categories
    .filter((c) => c.kind === kind && !c.archived)
    .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.order - b.order)
}

/** En son eklenen işlemin kategorisi (oluşturulma zamanına göre). */
export function lastUsedCategoryId(txs: Transaction[], kind: Category['kind']): string | null {
  let best: Transaction | null = null
  for (const t of txs) if (t.type === kind && (!best || t.createdAt > best.createdAt)) best = t
  return best?.categoryId ?? null
}

/** Yüzde değişim; önceki 0 ise null (sonsuz/anlamsız değişimi gerçekmiş gibi göstermeyiz). */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null
  return (current - previous) / previous
}

export type BudgetState = 'none' | 'ok' | 'warn' | 'over'

export function budgetState(ratio: number | null): BudgetState {
  if (ratio === null) return 'none'
  if (ratio > 1) return 'over'
  if (ratio >= 0.8) return 'warn'
  return 'ok'
}

/* ---------- Kategori limitleri ---------- */

export interface LimitStatus {
  categoryId: string
  limit: Kurus
  spent: Kurus
  ratio: number
  state: BudgetState
}

/** Limiti olan her kategori için bu ayki durum; en riskliden en aza sıralı. */
export function limitStatuses(monthTxs: Transaction[], budgets: CategoryBudget[]): LimitStatus[] {
  const spent = new Map<string, number>()
  for (const t of monthTxs) if (t.type === 'expense') spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0) + t.amount)
  return budgets
    .filter((b) => b.amount > 0)
    .map((b) => {
      const s = spent.get(b.categoryId) ?? 0
      const ratio = s / b.amount
      return { categoryId: b.categoryId, limit: b.amount, spent: s, ratio, state: budgetState(ratio) }
    })
    .sort((a, b) => b.ratio - a.ratio)
}

/* ---------- Birikim hedefleri ---------- */

export interface GoalProgress {
  saved: Kurus
  remaining: Kurus
  ratio: number
  done: boolean
  /** Hedef tarihe kadar kalan ay (tarih yoksa null; geçmişse 0) */
  monthsLeft: number | null
  /** Tarihe yetişmek için ayda gereken tutar (tarih yoksa ya da tamamlandıysa null) */
  monthlyNeeded: Kurus | null
}

export function monthsBetween(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number)
  const [ty, tm, td] = toIso.split('-').map(Number)
  let m = (ty - fy) * 12 + (tm - fm)
  if (td > fd) m += 1 // kısmi ay da bir ay sayılır
  return Math.max(0, m)
}

export function goalProgress(goal: Goal, moves: GoalMove[], today = todayISO()): GoalProgress {
  let saved = 0
  for (const m of moves) if (m.goalId === goal.id) saved += m.amount
  const remaining = Math.max(0, goal.target - saved)
  const done = remaining === 0
  const monthsLeft = goal.targetDate ? monthsBetween(today, goal.targetDate) : null
  const monthlyNeeded = done || monthsLeft === null ? null : Math.ceil(remaining / Math.max(1, monthsLeft))
  return { saved, remaining, ratio: goal.target ? saved / goal.target : 0, done, monthsLeft, monthlyNeeded }
}

/** Bu ay hedeflere net olarak ne kadar aktarıldı */
export function savedInMonth(moves: GoalMove[], month: MonthKey): Kurus {
  let s = 0
  for (const m of moves) if (monthKeyOf(m.date) === month) s += m.amount
  return s
}
