import { addTransaction, deleteTransaction, restoreTransaction, type TxInput } from '@/db/repo'
import { formatMoney } from '@/lib/money'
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
      ui.show(`${formatMoney(tx.amount)} · ${name} eklendi`, {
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
