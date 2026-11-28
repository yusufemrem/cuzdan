<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { ArrowDownLeft, ArrowUpRight, PiggyBank, CalendarDays, ChevronRight, Wallet, Pencil, TriangleAlert } from 'lucide-vue-next'
import MonthSwitcher from '@/components/MonthSwitcher.vue'
import QuickSpend from '@/components/QuickSpend.vue'
import TransactionRow from '@/components/TransactionRow.vue'
import CategoryBadge from '@/components/CategoryBadge.vue'
import ProgressBar from '@/components/ProgressBar.vue'
import EmptyState from '@/components/EmptyState.vue'
import HomeNotices from '@/components/HomeNotices.vue'
import { useFinance } from '@/stores/finance'
import { useUI } from '@/stores/ui'
import { formatMoney, parseAmount, amountInputValue } from '@/lib/money'
import { budgetState } from '@/lib/stats'
import { currentMonthKey } from '@/lib/date'
import { setMeta } from '@/db/repo'

const fin = useFinance()
const ui = useUI()
const { summary, monthTxs, topExpenseCategories, totalSavings, isCurrentMonth, monthlyBudget, transactions, limitAlerts, goals, goalsSaved, goalsSavedThisMonth } = storeToRefs(fin)
const limitColor = (r: number) => ({ none: 'var(--accent)', ok: 'var(--accent)', warn: 'var(--warn)', over: 'var(--expense)' })[budgetState(r)]

const state = computed(() => budgetState(summary.value.budgetUsedRatio))
const stateColor = computed(
  () => ({ none: 'var(--hero-accent)', ok: 'var(--hero-accent)', warn: '#f2bb5c', over: '#ff8d76' })[state.value],
)
const pct = (r: number) => `%${Math.round(r * 100)}`

const recent = computed(() => monthTxs.value.slice(0, 5))
const topCats = computed(() => topExpenseCategories.value.slice(0, 4))

/* Bütçeyi kartın içinden belirle / düzenle (ayrı ekran ya da modal yok) */
const editingBudget = ref(false)
const budgetText = ref('')
const budgetInput = ref<HTMLInputElement>()
async function startBudget() {
  budgetText.value = amountInputValue(monthlyBudget.value)
  editingBudget.value = true
  await nextTick()
  budgetInput.value?.focus()
}
async function saveBudget() {
  const v = budgetText.value.trim() ? parseAmount(budgetText.value) : null
  if (budgetText.value.trim() && (v === null || v <= 0)) return ui.show('Geçerli bir tutar gir', { tone: 'error' })
  try {
    await setMeta('monthlyBudget', v)
    editingBudget.value = false
    ui.show(v ? `Aylık bütçe ${formatMoney(v)}` : 'Bütçe kaldırıldı')
  } catch (e) {
    ui.error(e)
  }
}
</script>

<template>
  <div class="pb-nav pt-safe px-4">
    <header class="flex h-12 items-center justify-between">
      <div class="text-[13px] font-semibold text-ink-3">Cüzdanım</div>
      <MonthSwitcher />
    </header>

    <HomeNotices kind="install" />

    <!-- Özet kartı: ilk bakışta en önemli bilgi -->
    <section class="mt-2 overflow-hidden rounded-[1.6rem] bg-hero p-5 text-hero-ink shadow-card">
      <div class="flex items-center justify-between">
        <span class="text-[13px] font-semibold text-hero-ink-2">
          {{ summary.budgetLeft !== null ? (state === 'over' ? 'Bütçe aşıldı' : 'Kalan bütçe') : 'Bu ay kalan' }}
        </span>
        <button
          v-if="monthlyBudget && !editingBudget"
          class="press -mr-1 flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-semibold text-hero-ink-2"
          @click="startBudget"
        >
          <Pencil :size="12" /> {{ formatMoney(monthlyBudget) }}
        </button>
      </div>
      <div
        class="num mt-1 text-[40px] leading-none font-extrabold"
        :style="{ color: state === 'over' ? '#ff8d76' : undefined }"
      >
        {{ formatMoney(summary.budgetLeft ?? summary.net) }}
      </div>

      <template v-if="summary.budgetUsedRatio !== null">
        <div class="mt-4">
          <ProgressBar :value="summary.budgetUsedRatio" :color="stateColor" track="rgb(255 255 255 / 0.09)" :height="8" />
        </div>
        <div class="mt-2 flex justify-between text-[12.5px] font-semibold text-hero-ink-2">
          <span>Bütçenin {{ pct(summary.budgetUsedRatio) }} kullanıldı</span>
          <span v-if="state === 'warn'" class="text-[#f2bb5c]">Sınıra yaklaşıyorsun</span>
          <span v-else-if="state === 'over'" class="text-[#ff8d76]">{{ formatMoney(-summary.budgetLeft!) }} fazla</span>
        </div>
      </template>
      <div v-else-if="!editingBudget" class="mt-3">
        <span class="text-[12.5px] text-hero-ink-2">Gelir − gider. </span>
        <button class="press text-[12.5px] font-bold text-hero-accent" @click="startBudget">Aylık bütçe belirle →</button>
      </div>

      <Transition name="expand">
        <form v-if="editingBudget" class="mt-4 flex gap-2" @submit.prevent="saveBudget">
          <label class="flex flex-1 items-center gap-1.5 rounded-xl bg-white/8 px-3">
            <span class="font-bold text-hero-ink-2">₺</span>
            <input
              ref="budgetInput"
              v-model="budgetText"
              inputmode="decimal"
              enterkeyhint="done"
              placeholder="Aylık harcama bütçesi"
              class="num h-11 w-full min-w-0 bg-transparent font-bold text-hero-ink outline-none placeholder:font-medium placeholder:text-hero-ink/35"
            />
          </label>
          <button type="button" class="press rounded-xl px-3 text-[13px] font-bold text-hero-ink-2" @click="editingBudget = false">Vazgeç</button>
          <button class="press rounded-xl bg-hero-accent px-4 text-[14px] font-bold text-[#06251a]">Kaydet</button>
        </form>
      </Transition>

      <div class="mt-5 grid grid-cols-2 gap-2">
        <div class="rounded-2xl bg-white/6 p-3">
          <div class="flex items-center gap-1.5 text-[12px] font-semibold text-hero-ink-2">
            <span class="grid size-5 place-items-center rounded-full bg-[#7ee2b8]/20 text-[#7ee2b8]"><ArrowDownLeft :size="13" :stroke-width="2.6" /></span>
            Gelir
          </div>
          <div class="num mt-1 text-[18px] font-extrabold text-[#7ee2b8]">{{ formatMoney(summary.income) }}</div>
        </div>
        <div class="rounded-2xl bg-white/6 p-3">
          <div class="flex items-center gap-1.5 text-[12px] font-semibold text-hero-ink-2">
            <span class="grid size-5 place-items-center rounded-full bg-[#ff8d76]/20 text-[#ff8d76]"><ArrowUpRight :size="13" :stroke-width="2.6" /></span>
            Gider
          </div>
          <div class="num mt-1 text-[18px] font-extrabold text-[#ff8d76]">{{ formatMoney(summary.expense) }}</div>
        </div>
      </div>
    </section>

    <!-- Hızlı harcama: yaz → kategoriye dokun -->
    <div class="mt-3">
      <QuickSpend v-if="isCurrentMonth" />
      <button v-else class="press card flex w-full items-center justify-between p-4 text-[14px] font-bold" @click="fin.month = currentMonthKey()">
        Geçmiş bir ayı görüntülüyorsun
        <span class="flex items-center text-accent">Bu aya dön <ChevronRight :size="16" /></span>
      </button>
    </div>

    <HomeNotices kind="backup" />

    <!-- Kategori limiti uyarıları -->
    <RouterLink v-if="limitAlerts.length" to="/ayarlar/butce" class="press card mt-3 block p-4">
      <div class="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-warn"><TriangleAlert :size="15" /> Limit uyarısı</div>
      <div v-for="l in limitAlerts.slice(0, 3)" :key="l.categoryId" class="flex items-center gap-3 py-1.5">
        <CategoryBadge :icon="fin.categoryOf(l.categoryId)?.icon ?? 'more'" :color="fin.categoryOf(l.categoryId)?.color ?? '#9aa4b2'" size="sm" />
        <span class="min-w-0 flex-1 truncate text-[14px] font-semibold">{{ fin.categoryOf(l.categoryId)?.name }}</span>
        <span class="num text-[13px] font-bold" :class="l.state === 'over' ? 'text-expense' : 'text-warn'">
          {{ l.state === 'over' ? `${formatMoney(l.spent - l.limit)} aşıldı` : `${formatMoney(l.limit - l.spent)} kaldı` }}
        </span>
      </div>
    </RouterLink>

    <!-- Küçük göstergeler -->
    <div class="mt-3 grid grid-cols-2 gap-3">
      <div class="card p-4">
        <div class="flex items-center gap-1.5 eyebrow"><CalendarDays :size="14" /> Günlük ortalama</div>
        <div class="num mt-1.5 text-[19px] font-extrabold">{{ formatMoney(summary.dailyAverage) }}</div>
        <div class="mt-0.5 text-[12px] text-ink-3">{{ summary.daysCounted }} gün üzerinden</div>
      </div>
      <RouterLink v-if="goals.length" to="/hedefler" class="press card block p-4">
        <div class="flex items-center gap-1.5 eyebrow"><PiggyBank :size="14" /> Toplam birikim</div>
        <div class="num mt-1.5 text-[19px] font-extrabold">{{ formatMoney(goalsSaved) }}</div>
        <div class="mt-0.5 text-[12px] text-ink-3">{{ goals.length }} hedefte · bu ay {{ formatMoney(goalsSavedThisMonth, { sign: true }) }}</div>
      </RouterLink>
      <RouterLink v-else to="/hedefler" class="press card block p-4">
        <div class="flex items-center gap-1.5 eyebrow"><PiggyBank :size="14" /> Toplam birikim</div>
        <div class="num mt-1.5 text-[19px] font-extrabold" :class="totalSavings < 0 ? 'text-expense' : ''">{{ formatMoney(totalSavings) }}</div>
        <div class="mt-0.5 text-[12px] text-ink-3">Gelir − gider · <span class="font-bold text-accent">hedef koy</span></div>
      </RouterLink>
    </div>

    <!-- En çok harcama -->
    <section v-if="topCats.length" class="card mt-3 p-4">
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-[15px] font-bold">En çok harcama</h2>
        <RouterLink to="/analiz" class="text-[13px] font-bold text-accent">Analiz</RouterLink>
      </div>
      <div class="space-y-3">
        <div v-for="t in topCats" :key="t.categoryId" class="flex items-center gap-3">
          <CategoryBadge :icon="fin.categoryOf(t.categoryId)?.icon ?? 'more'" :color="fin.categoryOf(t.categoryId)?.color ?? '#9aa4b2'" size="sm" />
          <div class="min-w-0 flex-1">
            <div class="flex items-baseline justify-between gap-2 text-[14px]">
              <span class="truncate font-semibold">{{ fin.categoryOf(t.categoryId)?.name ?? '—' }}</span>
              <span class="num shrink-0 font-bold">
                {{ formatMoney(t.total) }}<span v-if="fin.budgetOf(t.categoryId)" class="font-semibold text-ink-3"> / {{ formatMoney(fin.budgetOf(t.categoryId)!) }}</span>
              </span>
            </div>
            <div class="mt-1.5 flex items-center gap-2">
              <ProgressBar
                v-if="fin.budgetOf(t.categoryId)"
                :value="t.total / fin.budgetOf(t.categoryId)!"
                :color="limitColor(t.total / fin.budgetOf(t.categoryId)!)"
                :height="5"
              />
              <ProgressBar v-else :value="t.share" :color="fin.categoryOf(t.categoryId)?.color" :height="5" />
              <span class="num w-9 shrink-0 text-right text-[11.5px] font-semibold text-ink-3">
                {{ pct(fin.budgetOf(t.categoryId) ? t.total / fin.budgetOf(t.categoryId)! : t.share) }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Son işlemler -->
    <section class="card mt-3 p-2">
      <div class="flex items-center justify-between px-2 pt-2 pb-1">
        <h2 class="text-[15px] font-bold">Son işlemler</h2>
        <RouterLink v-if="recent.length" to="/islemler" class="text-[13px] font-bold text-accent">Tümü</RouterLink>
      </div>
      <TransactionRow v-for="t in recent" :key="t.id" :tx="t" show-date />
      <EmptyState
        v-if="fin.ready && !recent.length"
        :title="transactions.length ? 'Bu ay işlem yok' : 'Henüz işlem yok'"
        :text="isCurrentMonth ? 'Tutarı yukarıdaki karta yaz, kategoriye dokun. Bu kadar.' : 'Bu ay için kayıt bulunmuyor.'"
      >
        <template #icon><Wallet :size="24" /></template>
      </EmptyState>
    </section>
  </div>
</template>
