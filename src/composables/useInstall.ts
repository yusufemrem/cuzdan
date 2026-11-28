import { ref } from 'vue'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const ua = navigator.userAgent
export const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
/** iPhone'da yalnızca Safari ana ekrana ekleyebilir (iOS 16.4 öncesi). */
export const isIOSSafari = isIOS && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
export const isStandalone =
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

/* Android/Chrome: kurulum isteği yakalanır, kendi butonumuzdan gösterilir */
const deferred = ref<BeforeInstallPromptEvent | null>(null)
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferred.value = e as BeforeInstallPromptEvent
})

export function useInstall() {
  async function promptInstall() {
    const e = deferred.value
    if (!e) return false
    await e.prompt()
    deferred.value = null
    return (await e.userChoice).outcome === 'accepted'
  }
  return { isIOS, isIOSSafari, isStandalone, canPrompt: deferred, promptInstall }
}
