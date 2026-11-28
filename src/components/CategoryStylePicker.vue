<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import AppIcon, { ICON_KEYS, COLOR_CHOICES } from './AppIcon.vue'

const icon = defineModel<string>('icon', { required: true })
const color = defineModel<string>('color', { required: true })
const props = defineProps<{ icons?: string[] }>()
</script>

<template>
  <div class="grid grid-cols-8 gap-1">
    <button
      v-for="ic in props.icons ?? ICON_KEYS"
      :key="ic"
      type="button"
      class="press grid aspect-square place-items-center rounded-xl"
      :class="icon === ic ? 'bg-ink text-bg' : 'text-ink-2'"
      :aria-pressed="icon === ic"
      @click="icon = ic"
    >
      <AppIcon :name="ic" :size="18" />
    </button>
  </div>
  <div class="flex flex-wrap gap-2">
    <button
      v-for="col in COLOR_CHOICES"
      :key="col"
      type="button"
      class="press grid size-8 place-items-center rounded-full"
      :style="{ background: col }"
      :aria-label="`Renk ${col}`"
      @click="color = col"
    >
      <Check v-if="color === col" :size="16" class="text-white" :stroke-width="3" />
    </button>
  </div>
</template>
