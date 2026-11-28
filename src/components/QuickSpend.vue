<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Zap, SlidersHorizontal } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import AppIcon from './AppIcon.vue'
import { parseAmount } from '@/lib/money'
import { dative } from '@/lib/tr'
import { todayISO } from '@/lib/date'
import { useFinance } from '@/stores/finance'
import { useSaveTransaction } from '@/composables/useSaveTransaction'

/**
 * Ana ekrandaki hızlı harcama kartı.
 *  - "250" yaz → kategoriye dokun → kaydedilir (2 dokunuş)
 *  - ya da "250" yaz → "Harcamayı kaydet" (seçili / son kullanılan kategoriyle)
 * Yanlış kayıt "Geri al" ile tek dokunuşla düzeltilir.
 */
const fin = useFinance()
const router = useRouter()
const { save } = useSaveTransaction()

const raw = ref('')
const input = ref<HTMLInputElement>()
const root = ref<HTMLElement>()
const shaking = ref(false)
const busy = ref(false)

const chips = computed(() => fin.rankedCategories('expense').slice(0, 4))
const selectedId = ref<string | null>(null)
watch(
  () => [chips.value, fin.lastUsed('expense')] as const,
  ([list, last]) => {
    if (selectedId.value && list.some((c) => c.id === selectedId.value)) return
    selectedId.value = last && list.some((c) => c.id === last) ? last : (list[0]?.id ?? null)
  },
  { immediate: true },
)
const selected = computed(() => (selectedId.value ? fin.categoryOf(selectedId.value) : undefined))
const amount = computed(() => parseAmount(raw.value))
const valid = computed(() => amount.value !== null && amount.value > 0)

function shake() {
  shaking.value = false
  requestAnimationFrame(() => (shaking.value = true))
  input.value?.focus()
}

async function commit(categoryId: string | null) {
  if (busy.value) return
  if (!valid.value) return shake()
  if (!categoryId) return
  busy.value = true
  const ok = await save({ type: 'expense', amount: amount.value!, categoryId, date: todayISO() })
  busy.value = false
  if (ok) {
    raw.value = ''
    selectedId.value = categoryId
    input.value?.blur()
  }
}

function onChip(id: string) {
  if (valid.value) return commit(id)
  selectedId.value = id
  input.value?.focus()
}

function openDetailed() {
  router.push({ path: '/ekle', query: { amount: amount.value ? String(amount.value) : undefined, category: selectedId.value ?? undefined } })
}

function onFocus() {
  // Klavye açılınca kartın tamamı (kategoriler + kaydet) görünür kalsın
  setTimeout(() => root.value?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250)
}
</script>

<template>
  <section ref="root" class="rounded-[1.4rem] bg-hero p-4 text-hero-ink shadow-card" aria-label="Hızlı harcama">
    <div class="flex items-center justify-between">
      <span class="text-[13px] font-semibold text-hero-ink-2">Hızlı harcama</span>
      <Zap :size="16" class="text-[#f2bb5c]" />
    </div>

    <label class="mt-1.5 flex items-baseline gap-2" :class="{ shake: shaking }" @animationend="shaking = false">
      <span class="text-[26px] font-bold text-hero-ink-2">₺</span>
      <input
        ref="input"
        v-model="raw"
        inputmode="decimal"
        enterkeyhint="done"
        autocomplete="off"
        placeholder="0"
        aria-label="Tutar"
        class="num w-full min-w-0 bg-transparent text-[34px] leading-tight font-extrabold text-hero-ink outline-none placeholder:text-hero-ink/25"
        @focus="onFocus"
        @keydown.enter.prevent="commit(selectedId)"
      />
    </label>

    <div class="my-3 h-px bg-white/10" />

    <div class="grid grid-cols-4 gap-2">
      <button
        v-for="c in chips"
        :key="c.id"
        class="press flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 text-[12.5px] font-semibold"
        :class="c.id === selectedId ? 'bg-white/14 text-hero-ink ring-1 ring-white/25' : 'bg-white/6 text-hero-ink-2'"
        :aria-pressed="c.id === selectedId"
        @click="onChip(c.id)"
      >
        <span :style="{ color: c.color }"><AppIcon :name="c.icon" :size="20" /></span>
        <span class="max-w-full truncate">{{ c.name }}</span>
      </button>
    </div>

    <div class="mt-2.5 flex gap-2">
      <button
        class="press flex h-[52px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-hero-accent text-[15px] font-bold text-[#06251a] disabled:opacity-40"
        :disabled="busy"
        @click="commit(selectedId)"
      >
        <template v-if="valid && selected">+ {{ dative(selected.name) }} kaydet</template>
        <template v-else>+ Harcamayı kaydet</template>
      </button>
      <button
        class="press grid h-[52px] w-[52px] place-items-center rounded-2xl bg-white/8 text-hero-ink-2"
        aria-label="Tüm kategoriler, not ve tarih"
        @click="openDetailed"
      >
        <SlidersHorizontal :size="19" />
      </button>
    </div>
  </section>
</template>
