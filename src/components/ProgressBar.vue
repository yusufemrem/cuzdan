<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ value: number; color?: string; track?: string; height?: number }>(), {
  color: 'var(--accent)',
  track: 'var(--surface-2)',
  height: 8,
})
const width = computed(() => `${Math.max(0, Math.min(1, props.value)) * 100}%`)
</script>

<template>
  <div class="w-full overflow-hidden rounded-full" :style="{ background: track, height: height + 'px' }">
    <div class="h-full rounded-full transition-[width] duration-500 ease-out" :style="{ width, background: color }" />
  </div>
</template>
