<script setup lang="ts">
import { Delete } from 'lucide-vue-next'
import type { KeypadKey } from '@/lib/money'

const emit = defineEmits<{ key: [KeypadKey] }>()
const keys: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'back']

let holdTimer: ReturnType<typeof setTimeout> | undefined
function down(k: KeypadKey) {
  if (k === 'back') holdTimer = setTimeout(() => emit('key', 'clear'), 550) // basılı tut → temizle
}
function up() {
  clearTimeout(holdTimer)
}
</script>

<template>
  <div class="grid grid-cols-3 gap-1.5" role="group" aria-label="Sayı tuşları">
    <button
      v-for="k in keys"
      :key="k"
      type="button"
      class="press grid h-[52px] place-items-center rounded-2xl text-[24px] font-semibold active:bg-surface-3"
      :class="k === 'back' || k === ',' ? 'text-ink-2' : 'bg-surface-2/60'"
      :aria-label="k === 'back' ? 'Sil (basılı tut: temizle)' : k === ',' ? 'Virgül' : k"
      @click="emit('key', k)"
      @pointerdown="down(k)"
      @pointerup="up"
      @pointerleave="up"
      @contextmenu.prevent
    >
      <Delete v-if="k === 'back'" :size="24" />
      <span v-else>{{ k }}</span>
    </button>
  </div>
</template>
