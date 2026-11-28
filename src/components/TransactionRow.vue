<script setup lang="ts">
import { computed } from 'vue'
import CategoryBadge from './CategoryBadge.vue'
import { formatMoney } from '@/lib/money'
import { shortDayLabel } from '@/lib/date'
import { useFinance } from '@/stores/finance'
import type { Transaction } from '@/types'

const props = withDefaults(defineProps<{ tx: Transaction; showDate?: boolean }>(), { showDate: false })
const fin = useFinance()
const cat = computed(() => fin.categoryOf(props.tx.categoryId))
const PAY: Record<string, string> = { cash: 'Nakit', debit: 'Banka kartı', credit: 'Kredi kartı', transfer: 'Havale/EFT' }
const sub = computed(() =>
  [props.tx.note, props.showDate ? shortDayLabel(props.tx.date) : null, props.tx.paymentMethod ? PAY[props.tx.paymentMethod] : null]
    .filter(Boolean)
    .join(' · '),
)
</script>

<template>
  <RouterLink :to="`/islem/${tx.id}`" class="press flex items-center gap-3 rounded-2xl px-2 py-2.5 active:bg-surface-2">
    <CategoryBadge :icon="cat?.icon ?? 'more'" :color="cat?.color ?? '#9aa4b2'" />
    <div class="min-w-0 flex-1">
      <div class="truncate text-[15px] font-semibold">{{ cat?.name ?? 'Kategori yok' }}</div>
      <div v-if="sub" class="truncate text-[12.5px] text-ink-3">{{ sub }}</div>
    </div>
    <div class="num shrink-0 text-[15px] font-bold" :class="tx.type === 'income' ? 'text-income' : 'text-ink'">
      {{ formatMoney(tx.type === 'income' ? tx.amount : -tx.amount, { sign: true }) }}
    </div>
  </RouterLink>
</template>
