import { addTransaction, deleteTransaction, restoreTransaction, type TxInput } from '@/db/repo'
import { formatMoney } from '@/lib/money'
import { monthKeyOf } from '@/lib/date'
import type { Transaction } from '@/types'
import { useFinance } from '@/stores/finance'
import { useUI } from '@/stores/ui'

/** Kaydet + anında geri bildirim + "Geri al". Hızlı kart ve ekleme ekranı aynı akışı kullanır. */
export function useSaveTransaction() {
  const ui = useUI()
  const fin = useFinance()

  async function save(input: TxInput): Promise<boolean> {
    try {
      const tx = await addTransaction(input)
      navigator.vibrate?.(12)
      const name = fin.categoryOf(tx.categoryId)?.name ?? ''
      const limitNote = limitInfo(tx)
      ui.show(`${formatMoney(tx.amount)} · ${name} eklendi${limitNote.text}`, {
        tone: limitNote.over ? 'error' : 'success',
        duration: limitNote.text ? 6000 : undefined,
        action: {
          label: 'Geri al',
          run: async () => {
            await deleteTransaction(tx.id)
            ui.show('Geri alındı', { tone: 'info' })
          },
        },
      })
      return true
    } catch (e) {
      ui.error(e)
      return false
    }
  }

  /** Kayıttan hemen sonra: bu kategorinin bu ayki limitine göre kalan/aşılan tutar */
  function limitInfo(tx: Transaction): { text: string; over: boolean } {
    if (tx.type !== 'expense') return { text: '', over: false }
    const limit = fin.budgetOf(tx.categoryId)
    if (!limit) return { text: '', over: false }
    const month = monthKeyOf(tx.date)
    let spent = tx.amount
    for (const t of fin.transactions)
      if (t.id !== tx.id && t.type === 'expense' && t.categoryId === tx.categoryId && monthKeyOf(t.date) === month) spent += t.amount
    const left = limit - spent
    return left >= 0
      ? { text: ` · ${formatMoney(left)} kaldı`, over: false }
      : { text: ` · limit ${formatMoney(-left)} aşıldı`, over: true }
  }

  async function remove(id: string): Promise<boolean> {
    try {
      const t = await deleteTransaction(id)
      if (!t) return false
      ui.show('İşlem silindi', {
        tone: 'info',
        action: { label: 'Geri al', run: () => restoreTransaction(t) },
      })
      return true
    } catch (e) {
      ui.error(e)
      return false
    }
  }

  return { save, remove }
}
