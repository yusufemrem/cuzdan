<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { ChevronRight, LayoutGrid, Moon, Sun, Monitor, Wallet, ShieldCheck, Trash2, Database, Smartphone, FileJson, FileUp, Sheet } from 'lucide-vue-next'
import InstallGuide from '@/components/InstallGuide.vue'
import { useBackup } from '@/composables/useBackup'
import { isStandalone } from '@/composables/useInstall'
import { useFinance } from '@/stores/finance'
import { useUI, type ThemePref } from '@/stores/ui'
import { formatMoney, kurusToKeypad, parseAmount } from '@/lib/money'
import { setMeta, wipeAllData } from '@/db/repo'
import { requestPersistence } from '@/db'

const fin = useFinance()
const ui = useUI()
const { monthlyBudget, transactions, categories, lastBackupAt } = storeToRefs(fin)
const backup = useBackup()
const { pending } = backup

const fileInput = ref<HTMLInputElement>()
async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  input.value = '' // aynı dosya tekrar seçilebilsin
  if (f) await backup.readFile(f)
}
const dateFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const fmtDate = (v: string | number) => {
  const d = new Date(v)
  return isNaN(d.getTime()) ? 'bilinmeyen tarih' : dateFmt.format(d)
}
const lastBackupLabel = computed(() => {
  if (!lastBackupAt.value) return 'Henüz yedek alınmadı'
  const days = Math.floor((Date.now() - lastBackupAt.value) / 86_400_000)
  return `Son yedek: ${days === 0 ? 'bugün' : days === 1 ? 'dün' : `${days} gün önce`}`
})
const { theme } = storeToRefs(ui)

const themes: { id: ThemePref; label: string; icon: unknown }[] = [
  { id: 'system', label: 'Sistem', icon: Monitor },
  { id: 'light', label: 'Açık', icon: Sun },
  { id: 'dark', label: 'Koyu', icon: Moon },
]

/* Aylık bütçe */
const budgetText = ref('')
const budgetDirty = computed(() => budgetText.value !== (monthlyBudget.value ? kurusToKeypad(monthlyBudget.value) : ''))
watch(monthlyBudget, (v) => (budgetText.value = v ? kurusToKeypad(v) : ''), { immediate: true })
async function saveBudget() {
  const v = budgetText.value.trim() ? parseAmount(budgetText.value) : null
  if (budgetText.value.trim() && (v === null || v <= 0)) return ui.show('Geçerli bir tutar gir', { tone: 'error' })
  try {
    await setMeta('monthlyBudget', v)
    budgetText.value = v ? kurusToKeypad(v) : ''
    ui.show(v ? `Aylık bütçe ${formatMoney(v)}` : 'Bütçe kaldırıldı')
  } catch (e) {
    ui.error(e)
  }
}

/* Depolama */
const persisted = ref<boolean | null>(null)
const usage = ref<string>('')
onMounted(async () => {
  try {
    persisted.value = (await navigator.storage?.persisted?.()) ?? null
    const est = await navigator.storage?.estimate?.()
    if (est?.usage) usage.value = `${(est.usage / 1024 / 1024).toFixed(1)} MB`
  } catch {
    /* desteklenmiyor */
  }
})
async function askPersist() {
  persisted.value = await requestPersistence()
  ui.show(persisted.value ? 'Veriler kalıcı olarak korunuyor' : 'Tarayıcı izin vermedi. Uygulamayı ana ekrana ekleyince genelde onaylanır.', {
    tone: persisted.value ? 'success' : 'info',
    duration: 4000,
  })
}

/* Tüm verileri sil: yazarak onay (modal yok) */
const wipeOpen = ref(false)
const wipeText = ref('')
async function wipe() {
  if (wipeText.value.trim().toLocaleUpperCase('tr-TR') !== 'SİL') return
  try {
    await wipeAllData()
    wipeOpen.value = false
    wipeText.value = ''
    budgetText.value = ''
    ui.show('Tüm veriler silindi', { tone: 'info' })
  } catch (e) {
    ui.error(e)
  }
}
</script>

<template>
  <div class="pb-nav pt-safe px-4">
    <header class="flex h-12 items-center">
      <h1 class="text-[22px] font-extrabold">Ayarlar</h1>
    </header>

    <h2 class="eyebrow mt-3 mb-2 px-1">Görünüm</h2>
    <div class="card grid grid-cols-3 gap-1 p-1.5">
      <button
        v-for="t in themes"
        :key="t.id"
        class="press flex flex-col items-center gap-1 rounded-2xl py-3 text-[13px] font-bold"
        :class="theme === t.id ? 'bg-surface-2 text-ink' : 'text-ink-3'"
        @click="ui.setTheme(t.id)"
      >
        <component :is="t.icon" :size="20" />{{ t.label }}
      </button>
    </div>

    <h2 class="eyebrow mt-6 mb-2 px-1">Bütçe ve kategoriler</h2>
    <div class="card divide-y divide-line">
      <form class="flex items-center gap-3 p-4" @submit.prevent="saveBudget">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Wallet :size="19" /></span>
        <div class="min-w-0 flex-1">
          <div class="text-[15px] font-semibold">Aylık harcama bütçesi</div>
          <div class="flex items-center gap-1 text-ink-2">
            <span class="font-bold">₺</span>
            <input v-model="budgetText" inputmode="decimal" enterkeyhint="done" placeholder="Belirlenmedi" class="num h-8 w-full min-w-0 bg-transparent text-[16px] font-bold text-ink outline-none placeholder:font-medium placeholder:text-ink-3" />
          </div>
        </div>
        <button v-if="budgetDirty" class="press rounded-xl bg-accent px-4 py-2 text-[14px] font-bold text-accent-ink">Kaydet</button>
      </form>
      <RouterLink to="/ayarlar/kategoriler" class="press flex items-center gap-3 p-4">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-ink-2"><LayoutGrid :size="19" /></span>
        <div class="flex-1">
          <div class="text-[15px] font-semibold">Kategoriler</div>
          <div class="text-[13px] text-ink-3">{{ categories.filter((c) => !c.archived).length }} kategori · ekle, düzenle, sırala</div>
        </div>
        <ChevronRight :size="18" class="text-ink-3" />
      </RouterLink>
    </div>

    <template v-if="!isStandalone">
      <h2 class="eyebrow mt-6 mb-2 px-1">Uygulama</h2>
      <div class="card p-4">
        <div class="mb-3 flex items-center gap-3">
          <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Smartphone :size="19" /></span>
          <div>
            <div class="text-[15px] font-semibold">Ana ekrana ekle</div>
            <div class="text-[13px] text-ink-3">Tam ekran açılır, internetsiz çalışır</div>
          </div>
        </div>
        <InstallGuide />
      </div>
    </template>

    <h2 class="eyebrow mt-6 mb-2 px-1">Yedekleme</h2>
    <div class="card divide-y divide-line">
      <button class="press flex w-full items-center gap-3 p-4 text-left" :disabled="backup.busy.value" @click="backup.exportJson">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><FileJson :size="19" /></span>
        <div class="flex-1">
          <div class="text-[15px] font-semibold">Yedek al</div>
          <div class="text-[13px] text-ink-3">{{ lastBackupLabel }} · Dosyalar'a, iCloud Drive'a kaydet</div>
        </div>
        <ChevronRight :size="18" class="text-ink-3" />
      </button>
      <div class="p-4">
        <button class="press flex w-full items-center gap-3 text-left" @click="fileInput?.click()">
          <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-ink-2"><FileUp :size="19" /></span>
          <div class="flex-1">
            <div class="text-[15px] font-semibold">Yedekten geri yükle</div>
            <div class="text-[13px] text-ink-3">JSON yedek dosyasını seç</div>
          </div>
          <ChevronRight :size="18" class="text-ink-3" />
        </button>
        <input ref="fileInput" type="file" accept=".json,application/json" class="hidden" @change="onFile" />
        <Transition name="expand">
          <div v-if="pending" class="mt-3 rounded-2xl bg-surface-2 p-3 text-[13px] leading-relaxed text-ink-2">
            <div class="font-bold text-ink">{{ fmtDate(pending.summary.exportedAt) }} tarihli yedek</div>
            {{ pending.summary.transactions }} işlem · {{ pending.summary.categories }} kategori
            <template v-if="pending.summary.firstDate"> · {{ pending.summary.firstDate.split('-').reverse().join('.') }} – {{ pending.summary.lastDate!.split('-').reverse().join('.') }}</template>
            <p class="mt-2">
              Mevcut <b class="text-ink">{{ transactions.length }} işlem</b> ve ayarların bu yedekle <b class="text-ink">değiştirilecek</b>.
            </p>
            <div class="mt-3 flex gap-2">
              <button class="press flex-1 rounded-xl bg-surface py-2.5 font-bold text-ink" @click="pending = null">Vazgeç</button>
              <button class="press flex-1 rounded-xl bg-accent py-2.5 font-bold text-accent-ink" :disabled="backup.busy.value" @click="backup.confirmRestore">Geri yükle</button>
            </div>
          </div>
        </Transition>
      </div>
      <button class="press flex w-full items-center gap-3 p-4 text-left" @click="backup.exportCsv">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-ink-2"><Sheet :size="19" /></span>
        <div class="flex-1">
          <div class="text-[15px] font-semibold">CSV olarak dışa aktar</div>
          <div class="text-[13px] text-ink-3">Excel / Numbers ile açılır</div>
        </div>
        <ChevronRight :size="18" class="text-ink-3" />
      </button>
    </div>

    <h2 class="eyebrow mt-6 mb-2 px-1">Veri ve gizlilik</h2>
    <div class="card divide-y divide-line">
      <div class="flex items-center gap-3 p-4">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-ink-2"><ShieldCheck :size="19" /></span>
        <div class="flex-1 text-[13px] leading-relaxed text-ink-2">
          <div class="text-[15px] font-semibold text-ink">Veriler yalnızca bu cihazda</div>
          Hesap yok, sunucu yok, analitik yok. Hiçbir veri cihaz dışına gönderilmez.
        </div>
      </div>
      <div class="flex items-center gap-3 p-4">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-ink-2"><Database :size="19" /></span>
        <div class="flex-1">
          <div class="text-[15px] font-semibold">Depolama</div>
          <div class="text-[13px] text-ink-3">
            {{ transactions.length }} işlem{{ usage ? ` · ${usage}` : '' }} ·
            {{ persisted ? 'Kalıcı koruma açık' : 'Kalıcı koruma kapalı' }}
          </div>
        </div>
        <button v-if="persisted === false" class="press rounded-xl bg-surface-2 px-3 py-2 text-[13px] font-bold" @click="askPersist">Koru</button>
      </div>
      <div class="p-4">
        <button class="press flex w-full items-center gap-3 text-left" @click="wipeOpen = !wipeOpen">
          <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-danger/10 text-danger"><Trash2 :size="19" /></span>
          <div class="flex-1">
            <div class="text-[15px] font-semibold text-danger">Tüm verileri sil</div>
            <div class="text-[13px] text-ink-3">İşlemler, bütçe ve kategoriler sıfırlanır</div>
          </div>
        </button>
        <Transition name="expand">
          <form v-if="wipeOpen" class="mt-3 rounded-2xl bg-danger/8 p-3" @submit.prevent="wipe">
            <p class="text-[13px] leading-relaxed text-ink-2">
              Bu işlem <b class="text-ink">geri alınamaz</b>. {{ transactions.length }} işlem kalıcı olarak silinecek. Onaylamak için <b class="text-ink">SİL</b> yaz.
            </p>
            <div class="mt-2 flex gap-2">
              <input v-model="wipeText" autocomplete="off" autocapitalize="characters" placeholder="SİL" class="field h-11 py-0" />
              <button
                class="press shrink-0 rounded-xl bg-danger px-4 text-[14px] font-bold text-white disabled:opacity-35"
                :disabled="wipeText.trim().toLocaleUpperCase('tr-TR') !== 'SİL'"
              >
                Sil
              </button>
            </div>
          </form>
        </Transition>
      </div>
    </div>

    <p class="mt-6 text-center text-[12px] text-ink-3">Personal Finance · v0.2</p>
  </div>
</template>
