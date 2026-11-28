<script setup lang="ts">
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { formatMonth } from '@/lib/date'
import { useFinance } from '@/stores/finance'

const fin = useFinance()
const { month, isCurrentMonth } = storeToRefs(fin)
</script>

<template>
  <div class="flex items-center gap-1">
    <button class="press grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2" aria-label="Önceki ay" @click="fin.goMonth(-1)">
      <ChevronLeft :size="20" />
    </button>
    <span class="min-w-[7.5rem] text-center text-[15px] font-bold">{{ formatMonth(month) }}</span>
    <button
      class="press grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2 disabled:opacity-25"
      aria-label="Sonraki ay"
      :disabled="isCurrentMonth"
      @click="fin.goMonth(1)"
    >
      <ChevronRight :size="20" />
    </button>
  </div>
</template>
