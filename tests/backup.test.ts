import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db'
import { addTransaction, replaceAllData, setMeta } from '@/db/repo'
import { buildBackup, parseBackup } from '@/lib/backup'
import { buildCsv } from '@/lib/csv'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

async function snapshot() {
  return {
    transactions: await db.transactions.toArray(), categories: await db.categories.toArray(), meta: await db.meta.toArray(),
    budgets: await db.budgets.toArray(), goals: await db.goals.toArray(), goalMoves: await db.goalMoves.toArray(),
  }
}

describe('yedek', () => {
  it('al → JSON → oku → geri yükle: veriler birebir aynı', async () => {
    await addTransaction({ type: 'expense', amount: 35050, categoryId: 'market', date: '2026-11-28', note: 'Migros "indirim"; ğüşıöç', paymentMethod: 'credit' })
    await addTransaction({ type: 'income', amount: 4500000, categoryId: 'maas', date: '2026-11-01' })
    await setMeta('monthlyBudget', 2500000)
    await setMeta('lastBackupAt', 123)
    const before = await snapshot()
    const json = JSON.stringify(buildBackup(before))

    await db.transactions.clear()
    const parsed = parseBackup(json)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.summary).toMatchObject({ transactions: 2, categories: 19, firstDate: '2026-11-01', lastDate: '2026-11-28' })
    await replaceAllData(parsed.backup.data)

    const after = await snapshot()
    const strip = (o: object) => JSON.parse(JSON.stringify(o))
    expect(strip(after.transactions.sort((a, b) => a.id.localeCompare(b.id)))).toEqual(strip(before.transactions.sort((a, b) => a.id.localeCompare(b.id))))
    expect(after.categories.length).toBe(19)
    expect(after.meta.find((m) => m.key === 'monthlyBudget')?.value).toBe(2500000)
    // yedek tarihi korunur, yedekteki değerle ezilmez
    expect(after.meta.find((m) => m.key === 'lastBackupAt')?.value).toBe(123)
  })

  it('bozuk veya yabancı dosyaları reddeder', () => {
    expect(parseBackup('{').ok).toBe(false)
    expect(parseBackup('{"a":1}').ok).toBe(false)
    expect(parseBackup(JSON.stringify({ format: 'personal-finance-backup', version: 99, data: {} })).ok).toBe(false)
    const good = buildBackup({
      categories: [{ id: 'c', kind: 'expense', name: 'X', icon: 'more', color: '#000', order: 0, archived: 0, createdAt: 0 }],
      transactions: [{ id: 't', type: 'expense', amount: 100, categoryId: 'c', date: '2026-11-28', createdAt: 0, updatedAt: 0 }],
      meta: [], budgets: [], goals: [], goalMoves: [],
    })
    expect(parseBackup(JSON.stringify(good)).ok).toBe(true)
    const badAmount = structuredClone(good)
    badAmount.data.transactions[0].amount = 1.5
    expect(parseBackup(JSON.stringify(badAmount))).toMatchObject({ ok: false })
    const badCat = structuredClone(good)
    badCat.data.transactions[0].categoryId = 'yok'
    expect(parseBackup(JSON.stringify(badCat))).toMatchObject({ ok: false })
    const dup = structuredClone(good)
    dup.data.transactions.push({ ...dup.data.transactions[0] })
    expect(parseBackup(JSON.stringify(dup))).toMatchObject({ ok: false })
  })

  it('geri yükleme yarıda kalırsa eski veriler korunur', async () => {
    await addTransaction({ type: 'expense', amount: 100, categoryId: 'market', date: '2026-11-28' })
    const before = await snapshot()
    const broken = { ...before, transactions: [before.transactions[0], before.transactions[0]] } // aynı id → bulkAdd hatası
    await expect(replaceAllData(broken)).rejects.toThrow()
    expect(await db.transactions.count()).toBe(1)
    expect(await db.categories.count()).toBe(19)
  })
})

describe('csv', () => {
  it('Türkçe Excel biçimi ve formül enjeksiyonu koruması', () => {
    const csv = buildCsv(
      [
        { id: '1', type: 'expense', amount: 125050, categoryId: 'm', date: '2026-11-28', note: '=HYPERLINK("x")', createdAt: 0, updatedAt: 0 },
        { id: '2', type: 'income', amount: 100, categoryId: 'm', date: '2026-11-01', note: 'a;b', createdAt: 0, updatedAt: 0 },
      ],
      () => ({ id: 'm', kind: 'expense', name: 'Market', icon: 'x', color: '#000', order: 0, archived: 0, createdAt: 0 }),
    )
    const lines = csv.replace('﻿', '').trim().split('\r\n')
    expect(lines[0]).toBe('Tarih;Tür;Kategori;Tutar;Açıklama;Ödeme yöntemi')
    expect(lines[1]).toBe('01.11.2026;Gelir;Market;1,00;"a;b";')
    expect(lines[2]).toBe(`28.11.2026;Gider;Market;1250,50;"'=HYPERLINK(""x"")";`)
  })
})
