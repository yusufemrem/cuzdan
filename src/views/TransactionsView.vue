<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { Search, X, ReceiptText, ChevronDown } from 'lucide-vue-next'
import MonthSwitcher from '@/components/MonthSwitcher.vue'
import TransactionRow from '@/components/TransactionRow.vue'
import EmptyState from '@/components/EmptyState.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useFinance } from '@/stores/finance'
import { formatMoney } from '@/lib/money'
import { monthKeyOf, relativeDayLabel } from '@/lib/date'
import type { Transaction, TxType } from '@/types'

const fin = useFinance()
const { sorted, month, categories } = storeToRefs(fin)

const typeFilter = ref<'all' | TxType>('all')
const categoryFilter = ref<string | null>(null)
const allTime = ref(false)
const query = ref('')
const showCats = ref(false)

const norm = (s: string) => s.toLocaleLowerCase('tr-TR')

const filtered = computed(() => {
  const q = norm(query.value.trim())
  // Arama varken tüm zamanlarda aranır; aranan şey genelde geçmişte kalmıştır
  const wholeRange = allTime.value || !!q
  return sorted.value.filter((t) => {
    if (!wholeRange && monthKeyOf(t.date) !== month.value) return false
    if (typeFilter.value !== 'all' && t.type !== typeFilter.value) return false
    if (categoryFilter.value && t.categoryId !== categoryFilter.value) return false
    if (q) {
      const cat = fin.categoryOf(t.categoryId)?.name ?? ''
      const amount = String(t.amount / 100)
      if (!norm(`${t.note ?? ''} ${cat}`).includes(q) && !amount.startsWith(q.replace(',', '.'))) return false
    }
    return true
  })
})

const groups = computed(() => {
  const out: { date: string; items: Transaction[]; net: number }[] = []
  for (const t of filtered.value) {
    let g = out[out.length - 1]
    if (!g || g.date !== t.date) out.push((g = { date: t.date, items: [], net: 0 }))
    g.items.push(t)
    g.net += t.type === 'income' ? t.amount : -t.amount
  }
  return out
})

// Uzun listelerde ilk boyama hızlı kalsın: kademeli göster
const limit = ref(60)
const visibleGroups = computed(() => {
  let n = 0
  const res: typeof groups.value = []
  for (const g of groups.value) {
    if (n >= limit.value) break
    res.push(g)
    n += g.items.length
  }
  return res
})

const totals = computed(() => {
  let inc = 0
  let exp = 0
  for (const t of filtered.value) t.type === 'income' ? (inc += t.amount) : (exp += t.amount)
  return { inc, exp }
})

const filterCats = computed(() =>
  categories.value.filter((c) => (typeFilter.value === 'all' || c.kind === typeFilter.value) && (!c.archived || c.id === categoryFilter.value)),
)
const selectedCat = computed(() => (categoryFilter.value ? fin.categoryOf(categoryFilter.value) : undefined))
const hasFilters = computed(() => typeFilter.value !== 'all' || !!categoryFilter.value || !!query.value)

function setType(t: 'all' | TxType) {
  typeFilter.value = t
  if (selectedCat.value && t !== 'all' && selectedCat.value.kind !== t) categoryFilter.value = null
}
function reset() {
  typeFilter.value = 'all'
  categoryFilter.value = null
  query.value = ''
}
</script>

<template>
  <div class="pb-nav pt-safe px-4">
    <header class="flex h-12 items-center justify-between">
      <h1 class="text-[22px] font-extrabold">İşlemler</h1>
      <MonthSwitcher v-if="!allTime && !query" />
    </header>

    <!-- Arama -->
    <label class="mt-2 flex items-center gap-2 rounded-2xl bg-surface px-3.5 shadow-card">
      <Search :size="18" class="shrink-0 text-ink-3" />
      <input
        v-model="query"
        type="search"
        enterkeyhint="search"
        placeholder="Not, kategori veya tutar ara"
        class="h-12 w-full min-w-0 bg-transparent text-[16px] outline-none placeholder:text-ink-3"
      />
      <button v-if="query" class="press -mr-1 grid size-8 place-items-center text-ink-3" aria-label="Aramayı temizle" @click="query = ''">
        <X :size="18" />
      </button>
    </label>

    <!-- Filtreler -->
    <div class="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 text-[13px] font-bold">
      <button
        v-for="t in [['all', 'Tümü'], ['expense', 'Gider'], ['income', 'Gelir']] as const"
        :key="t[0]"
        class="press shrink-0 rounded-full px-4 py-2"
        :class="typeFilter === t[0] ? 'bg-ink text-bg' : 'bg-surface-2 text-ink-2'"
        @click="setType(t[0])"
      >
        {{ t[1] }}
      </button>
      <button
        class="press flex shrink-0 items-center gap-1 rounded-full px-4 py-2"
        :class="categoryFilter ? 'bg-ink text-bg' : 'bg-surface-2 text-ink-2'"
        @click="showCats = !showCats"
      >
        {{ selectedCat?.name ?? 'Kategori' }}
        <ChevronDown :size="15" class="transition-transform" :class="{ 'rotate-180': showCats }" />
      </button>
      <button
        class="press shrink-0 rounded-full px-4 py-2"
        :class="allTime ? 'bg-ink text-bg' : 'bg-surface-2 text-ink-2'"
        @click="allTime = !allTime"
      >
        Tüm zamanlar
      </button>
    </div>

    <Transition name="expand">
      <div v-if="showCats" class="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
        <button
          v-for="c in filterCats"
          :key="c.id"
          class="press flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold"
          :class="categoryFilter === c.id ? 'border-accent bg-accent-soft' : 'border-line'"
          @click="categoryFilter = categoryFilter === c.id ? null : c.id; showCats = false"
        >
          <span :style="{ color: c.color }"><AppIcon :name="c.icon" :size="15" /></span>{{ c.name }}
        </button>
      </div>
    </Transition>

    <!-- Filtre özeti -->
    <div v-if="filtered.length" class="mt-4 flex items-center justify-between px-1 text-[13px] font-semibold text-ink-3">
      <span>{{ filtered.length }} işlem{{ query ? ' · tüm zamanlarda' : '' }}</span>
      <span class="num">
        <span v-if="totals.inc" class="text-income">+{{ formatMoney(totals.inc) }}</span>
        <span v-if="totals.inc && totals.exp"> · </span>
        <span v-if="totals.exp" class="text-expense">−{{ formatMoney(totals.exp) }}</span>
      </span>
    </div>

    <!-- Gün gruplu liste -->
    <section v-for="g in visibleGroups" :key="g.date" class="mt-3">
      <div class="flex items-baseline justify-between px-2 pb-1 text-[12.5px] font-bold text-ink-3">
        <span>{{ relativeDayLabel(g.date) }}</span>
        <span class="num">{{ formatMoney(g.net, { sign: true }) }}</span>
      </div>
      <div class="card p-1.5">
        <TransactionRow v-for="t in g.items" :key="t.id" :tx="t" />
      </div>
    </section>

    <button
      v-if="filtered.length > limit"
      class="press mt-4 w-full rounded-2xl bg-surface-2 py-3 text-[14px] font-bold"
      @click="limit += 100"
    >
      Daha fazla göster
    </button>

    <EmptyState
      v-if="fin.ready && !filtered.length"
      :title="hasFilters ? 'Eşleşen işlem yok' : 'Bu dönemde işlem yok'"
      :text="hasFilters ? 'Filtreleri değiştir ya da temizle.' : 'Ortadaki + ile ilk işlemini ekleyebilirsin.'"
    >
      <template #icon><ReceiptText :size="24" /></template>
      <button v-if="hasFilters" class="press rounded-xl bg-surface-2 px-4 py-2 text-[14px] font-bold" @click="reset">Filtreleri temizle</button>
      <RouterLink v-else to="/ekle" class="press inline-block rounded-xl bg-accent px-4 py-2 text-[14px] font-bold text-accent-ink">İşlem ekle</RouterLink>
    </EmptyState>
  </div>
</template>
