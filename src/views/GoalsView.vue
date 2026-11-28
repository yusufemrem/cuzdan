<script setup lang="ts">
import { Target, Car, House, TreePalm, ShieldCheck, Laptop } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useFinance } from '@/stores/finance'
import { formatMoney } from '@/lib/money'

/** Birikim hedefleri Aşama 3'te gelecek; şimdilik gerçek birikim durumunu ve planı gösterir. */
const { totalSavings } = storeToRefs(useFinance())
const examples = [
  { icon: ShieldCheck, label: 'Acil durum fonu' },
  { icon: TreePalm, label: 'Tatil' },
  { icon: Car, label: 'Araba' },
  { icon: House, label: 'Ev' },
  { icon: Laptop, label: 'Elektronik' },
]
</script>

<template>
  <div class="pb-nav pt-safe px-4">
    <header class="flex h-12 items-center">
      <h1 class="text-[22px] font-extrabold">Hedefler</h1>
    </header>

    <section class="mt-2 rounded-[1.6rem] bg-hero p-5 text-hero-ink shadow-card">
      <div class="text-[13px] font-semibold text-hero-ink-2">Şu ana kadarki birikimin</div>
      <div class="num mt-1 text-[34px] font-extrabold">{{ formatMoney(totalSavings) }}</div>
      <div class="mt-1 text-[12.5px] text-hero-ink-2">Tüm gelirlerin − tüm giderlerin</div>
    </section>

    <section class="card mt-3 p-5 text-center">
      <div class="mx-auto grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent"><Target :size="26" /></div>
      <h2 class="mt-4 text-[17px] font-bold">Birikim hedefleri sıradaki adım</h2>
      <p class="mx-auto mt-1.5 max-w-[300px] text-[14px] leading-relaxed text-ink-2">
        Hedef adı, tutarı ve tarihiyle hedef oluşturup birikim ekleyip çıkarabileceksin. İlerleme ve kalan tutar otomatik hesaplanacak.
      </p>
      <div class="mt-5 flex flex-wrap justify-center gap-2">
        <span v-for="e in examples" :key="e.label" class="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-[13px] font-semibold text-ink-2">
          <component :is="e.icon" :size="14" /> {{ e.label }}
        </span>
      </div>
    </section>
  </div>
</template>
