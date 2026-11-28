/** Tüm tarihler yerel saat diliminde YYYY-MM-DD metni olarak tutulur. */

const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** "2026-11" */
export type MonthKey = string

export function monthKeyOf(isoDate: string): MonthKey {
  return isoDate.slice(0, 7)
}

export function currentMonthKey(): MonthKey {
  return monthKeyOf(todayISO())
}

export function shiftMonth(key: MonthKey, delta: number): MonthKey {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function daysInMonth(key: MonthKey): number {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

/**
 * Ortalama için sayılacak gün: geçmiş ay → ayın tamamı, bu ay → bugüne kadar, gelecek ay → 0.
 */
export function elapsedDaysInMonth(key: MonthKey, today = todayISO()): number {
  const cur = monthKeyOf(today)
  if (key < cur) return daysInMonth(key)
  if (key > cur) return 0
  return Number(today.slice(8, 10))
}

const monthFmt = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' })
const monthShortFmt = new Intl.DateTimeFormat('tr-TR', { month: 'long' })
const dayFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })
const dayShortFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' })

export function formatMonth(key: MonthKey, withYear = true): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1, 1)
  const s = withYear ? monthFmt.format(d) : monthShortFmt.format(d)
  return s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1)
}

export function relativeDayLabel(iso: string, today = todayISO()): string {
  if (iso === today) return 'Bugün'
  const y = parseISODate(today)
  y.setDate(y.getDate() - 1)
  if (iso === toISODate(y)) return 'Dün'
  return dayFmt.format(parseISODate(iso))
}

export function shortDayLabel(iso: string, today = todayISO()): string {
  if (iso === today) return 'Bugün'
  const y = parseISODate(today)
  y.setDate(y.getDate() - 1)
  if (iso === toISODate(y)) return 'Dün'
  return dayShortFmt.format(parseISODate(iso))
}
