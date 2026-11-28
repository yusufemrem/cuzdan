<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ChevronLeft, Sparkles, TriangleAlert } from 'lucide-vue-next'
import CategoryBadge from '@/components/CategoryBadge.vue'
import ProgressBar from '@/components/ProgressBar.vue'
import { useFinance } from '@/stores/finance'
import { useUI } from '@/stores/ui'
import { applyBudgetPlan, setCategoryBudget, setMeta } from '@/db/repo'
import { amountInputValue, formatMoney, parseAmount } from '@/lib/money'
import { budgetState } from '@/lib/stats'
import { formatMonth } from '@/lib/date'

const router = useRouter()
const fin = useFinance()
const ui = useUI()
const { monthlyBudget, budgets, limitsTotal, summary, month } = storeToRefs(fin)

/* ---- Toplam aylık bütçe ---- */
const totalText = ref('')
watch(monthlyBudget, (v) => (totalText.value = amountInputValue(v)), { immediate: true })
async function saveTotal() {
  const raw = totalText.value.trim()
  const v = raw ? parseAmount(raw) : null
  if (raw && (v === null || v <= 0)) return ui.show('Geçerli bir tutar gir', { tone: 'error' })
  if (v === monthlyBudget.value) return
  try {
    await setMeta('monthlyBudget', v)
    ui.show(v ? `Aylık bütçe ${formatMoney(v)}` : 'Aylık bütçe kaldırıldı')
  } catch (e) {
    ui.error(e)
  }
}

/* ---- Kategori limitleri ---- */
const spentThisMonth = computed(() => {
  const m = new Map<string, number>()
  for (const t of fin.monthTxs) if (t.type === 'expense') m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amount)
  return m
})
const rows = computed(() =>
  fin.activeCategories('expense').map((c) => {
    const limit = fin.budgetOf(c.id)
    const spent = spentThisMonth.value.get(c.id) ?? 0
    return { c, limit, spent, ratio: limit ? spent / limit : null }
  }),
)
const drafts = ref<Record<string, string>>({})
watch(
  budgets,
  (list) => {
    const next: Record<string, string> = {}
    for (const b of list) next[b.categoryId] = amountInputValue(b.amount)
    drafts.value = next
  },
  { immediate: true },
)
async function saveLimit(categoryId: string) {
  const raw = (drafts.value[categoryId] ?? '').trim()
  const v = raw ? parseAmount(raw) : null
  if (raw && (v === null || v <= 0)) {
    drafts.value[categoryId] = amountInputValue(fin.budgetOf(categoryId))
    return ui.show('Geçerli bir tutar gir', { tone: 'error' })
  }
  if (v === fin.budgetOf(categoryId)) return
  try {
    await setCategoryBudget(categoryId, v)
  } catch (e) {
    ui.error(e)
  }
}

const overAllocated = computed(() => !!monthlyBudget.value && limitsTotal.value > monthlyBudget.value)
const unallocated = computed(() => (monthlyBudget.value ? monthlyBudget.value - limitsTotal.value : null))

/* ---- Önerilen başlangıç planı ----
 * Kira faturalar dahil olduğu için "Faturalar"a ayrıca limit konmaz.
 * Toplam bütçe ile limitlerin farkı esnek tampon olarak kalır. */
const PLAN: [string, number][] = [
  ['kira', 25_000], ['market', 7_000], ['yemek', 3_000], ['kahve', 1_000], ['ulasim', 3_000],
  ['alisveris', 2_000], ['bakim', 1_000], ['eglence', 3_000], ['abonelikler', 1_500], ['saglik', 2_000],
]
const PLAN_TOTAL = 50_000_00
const planRows = computed(() =>
  PLAN.map(([id, tl]) => ({ cat: fin.categoryOf(id), amount: tl * 100 })).filter((r) => r.cat && !r.cat.archived),
)
const showPlan = ref(false)
async function applyPlan() {
  const snapshotTotal = monthlyBudget.value
  const snapshotLimits = [...budgets.value]
  try {
    await applyBudgetPlan(
      PLAN_TOTAL,
      planRows.value.map((r) => ({ categoryId: r.cat!.id, amount: r.amount })),
    )
    showPlan.value = false
    ui.show('Plan uygulandı, istediğin limiti değiştirebilirsin', {
      duration: 6000,
      action: { label: 'Geri al', run: () => applyBudgetPlan(snapshotTotal, snapshotLimits) },
    })
  } catch (e) {
    ui.error(e)
  }
}

const stateColor = (r: number | null) =>
  ({ none: 'var(--accent)', ok: 'var(--accent)', warn: 'var(--warn)', over: 'var(--expense)' })[budgetState(r)]

function back() {
  if (window.history.state?.back) router.back()
  else router.replace('/ayarlar')
}
</script>

<template>
  <div class="pb-nav pt-safe px-4">
    <header class="flex h-12 items-center gap-1">
      <button class="press -ml-2 grid size-10 place-items-center rounded-full text-ink-2" aria-label="Geri" @click="back"><ChevronLeft :size="24" /></button>
      <h1 class="text-[20px] font-extrabold">Bütçe</h1>
    </header>

    <!-- Toplam -->
    <section class="card mt-2 p-4">
      <div class="eyebrow">Aylık harcama bütçesi</div>
      <label class="mt-1 flex items-baseline gap-1.5">
        <span class="text-[22px] font-bold text-ink-3">₺</span>
        <input
          v-model="totalText"
          inputmode="decimal"
          enterkeyhint="done"
          placeholder="Belirlenmedi"
          class="num w-full min-w-0 bg-transparent text-[30px] font-extrabold outline-none placeholder:text-[20px] placeholder:font-semibold placeholder:text-ink-3"
          @blur="saveTotal"
          @keydown.enter="($event.target as HTMLInputElement).blur()"
        />
      </label>
      <div class="mt-2 text-[13px] leading-relaxed text-ink-3">
        {{ formatMonth(month, false) }}: {{ formatMoney(summary.expense) }} harcandı.
        <template v-if="budgets.length">
          Kategori limitleri toplamı <b class="text-ink-2">{{ formatMoney(limitsTotal) }}</b>
          <template v-if="unallocated !== null && unallocated >= 0"> · <b class="text-ink-2">{{ formatMoney(unallocated) }}</b> esnek</template>
        </template>
      </div>
      <div v-if="overAllocated" class="mt-2 flex items-start gap-2 rounded-xl bg-warn/12 px-3 py-2 text-[13px] text-ink">
        <TriangleAlert :size="16" class="mt-0.5 shrink-0 text-warn" />
        Kategori limitlerinin toplamı aylık bütçeden {{ formatMoney(limitsTotal - monthlyBudget!) }} fazla.
      </div>
    </section>

    <!-- Önerilen plan -->
    <section v-if="planRows.length" class="card mt-3 p-4">
      <button class="press flex w-full items-center gap-3 text-left" @click="showPlan = !showPlan">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Sparkles :size="19" /></span>
        <div class="flex-1">
          <div class="text-[15px] font-bold">Önerilen başlangıç planı</div>
          <div class="text-[13px] text-ink-3">₺50.000 harcama · kira faturalar dahil · gerisi birikime</div>
        </div>
      </button>
      <Transition name="expand">
        <div v-if="showPlan" class="mt-3">
          <div class="divide-y divide-line rounded-2xl bg-surface-2/60 px-3">
            <div v-for="r in planRows" :key="r.cat!.id" class="flex items-center justify-between py-2 text-[14px]">
              <span class="font-semibold">{{ r.cat!.name }}</span>
              <span class="num font-bold">{{ formatMoney(r.amount) }}</span>
            </div>
            <div class="flex items-center justify-between py-2 text-[14px] text-ink-3">
              <span>Esnek tampon</span>
              <span class="num font-bold">{{ formatMoney(PLAN_TOTAL - planRows.reduce((s, r) => s + r.amount, 0)) }}</span>
            </div>
          </div>
          <p class="mt-2 text-[12.5px] text-ink-3">Mevcut limitlerin bu planla değiştirilir. Sonra istediğini düzenleyebilirsin.</p>
          <button class="press mt-3 w-full rounded-xl bg-accent py-3 text-[14px] font-bold text-accent-ink" @click="applyPlan">Planı uygula</button>
        </div>
      </Transition>
    </section>

    <!-- Kategori limitleri -->
    <h2 class="eyebrow mt-6 mb-2 px-1">Kategori limitleri · {{ formatMonth(month, false) }}</h2>
    <div class="card divide-y divide-line">
      <div v-for="r in rows" :key="r.c.id" class="flex items-center gap-3 px-3 py-3">
        <CategoryBadge :icon="r.c.icon" :color="r.c.color" size="sm" />
        <div class="min-w-0 flex-1">
          <div class="truncate text-[14.5px] font-semibold">{{ r.c.name }}</div>
          <template v-if="r.limit">
            <div class="mt-1.5"><ProgressBar :value="r.ratio!" :color="stateColor(r.ratio)" :height="5" /></div>
            <div class="mt-1 text-[12px] text-ink-3" :class="{ 'text-expense!': r.ratio! > 1 }">
              {{ formatMoney(r.spent) }} harcandı ·
              {{ r.ratio! > 1 ? `${formatMoney(r.spent - r.limit)} aşıldı` : `${formatMoney(r.limit - r.spent)} kaldı` }}
            </div>
          </template>
          <div v-else-if="r.spent" class="text-[12px] text-ink-3">{{ formatMoney(r.spent) }} harcandı</div>
        </div>
        <label class="flex w-[108px] shrink-0 items-center gap-1 rounded-xl bg-surface-2 px-2.5">
          <span class="text-[13px] font-bold text-ink-3">₺</span>
          <input
            v-model="drafts[r.c.id]"
            inputmode="decimal"
            enterkeyhint="done"
            placeholder="Limit yok"
            :aria-label="`${r.c.name} limiti`"
            class="num h-10 w-full min-w-0 bg-transparent text-right font-bold outline-none placeholder:text-[13px] placeholder:font-medium placeholder:text-ink-3"
            @blur="saveLimit(r.c.id)"
            @keydown.enter="($event.target as HTMLInputElement).blur()"
          />
        </label>
      </div>
    </div>
    <p class="mt-3 px-1 text-[12.5px] leading-relaxed text-ink-3">
      Limitler her ay için geçerlidir. Bir kategoride limitin %80'ine ulaşınca ana sayfada uyarı görürsün; harcama eklerken de kalan tutar gösterilir.
    </p>
  </div>
</template>
