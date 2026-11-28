import { ref, shallowRef } from 'vue'
import { buildBackup, backupFileName, parseBackup, type BackupFile, type BackupSummary } from '@/lib/backup'
import { buildCsv } from '@/lib/csv'
import { deliverFile } from '@/lib/share'
import { replaceAllData, setMeta } from '@/db/repo'
import { useFinance } from '@/stores/finance'
import { useUI } from '@/stores/ui'

/** Yedek al / geri yükle / CSV. Ayarlar ve ana sayfadaki hatırlatma aynı akışı kullanır. */
export function useBackup() {
  const fin = useFinance()
  const ui = useUI()
  const busy = ref(false)

  /** Veriler zaten bellekte: dosya dokunuşla aynı anda hazırlanır, iPhone paylaş menüsü engellenmez. */
  async function exportJson() {
    if (busy.value) return
    busy.value = true
    try {
      const now = new Date()
      const file = buildBackup({ transactions: fin.transactions, categories: fin.categories, meta: fin.meta }, now)
      const res = await deliverFile(backupFileName(now), JSON.stringify(file), 'application/json')
      if (res === 'cancelled') return
      await setMeta('lastBackupAt', now.getTime())
      ui.show(res === 'shared' ? 'Yedek hazır' : 'Yedek indirildi')
    } catch (e) {
      ui.error(e)
    } finally {
      busy.value = false
    }
  }

  async function exportCsv() {
    try {
      const csv = buildCsv(fin.transactions, fin.categoryOf)
      const d = new Date()
      const name = `cuzdan-islemler-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.csv`
      const res = await deliverFile(name, csv, 'text/csv')
      if (res !== 'cancelled') ui.show(`${fin.transactions.length} işlem dışa aktarıldı`)
    } catch (e) {
      ui.error(e)
    }
  }

  /* Geri yükleme iki adımlı: önce dosya okunup doğrulanır ve özeti gösterilir, sonra onayla yüklenir */
  const pending = shallowRef<{ backup: BackupFile; summary: BackupSummary } | null>(null) // shallow: IndexedDB Vue proxy'lerini kaydedemez

  async function readFile(file: File) {
    if (file.size > 50 * 1024 * 1024) return ui.show('Dosya çok büyük', { tone: 'error' })
    const res = parseBackup(await file.text())
    if (!res.ok) {
      pending.value = null
      return ui.show(res.error, { tone: 'error', duration: 5000 })
    }
    pending.value = { backup: res.backup, summary: res.summary }
  }

  async function confirmRestore() {
    if (!pending.value || busy.value) return
    busy.value = true
    // Yanlışlıkla geri yüklemeye karşı: mevcut veriler bellekte saklanır, "Geri al" ile döner
    const snapshot = { transactions: [...fin.transactions], categories: [...fin.categories], meta: [...fin.meta] }
    try {
      await replaceAllData(pending.value.backup.data)
      const n = pending.value.summary.transactions
      pending.value = null
      ui.show(`Yedek geri yüklendi · ${n} işlem`, {
        duration: 8000,
        action: { label: 'Geri al', run: () => replaceAllData(snapshot) },
      })
    } catch (e) {
      ui.error(new Error('Geri yükleme başarısız; mevcut verilerin değişmedi.'))
      console.error(e)
    } finally {
      busy.value = false
    }
  }

  return { busy, exportJson, exportCsv, pending, readFile, confirmRestore }
}
