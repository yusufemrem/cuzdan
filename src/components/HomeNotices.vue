<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { Smartphone, CloudUpload, X, ChevronDown } from 'lucide-vue-next'
import InstallGuide from './InstallGuide.vue'
import { isStandalone } from '@/composables/useInstall'
import { useBackup } from '@/composables/useBackup'
import { useFinance } from '@/stores/finance'

const props = defineProps<{ kind: 'install' | 'backup' }>()
const fin = useFinance()
const { transactions, lastBackupAt } = storeToRefs(fin)
const { exportJson, busy } = useBackup()

const KEY = 'pf.hideInstall'
const hidden = ref(read())
function read() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
function hide() {
  hidden.value = true
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    /* yok say */
  }
}
const open = ref(false)

const showInstall = computed(() => props.kind === 'install' && !isStandalone && !hidden.value)

/* 10+ işlem varken hiç yedek yoksa ya da son yedek 14 günden eskiyse hatırlat */
const backupDays = computed(() => (lastBackupAt.value ? Math.floor((Date.now() - lastBackupAt.value) / 86_400_000) : null))
const showBackup = computed(
  () => props.kind === 'backup' && fin.ready && transactions.value.length >= 10 && (backupDays.value === null || backupDays.value >= 14),
)
</script>

<template>
  <section v-if="showInstall" class="card mt-2 p-3.5">
    <div class="flex items-center gap-3">
      <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Smartphone :size="18" /></span>
      <button class="min-w-0 flex-1 text-left" @click="open = !open">
        <div class="text-[14px] font-bold">Uygulama olarak kullan</div>
        <div class="flex items-center gap-0.5 text-[12.5px] text-ink-3">
          Ana ekrana ekle, tam ekran ve internetsiz <ChevronDown :size="14" class="transition-transform" :class="{ 'rotate-180': open }" />
        </div>
      </button>
      <button class="press grid size-8 place-items-center rounded-full text-ink-3" aria-label="Gizle" @click="hide"><X :size="17" /></button>
    </div>
    <Transition name="expand">
      <div v-if="open" class="mt-3 border-t border-line pt-3"><InstallGuide /></div>
    </Transition>
  </section>

  <button v-if="showBackup" class="press card mt-3 flex w-full items-center gap-3 p-3.5 text-left" :disabled="busy" @click="exportJson">
    <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-warn/15 text-warn"><CloudUpload :size="18" /></span>
    <div class="min-w-0 flex-1">
      <div class="text-[14px] font-bold">Yedek alma zamanı</div>
      <div class="text-[12.5px] text-ink-3">
        {{ backupDays === null ? 'Henüz hiç yedek almadın' : `Son yedek ${backupDays} gün önce` }} · {{ transactions.length }} işlem
      </div>
    </div>
    <span class="rounded-xl bg-surface-2 px-3 py-2 text-[13px] font-bold">Yedekle</span>
  </button>
</template>
