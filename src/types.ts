/** Tutarlar her yerde kuruş cinsinden tamsayı olarak tutulur (kayan nokta hatası olmasın). */
export type Kurus = number

export type TxType = 'expense' | 'income'

export type PaymentMethod = 'cash' | 'debit' | 'credit' | 'transfer'

export interface Transaction {
  id: string
  type: TxType
  amount: Kurus
  categoryId: string
  /** Yerel tarih, YYYY-MM-DD */
  date: string
  note?: string
  paymentMethod?: PaymentMethod
  /** Aşama 3: tekrarlayan işlemden üretildiyse kaynağı (mükerrer kayıt kontrolü için) */
  recurringId?: string
  createdAt: number
  updatedAt: number
}

export interface Category {
  id: string
  kind: TxType
  name: string
  /** AppIcon içindeki ikon anahtarı */
  icon: string
  /** Hex renk */
  color: string
  order: number
  /** İşlemi olan kategori silinince arşivlenir; geçmiş kayıtlar bozulmaz. 0 | 1 (IndexedDB index'lenebilsin diye) */
  archived: 0 | 1
  createdAt: number
}

export interface MetaEntry<T = unknown> {
  key: string
  value: T
}

export interface MonthSummary {
  income: Kurus
  expense: Kurus
  net: Kurus
  /** Bütçe tanımlıysa kalan, değilse null */
  budgetLeft: Kurus | null
  /** 0..∞ ; bütçe yoksa null */
  budgetUsedRatio: number | null
  dailyAverage: Kurus
  daysCounted: number
}

export interface CategoryTotal {
  categoryId: string
  total: Kurus
  count: number
  share: number
}

/** Kategori bazlı aylık limit (her ay için aynı) */
export interface CategoryBudget {
  categoryId: string
  amount: Kurus
}

export interface Goal {
  id: string
  name: string
  icon: string
  color: string
  target: Kurus
  /** İsteğe bağlı hedef tarih, YYYY-MM-DD */
  targetDate?: string
  order: number
  createdAt: number
}

/** Hedefe para ekleme (+) ya da hedeften çekme (−). Hedefteki tutar bunların toplamıdır. */
export interface GoalMove {
  id: string
  goalId: string
  amount: Kurus
  date: string
  note?: string
  createdAt: number
}
