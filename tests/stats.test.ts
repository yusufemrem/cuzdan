import { describe, expect, it } from 'vitest'
import { budgetState, categoryTotals, percentChange, rankCategories, summarizeMonth } from '@/lib/stats'
import type { Category, Transaction } from '@/types'

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(),
  type: 'expense',
  amount: 100_00,
  categoryId: 'market',
  date: '2026-11-10',
  createdAt: 0,
  updatedAt: 0,
  ...p,
})

const data: Transaction[] = [
  tx({ type: 'income', amount: 45_000_00, categoryId: 'maas', date: '2026-11-01' }),
  tx({ amount: 350_00, date: '2026-11-02' }),
  tx({ amount: 650_00, categoryId: 'yemek', date: '2026-11-20' }),
  tx({ amount: 1_000_00, date: '2026-10-05' }),
]

describe('summarizeMonth', () => {
  it('bu ay: bugüne kadarki günlere böler', () => {
    const s = summarizeMonth(data, '2026-11', 25_000_00, '2026-11-20')
    expect(s.income).toBe(45_000_00)
    expect(s.expense).toBe(1_000_00)
    expect(s.budgetLeft).toBe(24_000_00)
    expect(s.dailyAverage).toBe(50_00)
    expect(s.budgetUsedRatio).toBeCloseTo(0.04)
  })
  it('geçmiş ay: ayın tamamına böler', () => {
    const s = summarizeMonth(data, '2026-10', null, '2026-11-20')
    expect(s.dailyAverage).toBe(Math.round(1_000_00 / 31))
    expect(s.budgetLeft).toBeNull()
  })
  it('gelecek ay: ortalama 0', () => {
    expect(summarizeMonth(data, '2026-12', null, '2026-11-20').dailyAverage).toBe(0)
  })
})

describe('diğer', () => {
  it('kategori payları', () => {
    const t = categoryTotals(data.filter((d) => d.date.startsWith('2026-11')))
    expect(t[0]).toMatchObject({ categoryId: 'yemek', total: 650_00 })
    expect(t[0].share + t[1].share).toBeCloseTo(1)
  })
  it('yüzde değişim, önceki 0 ise null', () => {
    expect(percentChange(118, 100)).toBeCloseTo(0.18)
    expect(percentChange(5, 0)).toBeNull()
  })
  it('bütçe durumu', () => {
    expect(budgetState(null)).toBe('none')
    expect(budgetState(0.5)).toBe('ok')
    expect(budgetState(0.85)).toBe('warn')
    expect(budgetState(1.01)).toBe('over')
  })
  it('sıklık sıralaması', () => {
    const cat = (id: string, order: number): Category => ({
      id, kind: 'expense', name: id, icon: 'x', color: '#000', order, archived: 0, createdAt: 0,
    })
    const ranked = rankCategories([cat('market', 0), cat('yemek', 1), cat('kahve', 2)],
      [tx({ categoryId: 'kahve' }), tx({ categoryId: 'kahve' }), tx({ categoryId: 'yemek' })], 'expense', '2026-11-20')
    expect(ranked.map((c) => c.id)).toEqual(['kahve', 'yemek', 'market'])
  })
})
