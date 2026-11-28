import { describe, expect, it } from 'vitest'
import { applyKey, displayKeypad, formatMoney, kurusToKeypad, parseAmount } from '@/lib/money'

describe('parseAmount', () => {
  it.each([
    ['350', 35000],
    ['350,5', 35050],
    ['1.250,50', 125050],
    ['1250.5', 125050],
    ['1.250', 125000],
    ['12.75', 1275],
    ['₺ 99', 9900],
    ['0,05', 5],
    ['12.', 1200],
  ])('%s → %d', (input, expected) => expect(parseAmount(input)).toBe(expected))

  it.each(['', 'abc', '1,2,3', '1,234', '-5'])('reddeder: %s', (input) =>
    expect(parseAmount(input)).toBeNull(),
  )
})

describe('keypad', () => {
  const type = (keys: string[]) => keys.reduce((s, k) => applyKey(s, k as never), '')
  it('virgülden sonra en fazla 2 hane', () => expect(type(['1', ',', '2', '5', '9'])).toBe('1,25'))
  it('baştaki sıfırı değiştirir', () => expect(type(['0', '7'])).toBe('7'))
  it('virgülle başlarsa 0, eklenir', () => expect(type([','])).toBe('0,'))
  it('tek virgül', () => expect(type(['3', ',', ','])).toBe('3,'))
  it('binlik gösterim', () => expect(displayKeypad('1250000,5')).toBe('1.250.000,5'))
  it('geri dönüşüm', () => {
    for (const k of [0, 5, 50, 1250050, 99]) expect(parseAmount(kurusToKeypad(k))).toBe(k)
  })
})

describe('formatMoney', () => {
  it('işaretler', () => {
    expect(formatMoney(125050)).toBe('₺1.250,5')
    expect(formatMoney(-500, { sign: true })).toBe('−₺5')
    expect(formatMoney(500, { sign: true })).toBe('+₺5')
  })
})

import { dative } from '@/lib/tr'
describe('dative', () => {
  it.each([['Market', "Market'e"], ['Kahve', "Kahve'ye"], ['Ulaşım', "Ulaşım'a"], ['Kira', "Kira'ya"], ['Kişisel bakım', "Kişisel bakım'a"]])(
    '%s', (a, b) => expect(dative(a)).toBe(b))
})
