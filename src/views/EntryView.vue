<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { X, Trash2, CalendarDays, StickyNote, CreditCard, Plus, Check } from 'lucide-vue-next'
import Keypad from '@/components/Keypad.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useFinance } from '@/stores/finance'
import { useUI } from '@/stores/ui'
import { useSaveTransaction } from '@/composables/useSaveTransaction'
import { updateTransaction } from '@/db/repo'
import { applyKey, displayKeypad, keypadToKurus, kurusToKeypad, type KeypadKey } from '@/lib/money'
import { shortDayLabel, todayISO } from '@/lib/date'
import type { PaymentMethod, Transaction, TxType } from '@/types'

/**
 * Ekleme ve düzenleme ekranı.
 * Temel akış: Tutar (özel tuş takımı, telefon klavyesi açılmaz) → Kategori → Kaydet.
 * Tarih / not / ödeme yöntemi isteğe bağlı ve tek dokunuşla açılır; akışı yavaşlatmaz.
 */
const route = useRoute()
const router = useRouter()
const fin = useFinance()
const ui = useUI()
const { save, remove } = useSaveTransaction()

const editId = computed(() => (route.params.id as string | undefined) ?? null)
const editing = computed<Transaction | undefined>(() =>
  editId.value ? fin.transactions.find((t) => t.id === editId.value) : undefined,
)

const type = ref<TxType>(route.query.type === 'income' ? 'income' : 'expense')
const amountText = ref(route.query.amount ? kurusToKeypad(Number(route.query.amount) || 0) : '')
const categoryId = ref<string | null>((route.query.category as string) || null)
const date = ref(todayISO())
const note = ref('')
const payment = ref<PaymentMethod | undefined>()
const showNote = ref(false)
const showPayment = ref(false)
const busy = ref(false)
const shaking = ref(false)
const popKey = ref(0)

/* Düzenleme modunda formu kayıttan doldur (bir kez) */
let filled = false
watch(
  editing,
  (t) => {
    if (!t || filled) return
    filled = true
    type.value = t.type
    amountText.value = kurusToKeypad(t.amount)
    categoryId.value = t.categoryId
    date.value = t.date
    note.value = t.note ?? ''
    payment.value = t.paymentMethod
    showNote.value = !!t.note
  },
  { immediate: true },
)

const categories = computed(() => {
  const list = fin.rankedCategories(type.value)
  // Düzenlenen kayıt arşivli bir kategorideyse onu da göster
  const cur = categoryId.value ? fin.categoryOf(categoryId.value) : undefined
  if (cur && cur.archived && cur.kind === type.value) list.unshift(cur)
  return list
})

/* Varsayılan kategori: bu türde son kullanılan, yoksa en sık kullanılan */
watch(
  [type, () => fin.ready],
  () => {
    if (editId.value) return
    const cur = categoryId.value ? fin.categoryOf(categoryId.value) : undefined
    if (cur && cur.kind === type.value && !cur.archived) return
    categoryId.value = fin.lastUsed(type.value) ?? categories.value[0]?.id ?? null
  },
  { immediate: true },
)

const amount = computed(() => keypadToKurus(amountText.value))
const display = computed(() => displayKeypad(amountText.value))
const amountSize = computed(() => {
  const n = display.value.length
  return n <= 7 ? 52 : n <= 9 ? 44 : n <= 11 ? 36 : 30
})
const canSave = computed(() => amount.value > 0 && !!categoryId.value)

function onKey(k: KeypadKey) {
  const next = applyKey(amountText.value, k)
  if (next === amountText.value && k !== 'back' && k !== 'clear') return shake()
  amountText.value = next
  popKey.value++
}

function shake() {
  shaking.value = false
  requestAnimationFrame(() => (shaking.value = true))
  navigator.vibrate?.(30)
}

const PAYMENTS: { id: PaymentMethod; label: string }[] = [
  { id: 'cash', label: 'Nakit' },
  { id: 'debit', label: 'Banka kartı' },
  { id: 'credit', label: 'Kredi kartı' },
  { id: 'transfer', label: 'Havale/EFT' },
]
const paymentLabel = computed(() => PAYMENTS.find((p) => p.id === payment.value)?.label)

const noteInput = ref<HTMLInputElement>()
async function toggleNote() {
  showNote.value = !showNote.value || !note.value
  if (showNote.value) {
    await nextTick()
    noteInput.value?.focus()
  }
}

function close() {
  if (window.history.state?.back) router.back()
  else router.replace('/')
}

async function submit() {
  if (busy.value) return
  if (amount.value <= 0) return shake()
  if (!categoryId.value) return ui.show('Bir kategori seç', { tone: 'error' })
  busy.value = true
  const input = {
    type: type.value,
    amount: amount.value,
    categoryId: categoryId.value,
    date: date.value || todayISO(),
    note: note.value,
    paymentMethod: payment.value,
  }
  try {
    if (editId.value) {
      await updateTransaction(editId.value, input)
      ui.show('Değişiklikler kaydedildi')
      close()
    } else if (await save(input)) {
      close()
    }
  } catch (e) {
    ui.error(e)
  } finally {
    busy.value = false
  }
}

/* Silme: ilk dokunuş onay ister (modal yok), ikinci dokunuş siler; ardından "Geri al" */
const confirmDelete = ref(false)
let confirmTimer: ReturnType<typeof setTimeout> | undefined
async function onDelete() {
  if (!editId.value) return
  if (!confirmDelete.value) {
    confirmDelete.value = true
    confirmTimer = setTimeout(() => (confirmDelete.value = false), 3500)
    return
  }
  clearTimeout(confirmTimer)
  if (await remove(editId.value)) close()
}

/* Fiziksel klavye desteği (masaüstünde test ederken) */
function onKeydown(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return
  if (/^\d$/.test(e.key)) onKey(e.key as KeypadKey)
  else if (e.key === ',' || e.key === '.') onKey(',')
  else if (e.key === 'Backspace') onKey('back')
  else if (e.key === 'Enter') submit()
  else if (e.key === 'Escape') close()
  else return
  e.preventDefault()
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  clearTimeout(confirmTimer)
})

const createdLabel = computed(() => {
  const t = editing.value
  if (!t) return ''
  const f = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
  return `Eklendi ${f.format(t.createdAt)}${t.updatedAt - t.createdAt > 1000 ? ` · Düzenlendi ${f.format(t.updatedAt)}` : ''}`
})
const notFound = computed(() => !!editId.value && fin.ready && !editing.value)
</script>

<template>
  <div class="mx-auto flex h-dvh max-w-[480px] flex-col bg-bg pt-safe" style="padding-bottom: max(0.75rem, env(safe-area-inset-bottom))">
    <!-- Üst çubuk -->
    <header class="flex items-center justify-between px-3">
      <button class="press grid size-11 place-items-center rounded-full text-ink-2 active:bg-surface-2" aria-label="Kapat" @click="close">
        <X :size="24" />
      </button>
      <div class="flex rounded-full bg-surface-2 p-1 text-[14px] font-bold" role="tablist">
        <button
          v-for="t in ['expense', 'income'] as const"
          :key="t"
          role="tab"
          :aria-selected="type === t"
          class="press rounded-full px-5 py-1.5 transition-colors"
          :class="type === t ? (t === 'expense' ? 'bg-surface text-expense shadow-card' : 'bg-surface text-income shadow-card') : 'text-ink-3'"
          @click="type = t"
        >
          {{ t === 'expense' ? 'Gider' : 'Gelir' }}
        </button>
      </div>
      <button
        v-if="editId"
        class="press flex h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2 font-bold transition-colors"
        :class="confirmDelete ? 'bg-danger px-3 text-white' : 'text-ink-2 active:bg-surface-2'"
        :aria-label="confirmDelete ? 'Silmeyi onayla' : 'Sil'"
        @click="onDelete"
      >
        <Trash2 :size="20" />
        <span v-if="confirmDelete" class="text-[13px]">Sil?</span>
      </button>
      <span v-else class="size-11" />
    </header>

    <div v-if="notFound" class="flex flex-1 flex-col items-center justify-center gap-3 text-ink-2">
      Bu işlem bulunamadı (silinmiş olabilir).
      <button class="press rounded-xl bg-surface-2 px-4 py-2 font-bold text-ink" @click="close">Geri dön</button>
    </div>

    <template v-else>
      <!-- Tutar -->
      <div class="flex flex-col items-center px-4 pt-4 pb-2" :class="{ shake: shaking }" @animationend="shaking = false">
        <div
          :key="popKey"
          class="num pop flex items-baseline font-extrabold"
          :class="[type === 'income' ? 'text-income' : 'text-ink', amountText ? '' : 'opacity-30']"
          :style="{ fontSize: amountSize + 'px', lineHeight: 1.1 }"
          aria-live="polite"
        >
          <span class="mr-1 text-[0.6em] font-bold text-ink-3">₺</span>{{ display }}
        </div>
        <div v-if="createdLabel" class="mt-1 text-[12px] text-ink-3">{{ createdLabel }}</div>
      </div>

      <!-- İsteğe bağlı alanlar: tek satırlık çipler -->
      <div class="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2">
        <!-- Görünmez tarih alanı çipin üstünü kaplar: dokununca iPhone'un kendi tarih seçicisi açılır -->
        <label class="press relative flex shrink-0 items-center gap-1.5 overflow-hidden rounded-full bg-surface-2 px-3.5 py-2 text-[13px] font-semibold">
          <CalendarDays :size="15" class="text-ink-3" />
          {{ shortDayLabel(date) }}
          <input
            v-model="date"
            type="date"
            :max="todayISO()"
            class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Tarih"
            @change="!date && (date = todayISO())"
            @blur="!date && (date = todayISO())"
          />
        </label>
        <button
          class="press flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold"
          :class="note ? 'bg-accent-soft text-ink' : 'bg-surface-2'"
          @click="toggleNote"
        >
          <StickyNote :size="15" class="text-ink-3" />
          <span class="max-w-[9rem] truncate">{{ note || 'Not' }}</span>
        </button>
        <button
          class="press flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold"
          :class="payment ? 'bg-accent-soft text-ink' : 'bg-surface-2'"
          @click="showPayment = !showPayment"
        >
          <CreditCard :size="15" class="text-ink-3" />
          {{ paymentLabel ?? 'Ödeme' }}
        </button>
      </div>

      <Transition name="expand">
        <div v-if="showNote" class="px-4 pb-2">
          <input
            ref="noteInput"
            v-model="note"
            maxlength="200"
            enterkeyhint="done"
            placeholder="Açıklama (ör. Migros alışverişi)"
            class="field text-[16px]"
            @keydown.enter="($event.target as HTMLInputElement).blur()"
          />
        </div>
      </Transition>
      <Transition name="expand">
        <div v-if="showPayment" class="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2">
          <button
            v-for="p in PAYMENTS"
            :key="p.id"
            class="press flex shrink-0 items-center gap-1 rounded-full border px-3.5 py-2 text-[13px] font-semibold"
            :class="payment === p.id ? 'border-accent bg-accent-soft' : 'border-line'"
            @click="payment = payment === p.id ? undefined : p.id; showPayment = false"
          >
            <Check v-if="payment === p.id" :size="14" />{{ p.label }}
          </button>
        </div>
      </Transition>

      <!-- Kategoriler: en sık kullanılan önce -->
      <div class="min-h-0 flex-1 overflow-y-auto px-3 pt-1">
        <div class="grid grid-cols-4 gap-1.5 pb-2">
          <button
            v-for="c in categories"
            :key="c.id"
            class="press flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[12px] font-semibold"
            :class="c.id === categoryId ? 'bg-surface text-ink shadow-card ring-2' : 'text-ink-2'"
            :style="c.id === categoryId ? { '--tw-ring-color': c.color } : undefined"
            :aria-pressed="c.id === categoryId"
            @click="categoryId = c.id"
          >
            <span
              class="grid size-10 place-items-center rounded-xl"
              :style="{ color: c.color, backgroundColor: `color-mix(in srgb, ${c.color} 16%, transparent)` }"
            >
              <AppIcon :name="c.icon" :size="20" />
            </span>
            <span class="max-w-full truncate">{{ c.name }}</span>
          </button>
          <RouterLink
            to="/ayarlar/kategoriler"
            class="press flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[12px] font-semibold text-ink-3"
          >
            <span class="grid size-10 place-items-center rounded-xl border border-dashed border-ink-3/50"><Plus :size="18" /></span>
            Düzenle
          </RouterLink>
        </div>
      </div>

      <!-- Tuş takımı + Kaydet: başparmak bölgesinde -->
      <div class="border-t border-line px-3 pt-2">
        <Keypad @key="onKey" />
        <button
          class="press mt-2 h-14 w-full rounded-2xl text-[16px] font-extrabold transition-opacity"
          :class="[
            type === 'income' ? 'bg-income text-accent-ink' : 'bg-accent text-accent-ink',
            canSave ? '' : 'opacity-40',
          ]"
          :disabled="busy"
          @click="submit"
        >
          {{ editId ? 'Değişiklikleri kaydet' : type === 'income' ? 'Geliri kaydet' : 'Kaydet' }}
        </button>
      </div>
    </template>
  </div>
</template>
