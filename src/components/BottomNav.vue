<script setup lang="ts">
import { House, ReceiptText, ChartPie, Target, Settings, Plus } from 'lucide-vue-next'
import { useRoute } from 'vue-router'

const route = useRoute()
const left = [
  { to: '/', label: 'Ana Sayfa', icon: House },
  { to: '/islemler', label: 'İşlemler', icon: ReceiptText },
]
const right = [
  { to: '/analiz', label: 'Analiz', icon: ChartPie },
  { to: '/hedefler', label: 'Hedefler', icon: Target },
  { to: '/ayarlar', label: 'Ayarlar', icon: Settings },
]
const active = (to: string) => (to === '/' ? route.path === '/' : route.path.startsWith(to))
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] px-3"
    style="padding-bottom: max(0.5rem, env(safe-area-inset-bottom))"
    aria-label="Ana gezinme"
  >
    <!-- İki yarı eşit genişlikte; + tam ortada, başparmağın en rahat eriştiği yerde -->
    <div class="relative flex items-stretch rounded-[1.6rem] border border-line bg-surface/90 shadow-card backdrop-blur-xl">
      <template v-for="(group, g) in [left, right]" :key="g">
        <div class="flex flex-1">
          <RouterLink
            v-for="it in group"
            :key="it.to"
            :to="it.to"
            class="press flex min-w-0 flex-1 flex-col items-center gap-1 pt-2.5 pb-2 text-[10.5px] font-semibold"
            :class="active(it.to) ? 'text-ink' : 'text-ink-3'"
            :aria-current="active(it.to) ? 'page' : undefined"
          >
            <component :is="it.icon" :size="21" :stroke-width="active(it.to) ? 2.4 : 1.9" />
            <span class="max-w-full truncate">{{ it.label }}</span>
          </RouterLink>
        </div>
        <div v-if="g === 0" class="w-[72px] shrink-0" />
      </template>
      <RouterLink
        to="/ekle"
        aria-label="Harcama ekle"
        class="press absolute left-1/2 -top-5 grid size-[60px] -translate-x-1/2 place-items-center rounded-[1.35rem] bg-accent text-accent-ink shadow-[0_10px_24px_-10px_var(--accent)] ring-[5px] ring-bg"
      >
        <Plus :size="28" :stroke-width="2.6" />
      </RouterLink>
    </div>
  </nav>
</template>
