import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Toast {
  id: number
  message: string
  tone: 'success' | 'error' | 'info'
  action?: { label: string; run: () => void | Promise<void> }
}

export type ThemePref = 'system' | 'light' | 'dark'

export const useUI = defineStore('ui', () => {
  const toast = ref<Toast | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined
  let seq = 0

  function show(message: string, opts: Partial<Omit<Toast, 'id' | 'message'>> & { duration?: number } = {}) {
    clearTimeout(timer)
    toast.value = { id: ++seq, message, tone: opts.tone ?? 'success', action: opts.action }
    timer = setTimeout(() => (toast.value = null), opts.duration ?? (opts.action ? 5000 : 2200))
  }
  function dismiss() {
    clearTimeout(timer)
    toast.value = null
  }
  function error(e: unknown) {
    const msg = e instanceof Error && e.name === 'ValidationError' ? e.message : e instanceof Error ? e.message : String(e)
    show(msg || 'Bir şeyler ters gitti.', { tone: 'error', duration: 4000 })
  }

  /* Tema: yalnızca görünüm tercihi olduğu için localStorage'da (ilk boyamada okunabilsin diye) */
  const theme = ref<ThemePref>(read())
  function read(): ThemePref {
    try {
      const v = localStorage.getItem('pf.theme')
      return v === 'light' || v === 'dark' ? v : 'system'
    } catch {
      return 'system'
    }
  }
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  function apply() {
    const dark = theme.value === 'dark' || (theme.value === 'system' && media.matches)
    document.documentElement.classList.toggle('dark', dark)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0f14' : '#f4f5f1')
  }
  function setTheme(t: ThemePref) {
    theme.value = t
    try {
      localStorage.setItem('pf.theme', t)
    } catch {
      /* gizli mod vb. */
    }
    apply()
  }
  media.addEventListener('change', apply)
  apply()

  return { toast, show, dismiss, error, theme, setTheme }
})
