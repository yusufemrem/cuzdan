<script setup lang="ts">
defineProps<{ title: string; text?: string }>()
</script>

<template>
  <div class="flex flex-col items-center px-6 py-10 text-center">
    <div class="mb-4 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent">
      <slot name="icon" />
    </div>
    <div class="text-[16px] font-bold">{{ title }}</div>
    <p v-if="text" class="mt-1.5 max-w-[280px] text-[14px] leading-relaxed text-ink-2">{{ text }}</p>
    <div class="mt-5 empty:hidden"><slot /></div>
  </div>
</template>
