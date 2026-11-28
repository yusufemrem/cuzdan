import type { Category, TxType } from '@/types'

type Seed = [id: string, name: string, icon: string, color: string]

const expense: Seed[] = [
  ['market', 'Market', 'cart', '#5ec5a0'],
  ['kahve', 'Kahve', 'coffee', '#c49a6c'],
  ['yemek', 'Yemek', 'utensils', '#f28b6b'],
  ['ulasim', 'Ulaşım', 'bus', '#6aa8f0'],
  ['akaryakit', 'Akaryakıt', 'fuel', '#e8a84c'],
  ['kira', 'Kira', 'house', '#9b8cf2'],
  ['faturalar', 'Faturalar', 'receipt', '#e8c547'],
  ['alisveris', 'Alışveriş', 'bag', '#ef7fa8'],
  ['saglik', 'Sağlık', 'heart', '#ef6b6b'],
  ['eglence', 'Eğlence', 'ticket', '#c07ef0'],
  ['abonelikler', 'Abonelikler', 'repeat', '#56c2d6'],
  ['bakim', 'Kişisel bakım', 'sparkles', '#e79ad6'],
  ['tatil', 'Tatil', 'palm', '#4fc4b0'],
  ['diger', 'Diğer', 'more', '#9aa4b2'],
]

const income: Seed[] = [
  ['maas', 'Maaş', 'wallet', '#5ec5a0'],
  ['ek-gelir', 'Ek gelir', 'briefcase', '#6aa8f0'],
  ['prim', 'Prim / bonus', 'gift', '#e8a84c'],
  ['iade', 'İade', 'undo', '#9b8cf2'],
  ['gelir-diger', 'Diğer', 'more', '#9aa4b2'],
]

function build(list: Seed[], kind: TxType): Category[] {
  return list.map(([id, name, icon, color], order) => ({
    id, kind, name, icon, color, order, archived: 0, createdAt: 0,
  }))
}

export const DEFAULT_CATEGORIES: Category[] = [...build(expense, 'expense'), ...build(income, 'income')]
