<script setup lang="ts">
import { Share, SquarePlus, Download } from 'lucide-vue-next'
import { useInstall } from '@/composables/useInstall'
import { useUI } from '@/stores/ui'

/** Ana ekrana ekleme rehberi. iPhone'da adımları gösterir, Android'de doğrudan kurar. */
const { isIOS, isIOSSafari, canPrompt, promptInstall } = useInstall()
const ui = useUI()
async function install() {
  if (await promptInstall()) ui.show('Uygulama yüklendi')
}
</script>

<template>
  <div class="text-[13.5px] leading-relaxed text-ink-2">
    <template v-if="isIOS">
      <p v-if="!isIOSSafari" class="mb-2 rounded-xl bg-warn/12 px-3 py-2 font-semibold text-ink">
        Bu sayfayı <b>Safari</b>'de aç; ana ekrana ekleme en sorunsuz orada çalışır.
      </p>
      <ol class="space-y-2">
        <li class="flex items-center gap-2.5">
          <span class="grid size-7 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink"><Share :size="15" /></span>
          <span>Alttaki <b class="text-ink">Paylaş</b> düğmesine dokun</span>
        </li>
        <li class="flex items-center gap-2.5">
          <span class="grid size-7 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink"><SquarePlus :size="15" /></span>
          <span>Listeyi kaydırıp <b class="text-ink">Ana Ekrana Ekle</b>'yi seç</span>
        </li>
        <li class="flex items-center gap-2.5">
          <span class="grid size-7 shrink-0 place-items-center rounded-lg bg-surface-2 text-[12px] font-extrabold text-ink">✓</span>
          <span>Sağ üstte <b class="text-ink">Ekle</b>'ye dokun</span>
        </li>
      </ol>
      <p class="mt-3 text-[12.5px] text-ink-3">
        iPhone, ana ekran uygulamasının verilerini Safari'den ayrı tutar. Kayıtlarını ana ekrandaki <b>Cüzdan</b> ikonundan gir.
        Safari'de kayıt girdiysen önce buradan yedek al, sonra uygulamada geri yükle.
      </p>
    </template>
    <template v-else>
      <button
        v-if="canPrompt"
        class="press flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-[14px] font-bold text-accent-ink"
        @click="install"
      >
        <Download :size="17" /> Uygulamayı yükle
      </button>
      <p v-else>Tarayıcı menüsünden <b class="text-ink">Uygulamayı yükle</b> ya da <b class="text-ink">Ana ekrana ekle</b>'yi seç.</p>
    </template>
  </div>
</template>
