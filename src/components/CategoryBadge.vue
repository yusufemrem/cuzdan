<script setup lang="ts">
import AppIcon from './AppIcon.vue'

withDefaults(defineProps<{ icon: string; color: string; size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <span
    class="inline-grid shrink-0 place-items-center"
    :class="{
      'size-8 rounded-[10px]': size === 'sm',
      'size-10 rounded-xl': size === 'md',
      'size-12 rounded-2xl': size === 'lg',
    }"
    :style="{ color, backgroundColor: `color-mix(in srgb, ${color} 16%, transparent)` }"
  >
    <AppIcon :name="icon" :size="size === 'sm' ? 16 : size === 'lg' ? 22 : 19" />
  </span>
</template>
