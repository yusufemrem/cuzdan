<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronLeft, Pencil, Trash2, Plus, Minus, CircleCheck } from 'lucide-vue-next'
import CategoryBadge from '@/components/CategoryBadge.vue'
import ProgressBar from '@/components/ProgressBar.vue'
import GoalForm from '@/components/GoalForm.vue'
import { useFinance } from '@/stores/finance'
import { useUI } from '@/stores/ui'
import { addGoalMove, deleteGoal, deleteGoalMove, restoreGoal, restoreGoalMove, updateGoal, type GoalInput } from '@/db/repo'
import { formatMoney, parseAmount } from '@/lib/money'
import { formatMonth, monthKeyOf, shortDayLabel, todayISO } from '@/lib/date'

const route = useRoute()
const router = useRouter()
const fin = useFinance()
const ui = useUI()

const id = computed(() => route.params.id as string)
const goal = computed(() => fin.goals.find((g) => g.id === id.value))
const stats = computed(() => (goal.value ? fin.goalStats.get(goal.value.id) : undefined))
const moves = computed(() => fin.goalMoves.filter((m) => m.goalId === id.value).sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1)))

function back() {
  if (window.history.state?.back) router.back()
  else router.replace('/hedefler')
}

/* ---- Para ekle / çek ---- */
const amountText = ref('')
const amountInput = ref<HTMLInputElement>()
const busy = ref(false)
const shaking = ref(false)
async function move(sign: 1 | -1, preset?: number) {
  if (busy.value || !goal.value) return
  const v = preset ?? parseAmount(amountText.value)
  if (!v || v <= 0) {
    shaking.value = false
    requestAnimationFrame(() => (shaking.value = true))
    amountInput.value?.focus()
    return
  }
  busy.value = true
  try {
    const m = await addGoalMove(goal.value.id, sign * v, todayISO())
    amountText.value = ''
    amountInput.value?.blur()
    navigator.vibrate?.(12)
    const left = stats.value ? stats.value.remaining - sign * v : 0
    ui.show(sign > 0 ? `${formatMoney(v)} eklendi${left <= 0 ? ' · hedefe ulaştın!' : ''}` : `${formatMoney(v)} çekildi`, {
      action: { label: 'Geri al', run: () => deleteGoalMove(m.id).then(() => undefined) },
    })
  } catch (e) {
    ui.error(e)
  } finally {
    busy.value = false
  }
}
const quick = computed(() => {
  const list = [1_000_00, 5_000_00]
  const need = stats.value?.monthlyNeeded
  if (need && !list.includes(need)) list.push(need)
  return list.filter((v) => !stats.value || v <= Math.max(stats.value.remaining, 1_000_00))
})

/* ---- Hareket silme ---- */
async function removeMove(mid: string) {
  try {
    const m = await deleteGoalMove(mid)
    if (m) ui.show('Kayıt silindi', { tone: 'info', action: { label: 'Geri al', run: () => restoreGoalMove(m) } })
  } catch (e) {
    ui.error(e)
  }
}
const confirmMove = ref<string | null>(null)
function tapMove(mid: string) {
  if (confirmMove.value === mid) {
    confirmMove.value = null
    return removeMove(mid)
  }
  confirmMove.value = mid
  setTimeout(() => confirmMove.value === mid && (confirmMove.value = null), 3000)
}

/* ---- Düzenle / sil ---- */
const editing = ref(false)
async function save(input: GoalInput) {
  try {
    await updateGoal(id.value, input)
    editing.value = false
    ui.show('Hedef güncellendi')
  } catch (e) {
    ui.error(e)
  }
}
const confirmDelete = ref(false)
let t: ReturnType<typeof setTimeout> | undefined
async function onDelete() {
  if (!confirmDelete.value) {
    confirmDelete.value = true
    t = setTimeout(() => (confirmDelete.value = false), 3500)
    return
  }
  clearTimeout(t)
  try {
    const removed = await deleteGoal(id.value)
    if (!removed) return
    router.replace('/hedefler')
    ui.show(`"${removed.goal.name}" silindi`, { tone: 'info', duration: 6000, action: { label: 'Geri al', run: () => restoreGoal(removed) } })
  } catch (e) {
    ui.error(e)
  }
}
onBeforeUnmount(() => clearTimeout(t))

const pct = (r: number) => `%${Math.min(100, Math.round(r * 100))}`
</script>

<template>
  <div class="pb-nav pt-safe px-4">
    <header class="flex h-12 items-center gap-1">
      <button class="press -ml-2 grid size-10 place-items-center rounded-full text-ink-2" aria-label="Geri" @click="back"><ChevronLeft :size="24" /></button>
      <h1 class="min-w-0 flex-1 truncate text-[20px] font-extrabold">{{ goal?.name ?? 'Hedef' }}</h1>
      <template v-if="goal">
        <button class="press grid size-10 place-items-center rounded-full text-ink-2" aria-label="Düzenle" @click="editing = !editing"><Pencil :size="19" /></button>
        <button
          class="press flex h-10 min-w-10 items-center justify-center gap-1 rounded-full font-bold"
          :class="confirmDelete ? 'bg-danger px-3 text-white' : 'text-ink-2'"
          :aria-label="confirmDelete ? 'Silmeyi onayla' : 'Hedefi sil'"
          @click="onDelete"
        >
          <Trash2 :size="19" /><span v-if="confirmDelete" class="text-[13px]">Sil?</span>
        </button>
      </template>
    </header>

    <div v-if="fin.ready && !goal" class="mt-16 text-center text-ink-2">
      Bu hedef bulunamadı.
      <div><button class="press mt-3 rounded-xl bg-surface-2 px-4 py-2 font-bold text-ink" @click="router.replace('/hedefler')">Hedeflere dön</button></div>
    </div>

    <template v-else-if="goal && stats">
      <Transition name="expand">
        <section v-if="editing" class="card mt-2 p-4">
          <GoalForm :goal="goal" @submit="save" @cancel="editing = false" />
        </section>
      </Transition>

      <!-- İlerleme -->
      <section class="mt-2 rounded-[1.6rem] bg-hero p-5 text-hero-ink shadow-card">
        <div class="flex items-center gap-3">
          <CategoryBadge :icon="goal.icon" :color="goal.color" />
          <div class="text-[13px] font-semibold text-hero-ink-2">
            Hedef {{ formatMoney(goal.target) }}<template v-if="goal.targetDate"> · {{ formatMonth(monthKeyOf(goal.targetDate)) }}</template>
          </div>
        </div>
        <div class="mt-3 flex items-baseline justify-between gap-2">
          <span class="num text-[36px] leading-none font-extrabold">{{ formatMoney(stats.saved) }}</span>
          <span class="num text-[18px] font-extrabold" :style="{ color: goal.color }">{{ pct(stats.ratio) }}</span>
        </div>
        <div class="mt-4"><ProgressBar :value="stats.ratio" :color="goal.color" track="rgb(255 255 255 / 0.09)" :height="10" /></div>
        <div class="mt-3 text-[13px] text-hero-ink-2">
          <span v-if="stats.done" class="flex items-center gap-1 font-bold text-hero-accent"><CircleCheck :size="15" /> Hedefe ulaştın, tebrikler!</span>
          <template v-else>
            <b class="text-hero-ink">{{ formatMoney(stats.remaining) }}</b> kaldı
            <template v-if="stats.monthlyNeeded"> · tarihe yetişmek için ayda <b class="text-hero-ink">{{ formatMoney(stats.monthlyNeeded) }}</b></template>
            <template v-else-if="goal.targetDate && stats.monthsLeft === 0"> · hedef tarih geçti</template>
          </template>
        </div>
      </section>

      <!-- Ekle / çek -->
      <section class="card mt-3 p-4">
        <label class="flex items-baseline gap-1.5" :class="{ shake: shaking }" @animationend="shaking = false">
          <span class="text-[22px] font-bold text-ink-3">₺</span>
          <input
            ref="amountInput"
            v-model="amountText"
            inputmode="decimal"
            enterkeyhint="done"
            placeholder="0"
            aria-label="Tutar"
            class="num w-full min-w-0 bg-transparent text-[30px] font-extrabold outline-none placeholder:text-ink-3/40"
            @keydown.enter.prevent="move(1)"
          />
        </label>
        <div class="no-scrollbar -mx-1 mt-2 flex gap-2 overflow-x-auto px-1">
          <button
            v-for="q in quick"
            :key="q"
            class="press shrink-0 rounded-full bg-surface-2 px-3 py-1.5 text-[13px] font-bold"
            @click="move(1, q)"
          >
            +{{ formatMoney(q) }}<span v-if="q === stats.monthlyNeeded" class="font-semibold text-ink-3"> (aylık)</span>
          </button>
        </div>
        <div class="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <button class="press flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-accent text-[15px] font-bold text-accent-ink" :disabled="busy" @click="move(1)">
            <Plus :size="18" /> Hedefe ekle
          </button>
          <button
            class="press flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-surface-2 px-4 text-[14px] font-bold disabled:opacity-40"
            :disabled="busy || stats.saved <= 0"
            @click="move(-1)"
          >
            <Minus :size="17" /> Çek
          </button>
        </div>
      </section>

      <!-- Geçmiş -->
      <section v-if="moves.length" class="card mt-3 p-2">
        <h2 class="px-2 pt-2 pb-1 text-[15px] font-bold">Geçmiş</h2>
        <button
          v-for="m in moves"
          :key="m.id"
          class="press flex w-full items-center justify-between rounded-2xl px-2 py-3 text-left active:bg-surface-2"
          @click="tapMove(m.id)"
        >
          <span class="text-[14px] text-ink-2">{{ shortDayLabel(m.date) }}<span v-if="m.note"> · {{ m.note }}</span></span>
          <span v-if="confirmMove === m.id" class="rounded-lg bg-danger px-2.5 py-1 text-[13px] font-bold text-white">Silmek için dokun</span>
          <span v-else class="num text-[15px] font-bold" :class="m.amount > 0 ? 'text-income' : 'text-expense'">{{ formatMoney(m.amount, { sign: true }) }}</span>
        </button>
      </section>
    </template>
  </div>
</template>
