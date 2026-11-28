<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import CategoryStylePicker from './CategoryStylePicker.vue'
import { amountInputValue, parseAmount } from '@/lib/money'
import { todayISO } from '@/lib/date'
import type { GoalInput } from '@/db/repo'
import type { Goal, Kurus } from '@/types'

/** Hedef oluşturma / düzenleme formu (satır içi, modal yok) */
const props = defineProps<{ goal?: Goal; suggestedEmergency?: Kurus | null }>()
const emit = defineEmits<{ submit: [GoalInput]; cancel: [] }>()

const name = ref(props.goal?.name ?? '')
const targetText = ref(amountInputValue(props.goal?.target))
const targetDate = ref(props.goal?.targetDate ?? '')
const icon = ref(props.goal?.icon ?? 'piggy')
const color = ref(props.goal?.color ?? '#5ec5a0')
const nameInput = ref<HTMLInputElement>()
const GOAL_ICONS = ['shield', 'piggy', 'target', 'palm', 'plane', 'car', 'house', 'laptop', 'phone', 'school', 'gem', 'gift', 'heart', 'baby', 'bike', 'music']

const PRESETS = [
  { name: 'Acil durum fonu', icon: 'shield', color: '#5ec5a0' },
  { name: 'Tatil', icon: 'palm', color: '#4fc4b0' },
  { name: 'Araba', icon: 'car', color: '#6aa8f0' },
  { name: 'Ev', icon: 'house', color: '#9b8cf2' },
  { name: 'Elektronik', icon: 'laptop', color: '#e8a84c' },
]
function usePreset(p: (typeof PRESETS)[number]) {
  name.value = p.name
  icon.value = p.icon
  color.value = p.color
  if (p.name === 'Acil durum fonu' && props.suggestedEmergency && !targetText.value)
    targetText.value = amountInputValue(props.suggestedEmergency)
}

const target = computed(() => parseAmount(targetText.value))
const valid = computed(() => !!name.value.trim() && !!target.value && target.value > 0)

function submit() {
  if (!valid.value) return
  emit('submit', { name: name.value, target: target.value!, targetDate: targetDate.value || undefined, icon: icon.value, color: color.value })
}

onMounted(async () => {
  if (!props.goal) {
    await nextTick()
    nameInput.value?.focus()
  }
})
</script>

<template>
  <form class="space-y-3" @submit.prevent="submit">
    <div v-if="!goal" class="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
      <button
        v-for="p in PRESETS"
        :key="p.name"
        type="button"
        class="press shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-semibold"
        :class="name === p.name ? 'border-accent bg-accent-soft' : 'border-line'"
        @click="usePreset(p)"
      >
        {{ p.name }}
      </button>
    </div>
    <input ref="nameInput" v-model="name" maxlength="40" placeholder="Hedef adı" class="field" />
    <div class="grid grid-cols-2 gap-2">
      <label class="flex items-center gap-1 rounded-[0.875rem] bg-surface-2 px-3">
        <span class="font-bold text-ink-3">₺</span>
        <input v-model="targetText" inputmode="decimal" placeholder="Hedef tutar" class="num h-12 w-full min-w-0 bg-transparent font-bold outline-none placeholder:font-medium placeholder:text-ink-3" />
      </label>
      <label class="relative flex items-center rounded-[0.875rem] bg-surface-2 px-3 text-ink-3">
        <span class="pointer-events-none truncate text-[14px]" :class="{ 'font-semibold text-ink': targetDate }">
          {{ targetDate ? targetDate.split('-').reverse().join('.') : 'Hedef tarih (isteğe bağlı)' }}
        </span>
        <input v-model="targetDate" type="date" :min="todayISO()" aria-label="Hedef tarih" class="absolute inset-0 h-full w-full opacity-0" />
      </label>
    </div>
    <p v-if="name === 'Acil durum fonu'" class="px-1 text-[12.5px] text-ink-3">Önerilen: en az 3 aylık temel giderin. Önce 1 aylığı hedefle.</p>
    <CategoryStylePicker v-model:icon="icon" v-model:color="color" :icons="GOAL_ICONS" />
    <div class="flex gap-2">
      <button type="button" class="press rounded-xl bg-surface-2 px-4 py-2.5 text-[14px] font-bold" @click="emit('cancel')">Vazgeç</button>
      <button class="press flex-1 rounded-xl bg-accent py-2.5 text-[14px] font-bold text-accent-ink disabled:opacity-40" :disabled="!valid">
        {{ goal ? 'Kaydet' : 'Hedef oluştur' }}
      </button>
    </div>
  </form>
</template>
