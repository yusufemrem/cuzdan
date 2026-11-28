<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronLeft, ArrowUp, ArrowDown, Plus, Trash2, RotateCcw } from 'lucide-vue-next'
import CategoryBadge from '@/components/CategoryBadge.vue'
import CategoryStylePicker from '@/components/CategoryStylePicker.vue'
import { COLOR_CHOICES } from '@/components/AppIcon.vue'
import { useFinance } from '@/stores/finance'
import { useUI } from '@/stores/ui'
import { addCategory, removeCategory, reorderCategories, unarchiveCategory, updateCategory } from '@/db/repo'
import type { Category, TxType } from '@/types'

const fin = useFinance()
const ui = useUI()
const router = useRouter()

const kind = ref<TxType>('expense')
const list = computed(() => fin.activeCategories(kind.value))
const archived = computed(() => fin.categories.filter((c) => c.kind === kind.value && c.archived))

/* Satır içi düzenleyici: 'new' ya da kategori id */
const openId = ref<string | null>(null)
const draft = ref({ name: '', icon: 'more', color: COLOR_CHOICES[0] })
const nameInput = ref<HTMLInputElement[]>()
const confirmDel = ref(false)

async function open(c: Category | null) {
  confirmDel.value = false
  if (c && openId.value === c.id) return (openId.value = null)
  openId.value = c?.id ?? 'new'
  draft.value = c ? { name: c.name, icon: c.icon, color: c.color } : { name: '', icon: 'more', color: COLOR_CHOICES[list.value.length % COLOR_CHOICES.length] }
  if (!c) {
    await nextTick()
    nameInput.value?.[0]?.focus()
  }
}

async function saveDraft() {
  try {
    if (openId.value === 'new') {
      await addCategory({ kind: kind.value, ...draft.value })
      ui.show(`${draft.value.name.trim()} eklendi`)
    } else if (openId.value) {
      await updateCategory(openId.value, { ...draft.value })
      ui.show('Kategori güncellendi')
    }
    openId.value = null
  } catch (e) {
    ui.error(e)
  }
}

async function del(c: Category) {
  if (!confirmDel.value) return (confirmDel.value = true)
  try {
    const r = await removeCategory(c.id)
    openId.value = null
    ui.show(r === 'archived' ? `${c.name} arşivlendi (geçmiş işlemler korunuyor)` : `${c.name} silindi`, { tone: 'info', duration: 3500 })
  } catch (e) {
    ui.error(e)
  }
}

async function move(i: number, dir: -1 | 1) {
  const ids = list.value.map((c) => c.id)
  const j = i + dir
  if (j < 0 || j >= ids.length) return
  ;[ids[i], ids[j]] = [ids[j], ids[i]]
  try {
    await reorderCategories(ids)
  } catch (e) {
    ui.error(e)
  }
}

function back() {
  if (window.history.state?.back) router.back()
  else router.replace('/ayarlar')
}
</script>

<template>
  <div class="pb-nav pt-safe px-4">
    <header class="flex h-12 items-center gap-1">
      <button class="press -ml-2 grid size-10 place-items-center rounded-full text-ink-2" aria-label="Geri" @click="back"><ChevronLeft :size="24" /></button>
      <h1 class="text-[20px] font-extrabold">Kategoriler</h1>
    </header>

    <div class="mt-2 flex rounded-full bg-surface-2 p-1 text-[14px] font-bold">
      <button
        v-for="k in ['expense', 'income'] as const"
        :key="k"
        class="press flex-1 rounded-full py-2"
        :class="kind === k ? 'bg-surface shadow-card' : 'text-ink-3'"
        @click="kind = k; openId = null"
      >
        {{ k === 'expense' ? 'Gider' : 'Gelir' }}
      </button>
    </div>
    <p class="mt-3 px-1 text-[12.5px] text-ink-3">Ekleme ekranında kategoriler kullanım sıklığına göre sıralanır; eşitlikte buradaki sıra geçerlidir.</p>

    <div class="card mt-3 divide-y divide-line">
      <div v-for="(c, i) in list" :key="c.id">
        <div class="flex items-center gap-3 py-2.5 pr-2 pl-3">
          <button class="press flex min-w-0 flex-1 items-center gap-3 text-left" @click="open(c)">
            <CategoryBadge :icon="openId === c.id ? draft.icon : c.icon" :color="openId === c.id ? draft.color : c.color" />
            <span class="truncate text-[15px] font-semibold">{{ c.name }}</span>
          </button>
          <button class="press grid size-9 place-items-center rounded-xl text-ink-3 disabled:opacity-20" :disabled="i === 0" :aria-label="`${c.name} yukarı`" @click="move(i, -1)">
            <ArrowUp :size="18" />
          </button>
          <button class="press grid size-9 place-items-center rounded-xl text-ink-3 disabled:opacity-20" :disabled="i === list.length - 1" :aria-label="`${c.name} aşağı`" @click="move(i, 1)">
            <ArrowDown :size="18" />
          </button>
        </div>
        <Transition name="expand">
          <form v-if="openId === c.id" class="space-y-3 px-3 pb-4" @submit.prevent="saveDraft">
            <input ref="nameInput" v-model="draft.name" maxlength="32" placeholder="Kategori adı" class="field" />
            <CategoryStylePicker v-model:icon="draft.icon" v-model:color="draft.color" />
            <div class="flex gap-2">
              <button type="button" class="press flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-[14px] font-bold" :class="confirmDel ? 'bg-danger text-white' : 'bg-danger/10 text-danger'" @click="del(c)">
                <Trash2 :size="16" />{{ confirmDel ? 'Emin misin?' : 'Sil' }}
              </button>
              <button class="press flex-1 rounded-xl bg-accent py-2.5 text-[14px] font-bold text-accent-ink">Kaydet</button>
            </div>
          </form>
        </Transition>
      </div>

      <!-- Yeni kategori -->
      <div>
        <button class="press flex w-full items-center gap-3 px-3 py-3 text-[15px] font-bold text-accent" @click="open(null)">
          <span class="grid size-10 place-items-center rounded-xl border border-dashed border-accent/50"><Plus :size="18" /></span>
          Yeni kategori
        </button>
        <Transition name="expand">
          <form v-if="openId === 'new'" class="space-y-3 px-3 pb-4" @submit.prevent="saveDraft">
            <div class="flex items-center gap-3">
              <CategoryBadge :icon="draft.icon" :color="draft.color" />
              <input ref="nameInput" v-model="draft.name" maxlength="32" placeholder="Kategori adı" class="field" />
            </div>
            <CategoryStylePicker v-model:icon="draft.icon" v-model:color="draft.color" />
            <button class="press w-full rounded-xl bg-accent py-2.5 text-[14px] font-bold text-accent-ink disabled:opacity-40" :disabled="!draft.name.trim()">Ekle</button>
          </form>
        </Transition>
      </div>
    </div>

    <template v-if="archived.length">
      <h2 class="eyebrow mt-6 mb-2 px-1">Arşivlenmiş</h2>
      <div class="card divide-y divide-line">
        <div v-for="c in archived" :key="c.id" class="flex items-center gap-3 px-3 py-2.5 opacity-70">
          <CategoryBadge :icon="c.icon" :color="c.color" size="sm" />
          <span class="flex-1 truncate text-[14px] font-semibold">{{ c.name }}</span>
          <button class="press flex items-center gap-1 rounded-xl bg-surface-2 px-3 py-1.5 text-[13px] font-bold" @click="unarchiveCategory(c.id)">
            <RotateCcw :size="14" /> Geri getir
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
