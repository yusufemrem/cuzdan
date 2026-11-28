import type { Kurus } from '@/types'

export const MAX_AMOUNT: Kurus = 999_999_999_99 // 999 milyon ₺

const tryFmt = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const tryFmt2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 125050 → "1.250,5" ; kuruş varsa en fazla 2 hane gösterir. */
export function formatNumber(k: Kurus, opts: { fixed?: boolean } = {}): string {
  const v = k / 100
  return (opts.fixed ? tryFmt2 : tryFmt).format(v)
}

/** 125050 → "₺1.250,5" ; sign: '+'/'-' öneki */
export function formatMoney(k: Kurus, opts: { sign?: boolean; fixed?: boolean } = {}): string {
  const abs = Math.abs(k)
  const body = '₺' + formatNumber(abs, opts)
  if (k < 0) return '−' + body
  if (opts.sign && k > 0) return '+' + body
  return body
}

/** Kısa gösterim: 12.500 → ₺12,5B ; büyük kartlar dışında kullanılır. */
export function formatCompact(k: Kurus): string {
  const v = Math.abs(k) / 100
  const s = k < 0 ? '−' : ''
  if (v >= 1_000_000) return `${s}₺${(v / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}M`
  if (v >= 10_000) return `${s}₺${(v / 1_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}B`
  return s + '₺' + tryFmt.format(Math.round(v))
}

/**
 * Serbest metni kuruşa çevirir. Türkçe ("1.250,50") ve nokta ondalıklı ("1250.5") girişleri anlar.
 * Geçersizse null döner.
 */
export function parseAmount(input: string): Kurus | null {
  let s = input.trim().replace(/[₺\s]/g, '').replace(/tl$/i, '')
  if (!s) return null
  if (!/^[\d.,]+$/.test(s)) return null
  if (s.includes(',')) {
    // virgül ondalık, noktalar binlik
    if (s.indexOf(',') !== s.lastIndexOf(',')) return null
    s = s.replace(/\./g, '').replace(',', '.')
  } else {
    const dots = s.split('.').length - 1
    if (dots === 1) {
      const [, dec] = s.split('.')
      // "1.250" binlik ayraç; "12.5" / "12.50" ondalık
      if (dec.length === 3) s = s.replace('.', '')
    } else if (dots > 1) {
      s = s.replace(/\./g, '')
    }
  }
  if (s.endsWith('.')) s = s.slice(0, -1)
  const [intPart, decPart = ''] = s.split('.')
  if (decPart.length > 2) return null
  const k = Number(intPart || '0') * 100 + Number((decPart + '00').slice(0, 2))
  if (!Number.isFinite(k) || k > MAX_AMOUNT) return null
  return k
}

/* ---------- Özel tuş takımı için tutar durumu ---------- */

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'back' | 'clear'

/** Tuş takımı metni: yalnızca rakam ve en fazla bir virgül, en fazla 2 ondalık, 9 tam hane. */
export function applyKey(current: string, key: KeypadKey): string {
  if (key === 'clear') return ''
  if (key === 'back') return current.slice(0, -1)
  const [int, dec] = current.split(',')
  if (key === ',') {
    if (current.includes(',')) return current
    return (current || '0') + ','
  }
  if (dec !== undefined) {
    if (dec.length >= 2) return current
    return current + key
  }
  if (int === '0') return key // baştaki sıfırı değiştir
  if (int.length >= 9) return current
  return current + key
}

/** "1250,5" → "1.250,5" (yazarken gösterim) */
export function displayKeypad(current: string): string {
  if (!current) return '0'
  const [int, dec] = current.split(',')
  const grouped = (int || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return dec !== undefined ? `${grouped},${dec}` : grouped
}

export function keypadToKurus(current: string): Kurus {
  return parseAmount(current) ?? 0
}

export function kurusToKeypad(k: Kurus): string {
  const int = Math.floor(k / 100)
  const dec = k % 100
  if (!dec) return String(int)
  return `${int},${String(dec).padStart(2, '0').replace(/0$/, '')}`
}

/** Düzenlenebilir alanlarda gösterim: 2500000 → "25.000" (parseAmount geri okuyabilir) */
export function amountInputValue(k: Kurus | null | undefined): string {
  return k ? displayKeypad(kurusToKeypad(k)) : ''
}
