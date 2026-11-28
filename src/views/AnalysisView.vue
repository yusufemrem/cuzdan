<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { TrendingUp, TrendingDown, ChartPie } from 'lucide-vue-next'
import MonthSwitcher from '@/components/MonthSwitcher.vue'
import CategoryBadge from '@/components/CategoryBadge.vue'
import ProgressBar from '@/components/ProgressBar.vue'
import EmptyState from '@/components/EmptyState.vue'
import { useFinance } from '@/stores/finance'
import { formatMoney } from '@/lib/money'
import { categoryTotals, inMonth, percentChange } from '@/lib/stats'
import { formatMonth, shiftMonth } from '@/lib/date'

/**
 * MVP analiz ekranı: yalnızca gerçek kayıtlardan hesaplanan sade göstergeler.
 * Aşama 2'de Chart.js grafikleri bu ekranın üstüne eklenecek.
 */
const fin = useFinance()
const { summary, prevSummary, topExpenseCategories, month, sorted } = storeToRefs(fin)

const prevMonth = computed(() => shiftMonth(month.value, -1))
const expenseChange = computed(() => percentChange(summary.value.expense, prevSummary.value.expense))
const savingsRate = computed(() => (summary.value.income > 0 ? summary.value.net / summary.value.income : null))

const prevTotals = computed(() => new Map(categoryTotals(inMonth(sorted.value, prevMonth.value)).map((t) => [t.categoryId, t.total])))

const rows = computed(() =>
  topExpenseCategories.value.map((t) => {
    const c = fin.categoryOf(t.categoryId)
    return { ...t, name: c?.name ?? '—', icon: c?.icon ?? 'more', color: c?.color ?? '#9aa4b2', change: percentChange(t.total, prevTotals.value.get(t.categoryId) ?? 0) }
  }),
)
const maxFlow = computed(() => Math.max(summary.value.income, summary.value.expense, 1))
const pct = (r: number) => `%${Math.round(Math.abs(r) * 100)}`
</script>

<template>
  <div class="pb-nav pt-safe px-4">
    <header class="flex h-12 items-center justify-between">
      <h1 class="text-[22px] font-extrabold">Analiz</h1>
      <MonthSwitcher />
    </header>

    <!-- Gelir / gider akışı -->
    <section class="card mt-2 p-4">
      <h2 class="eyebrow">Gelir ve gider</h2>
      <div class="mt-3 space-y-3">
        <div>
          <div class="mb-1.5 flex justify-between text-[14px] font-semibold"><span>Gelir</span><span class="num text-income">{{ formatMoney(summary.income) }}</span></div>
          <ProgressBar :value="summary.income / maxFlow" color="var(--income)" :height="10" />
        </div>
        <div>
          <div class="mb-1.5 flex justify-between text-[14px] font-semibold"><span>Gider</span><span class="num text-expense">{{ formatMoney(summary.expense) }}</span></div>
          <ProgressBar :value="summary.expense / maxFlow" color="var(--expense)" :height="10" />
        </div>
      </div>
    </section>

    <div class="mt-3 grid grid-cols-2 gap-3">
      <div class="card p-4">
        <div class="eyebrow">Geçen aya göre gider</div>
        <div v-if="expenseChange !== null" class="mt-1.5 flex items-center gap-1.5 text-[20px] font-extrabold" :class="expenseChange > 0 ? 'text-expense' : 'text-income'">
          <TrendingUp v-if="expenseChange > 0" :size="20" /><TrendingDown v-else :size="20" />
          <span class="num">{{ pct(expenseChange) }}</span>
        </div>
        <div v-else class="mt-1.5 text-[20px] font-extrabold text-ink-3">—</div>
        <div class="mt-0.5 text-[12px] text-ink-3">{{ formatMonth(prevMonth, false) }}: {{ formatMoney(prevSummary.expense) }}</div>
      </div>
      <div class="card p-4">
        <div class="eyebrow">Birikim oranı</div>
        <div class="num mt-1.5 text-[20px] font-extrabold" :class="savingsRate !== null && savingsRate < 0 ? 'text-expense' : ''">
          {{ savingsRate === null ? '—' : (savingsRate < 0 ? '−' : '') + pct(savingsRate) }}
        </div>
        <div class="mt-0.5 text-[12px] text-ink-3">{{ savingsRate === null ? 'Bu ay gelir yok' : 'Gelirin kalan kısmı' }}</div>
      </div>
      <div class="card col-span-2 flex items-center justify-between p-4">
        <div>
          <div class="eyebrow">Günlük ortalama harcama</div>
          <div class="num mt-1 text-[20px] font-extrabold">{{ formatMoney(summary.dailyAverage) }}</div>
        </div>
        <div class="text-right text-[12px] text-ink-3">
          {{ summary.daysCounted }} gün<br />Geçen ay {{ formatMoney(prevSummary.dailyAverage) }}
        </div>
      </div>
    </div>

    <!-- Kategori dağılımı -->
    <section class="card mt-3 p-4">
      <h2 class="eyebrow">Kategori dağılımı</h2>
      <template v-if="rows.length">
        <div class="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-surface-2">
          <div v-for="r in rows" :key="r.categoryId" :style="{ width: r.share * 100 + '%', background: r.color }" class="h-full first:rounded-l-full last:rounded-r-full" :title="r.name" />
        </div>
        <div class="mt-4 space-y-3.5">
          <div v-for="r in rows" :key="r.categoryId" class="flex items-center gap-3">
            <CategoryBadge :icon="r.icon" :color="r.color" size="sm" />
            <div class="min-w-0 flex-1">
              <div class="truncate text-[14px] font-semibold">{{ r.name }}</div>
              <div class="text-[12px] text-ink-3">
                {{ r.count }} işlem · {{ pct(r.share) }}
                <template v-if="fin.budgetOf(r.categoryId)">
                  · <span :class="r.total > fin.budgetOf(r.categoryId)! ? 'font-bold text-expense' : ''">limitin {{ pct(r.total / fin.budgetOf(r.categoryId)!) }}</span>
                </template>
                <template v-if="r.change !== null">
                  · <span :class="r.change > 0 ? 'text-expense' : 'text-income'">{{ r.change > 0 ? '↑' : '↓' }}{{ pct(r.change) }}</span>
                </template>
              </div>
            </div>
            <div class="num text-[14px] font-bold">{{ formatMoney(r.total) }}</div>
          </div>
        </div>
      </template>
      <EmptyState v-else title="Bu ay harcama yok" text="Harcama ekledikçe paranın nereye gittiği burada görünecek.">
        <template #icon><ChartPie :size="24" /></template>
      </EmptyState>
    </section>
  </div>
</template>
