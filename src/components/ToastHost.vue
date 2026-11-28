<script setup lang="ts">
import { CircleCheck, CircleAlert, Info } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useUI } from '@/stores/ui'

const ui = useUI()
const { toast } = storeToRefs(ui)
const route = useRoute()

async function runAction() {
  const a = toast.value?.action
  ui.dismiss()
  try {
    await a?.run()
  } catch (e) {
    ui.error(e)
  }
}
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 z-50 mx-auto max-w-[480px] px-4"
    :style="route.meta.fullscreen ? 'top: calc(4rem + env(safe-area-inset-top))' : 'bottom: calc(6.25rem + env(safe-area-inset-bottom))'"
    aria-live="polite"
  >
    <Transition name="sheet">
      <div
        v-if="toast"
        :key="toast.id"
        class="pointer-events-auto flex items-center gap-3 rounded-2xl bg-ink py-2.5 pr-2 pl-4 text-bg shadow-xl"
        role="status"
      >
        <CircleCheck v-if="toast.tone === 'success'" :size="18" class="shrink-0 text-accent" />
        <CircleAlert v-else-if="toast.tone === 'error'" :size="18" class="shrink-0 text-danger" />
        <Info v-else :size="18" class="shrink-0" />
        <span class="min-w-0 flex-1 py-1 text-[14px] font-semibold">{{ toast.message }}</span>
        <button
          v-if="toast.action"
          class="press shrink-0 rounded-xl px-3 py-2 text-[14px] font-bold text-accent"
          @click="runAction"
        >
          {{ toast.action.label }}
        </button>
      </div>
    </Transition>
  </div>
</template>
