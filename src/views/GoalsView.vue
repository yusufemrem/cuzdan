<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { Plus, Target, ChevronRight, CircleCheck } from 'lucide-vue-next'
import CategoryBadge from '@/components/CategoryBadge.vue'
import ProgressBar from '@/components/ProgressBar.vue'
import GoalForm from '@/components/GoalForm.vue'
import { useFinance } from '@/stores/finance'
import { useUI } from '@/stores/ui'
import { addGoal, type GoalInput } from '@/db/repo'
import { formatMoney } from '@/lib/money'
import { formatMonth, monthKeyOf, currentMonthKey } from '@/lib/date'

const fin = useFinance()
const ui = useUI()
const router = useRouter()
const { goals, goalStats, goalsSaved, goalsSavedThisMonth, totalSavings, monthlyBudget } = storeToRefs(fin)

const creating = ref(false)

/** Acil durum fonu önerisi: 3 aylık harcama (bütçe varsa bütçe, yoksa geçen ayın gideri) */
const suggestedEmergency = computed(() => {
  const base = monthlyBudget.value ?? fin.prevSummary.expense
  return base ? Math.round((base * 3) / 100_000) * 100_000 : null
})

async function create(input: GoalInput) {
  try {
    const g = await addGoal(input)
    creating.value = false
    ui.show(`"${g.name}" hedefi oluşturuldu`)
    router.push(`/hedefler/${g.id}`)
  } catch (e) {
    ui.error(e)
  }
}

const pct = (r: number) => `%${Math.min(100, Math.round(r * 100))}`
const thisMonthLabel = computed(() => formatMonth(currentMonthKey(), false))
const deadline = (iso: string) => formatMonth(monthKeyOf(iso))
</script>

<template>
  <div class="pb-nav pt-safe px-4">
    <header class="flex h-12 items-center justify-between">
      <h1 class="text-[22px] font-extrabold">Hedefler</h1>
      <button
        v-if="goals.length && !creating"
        class="press flex items-center gap-1 rounded-full bg-surface-2 px-3.5 py-2 text-[13px] font-bold"
        @click="creating = true"
      >
        <Plus :size="16" /> Yeni hedef
      </button>
    </header>

    <!-- Özet -->
    <section class="mt-2 rounded-[1.6rem] bg-hero p-5 text-hero-ink shadow-card">
      <div class="text-[13px] font-semibold text-hero-ink-2">Hedeflerde biriken</div>
      <div class="num mt-1 text-[34px] leading-tight font-extrabold">{{ formatMoney(goalsSaved) }}</div>
      <div class="mt-1 text-[12.5px] text-hero-ink-2">
        {{ thisMonthLabel }}: <span class="font-bold text-hero-accent">{{ formatMoney(goalsSavedThisMonth, { sign: true }) }}</span>
        · Toplam gelir − gider {{ formatMoney(totalSavings) }}
      </div>
    </section>

    <!-- Yeni hedef -->
    <Transition name="expand">
      <section v-if="creating || (!goals.length && fin.ready)" class="card mt-3 p-4">
        <div class="mb-3 flex items-center gap-3">
          <span class="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent"><Target :size="20" /></span>
          <div>
            <div class="text-[15px] font-bold">{{ goals.length ? 'Yeni hedef' : 'İlk hedefini oluştur' }}</div>
            <div class="text-[12.5px] text-ink-3">Başlamak için acil durum fonu iyi bir seçim</div>
          </div>
        </div>
        <GoalForm :suggested-emergency="suggestedEmergency" @submit="create" @cancel="creating = false" />
      </section>
    </Transition>

    <!-- Hedef kartları -->
    <RouterLink
      v-for="g in goals"
      :key="g.id"
      :to="`/hedefler/${g.id}`"
      class="press card mt-3 block p-4"
    >
      <div class="flex items-center gap-3">
        <CategoryBadge :icon="g.icon" :color="g.color" />
        <div class="min-w-0 flex-1">
          <div class="truncate text-[15.5px] font-bold">{{ g.name }}</div>
          <div class="num text-[13px] text-ink-3">{{ formatMoney(goalStats.get(g.id)!.saved) }} / {{ formatMoney(g.target) }}</div>
        </div>
        <span class="num text-[15px] font-extrabold" :style="{ color: g.color }">{{ pct(goalStats.get(g.id)!.ratio) }}</span>
        <ChevronRight :size="18" class="text-ink-3" />
      </div>
      <div class="mt-3"><ProgressBar :value="goalStats.get(g.id)!.ratio" :color="g.color" :height="8" /></div>
      <div class="mt-2 text-[12.5px] text-ink-2">
        <span v-if="goalStats.get(g.id)!.done" class="flex items-center gap-1 font-bold text-income"><CircleCheck :size="14" /> Tamamlandı</span>
        <template v-else>
          {{ formatMoney(goalStats.get(g.id)!.remaining) }} kaldı
          <template v-if="goalStats.get(g.id)!.monthlyNeeded">
            · {{ deadline(g.targetDate!) }} için ayda <b class="text-ink">{{ formatMoney(goalStats.get(g.id)!.monthlyNeeded!) }}</b>
          </template>
          <template v-else-if="g.targetDate && goalStats.get(g.id)!.monthsLeft === 0"> · hedef tarih geçti</template>
        </template>
      </div>
    </RouterLink>

    <p v-if="goals.length" class="mt-4 px-1 text-[12.5px] leading-relaxed text-ink-3">
      Hedefe eklediğin para gider sayılmaz, bütçeni etkilemez. Maaş yattığı gün önce hedeflerine aktarmak en etkili yöntem.
    </p>
  </div>
</template>
