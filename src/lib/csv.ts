import type { Category, Transaction } from '@/types'

const PAY: Record<string, string> = { cash: 'Nakit', debit: 'Banka kartı', credit: 'Kredi kartı', transfer: 'Havale/EFT' }

/** Excel/Numbers'ın Türkçe ayarlarıyla doğrudan açılır: ';' ayraç, virgüllü ondalık, UTF-8 BOM. */
export function buildCsv(txs: Transaction[], categoryOf: (id: string) => Category | undefined): string {
  const cell = (v: string) => {
    let s = v
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s // formül enjeksiyonunu önle
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const rows = [['Tarih', 'Tür', 'Kategori', 'Tutar', 'Açıklama', 'Ödeme yöntemi']]
  const sorted = [...txs].sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1))
  for (const t of sorted) {
    const [y, m, d] = t.date.split('-')
    rows.push([
      `${d}.${m}.${y}`,
      t.type === 'income' ? 'Gelir' : 'Gider',
      categoryOf(t.categoryId)?.name ?? '',
      (t.amount / 100).toFixed(2).replace('.', ','),
      t.note ?? '',
      t.paymentMethod ? PAY[t.paymentMethod] : '',
    ])
  }
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n'
}
