import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { db } from '@/db'
import { useLive } from '@/composables/useLive'
import { currentMonthKey, shiftMonth, type MonthKey } from '@/lib/date'
import { allTimeNet, categoryTotals, goalProgress, inMonth, lastUsedCategoryId, limitStatuses, rankCategories, savedInMonth, summarizeMonth } from '@/lib/stats'
import type { Category, CategoryBudget, Goal, GoalMove, Kurus, MetaEntry, Transaction, TxType } from '@/types'

/**
 * Uygulama durumu. Kişisel kullanımda işlem sayısı on binler mertebesinde kalacağından
 * tüm işlemler bellekte tutulur; hesaplamalar anında yapılır.
 */
export const useFinance = defineStore('finance', () => {
  const tx = useLive(() => db.transactions.orderBy('date').reverse().toArray(), [] as Transaction[])
  const cats = useLive(() => db.categories.orderBy('order').toArray(), [] as Category[])
  const metaLive = useLive(() => db.meta.toArray(), [] as MetaEntry[])
  const budgetsLive = useLive(() => db.budgets.toArray(), [] as CategoryBudget[])
  const goalsLive = useLive(() => db.goals.orderBy('order').toArray(), [] as Goal[])
  const movesLive = useLive(() => db.goalMoves.orderBy('date').reverse().toArray(), [] as GoalMove[])

  const ready = computed(() => tx.ready.value && cats.ready.value && metaLive.ready.value && budgetsLive.ready.value && goalsLive.ready.value && movesLive.ready.value)
  const loadError = computed(() => tx.error.value || cats.error.value)

  const transactions = tx.data
  const categories = cats.data
  const meta = metaLive.data
  const metaValue = <T>(key: string): T | null => (meta.value.find((m) => m.key === key)?.value as T | undefined) ?? null
  const monthlyBudget = computed(() => metaValue<Kurus>('monthlyBudget'))
  /** Son yedeğin zamanı (ms) */
  const lastBackupAt = computed(() => metaValue<number>('lastBackupAt'))

  /** Tarihe göre (yeni→eski), aynı gün içinde eklenme zamanına göre sıralı */
  const sorted = computed(() =>
    [...transactions.value].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1)),
  )

  const categoryMap = computed(() => new Map(categories.value.map((c) => [c.id, c])))
  const categoryOf = (id: string): Category | undefined => categoryMap.value.get(id)

  const activeCategories = (kind: TxType) => categories.value.filter((c) => c.kind === kind && !c.archived)
  const rankedCategories = (kind: TxType) => rankCategories(categories.value, transactions.value, kind)
  const lastUsed = (kind: TxType) => {
    const id = lastUsedCategoryId(transactions.value, kind)
    return id && categoryOf(id) && !categoryOf(id)!.archived ? id : null
  }

  /* Seçili ay: Ana sayfa, işlemler ve analiz aynı ayı paylaşır */
  const month = ref<MonthKey>(currentMonthKey())
  const isCurrentMonth = computed(() => month.value === currentMonthKey())
  const goMonth = (delta: number) => {
    const next = shiftMonth(month.value, delta)
    if (next <= currentMonthKey()) month.value = next
  }

  const monthTxs = computed(() => inMonth(sorted.value, month.value))
  const summary = computed(() => summarizeMonth(transactions.value, month.value, monthlyBudget.value))
  const prevSummary = computed(() => summarizeMonth(transactions.value, shiftMonth(month.value, -1), monthlyBudget.value))
  const topExpenseCategories = computed(() => categoryTotals(monthTxs.value, 'expense'))
  const totalSavings = computed(() => allTimeNet(transactions.value))

  /* Kategori limitleri */
  const budgets = budgetsLive.data
  const budgetOf = (categoryId: string) => budgets.value.find((b) => b.categoryId === categoryId)?.amount ?? null
  const limits = computed(() =>
    limitStatuses(monthTxs.value, budgets.value.filter((b) => categoryOf(b.categoryId) && !categoryOf(b.categoryId)!.archived)),
  )
  const limitAlerts = computed(() => limits.value.filter((l) => l.state === 'warn' || l.state === 'over'))
  const limitsTotal = computed(() => budgets.value.reduce((s, b) => s + b.amount, 0))

  /* Birikim hedefleri */
  const goals = goalsLive.data
  const goalMoves = movesLive.data
  const goalStats = computed(() => new Map(goals.value.map((g) => [g.id, goalProgress(g, goalMoves.value)])))
  const goalsSaved = computed(() => goalMoves.value.reduce((s, m) => s + m.amount, 0))
  const goalsSavedThisMonth = computed(() => savedInMonth(goalMoves.value, month.value))

  /** Yedek ve "geri al" için tüm verinin düz kopyası (bellekten, anında) */
  const snapshot = () => ({
    transactions: [...transactions.value],
    categories: [...categories.value],
    meta: [...meta.value],
    budgets: [...budgets.value],
    goals: [...goals.value],
    goalMoves: [...goalMoves.value],
  })

  return {
    snapshot,
    ready, loadError, transactions, sorted, categories, meta, monthlyBudget, lastBackupAt,
    categoryOf, activeCategories, rankedCategories, lastUsed,
    month, isCurrentMonth, goMonth,
    monthTxs, summary, prevSummary, topExpenseCategories, totalSavings,
    budgets, budgetOf, limits, limitAlerts, limitsTotal,
    goals, goalMoves, goalStats, goalsSaved, goalsSavedThisMonth,
  }
})
