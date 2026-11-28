import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { db } from '@/db'
import { useLive } from '@/composables/useLive'
import { currentMonthKey, shiftMonth, type MonthKey } from '@/lib/date'
import { allTimeNet, categoryTotals, inMonth, lastUsedCategoryId, rankCategories, summarizeMonth } from '@/lib/stats'
import type { Category, Kurus, MetaEntry, Transaction, TxType } from '@/types'

/**
 * Uygulama durumu. Kişisel kullanımda işlem sayısı on binler mertebesinde kalacağından
 * tüm işlemler bellekte tutulur; hesaplamalar anında yapılır.
 */
export const useFinance = defineStore('finance', () => {
  const tx = useLive(() => db.transactions.orderBy('date').reverse().toArray(), [] as Transaction[])
  const cats = useLive(() => db.categories.orderBy('order').toArray(), [] as Category[])
  const metaLive = useLive(() => db.meta.toArray(), [] as MetaEntry[])

  const ready = computed(() => tx.ready.value && cats.ready.value && metaLive.ready.value)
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

  return {
    ready, loadError, transactions, sorted, categories, meta, monthlyBudget, lastBackupAt,
    categoryOf, activeCategories, rankedCategories, lastUsed,
    month, isCurrentMonth, goMonth,
    monthTxs, summary, prevSummary, topExpenseCategories, totalSavings,
  }
})
