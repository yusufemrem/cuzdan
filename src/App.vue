<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import BottomNav from './components/BottomNav.vue'
import ToastHost from './components/ToastHost.vue'
import { useFinance } from './stores/finance'
import { useUI } from './stores/ui'

const route = useRoute()
const fin = useFinance()
useUI() // temayı başlat
const fullscreen = computed(() => !!route.meta.fullscreen)
</script>

<template>
  <div class="mx-auto min-h-dvh max-w-[480px]">
    <div v-if="fin.loadError" class="m-4 rounded-2xl bg-danger/10 p-4 text-[14px] text-danger">
      Veriler okunamadı. Tarayıcın gizli modda olabilir ya da depolama engellenmiş olabilir.
      <div class="mt-1 text-[12px] opacity-80">{{ String(fin.loadError) }}</div>
    </div>
    <RouterView v-slot="{ Component, route: r }">
      <Transition name="page" mode="out-in">
        <component :is="Component" :key="r.path" />
      </Transition>
    </RouterView>
  </div>
  <BottomNav v-if="!fullscreen" />
  <ToastHost />
</template>
