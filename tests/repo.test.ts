import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db'
import {
  addCategory, addTransaction, deleteTransaction, removeCategory, restoreTransaction, updateTransaction, wipeAllData,
} from '@/db/repo'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('repo', () => {
  it('varsayılan kategoriler yüklenir', async () => {
    expect(await db.categories.where('kind').equals('expense').count()).toBe(14)
    expect(await db.categories.where('kind').equals('income').count()).toBe(5)
  })

  it('ekle → sil → geri al aynı kaydı geri getirir', async () => {
    const t = await addTransaction({ type: 'expense', amount: 35000, categoryId: 'market', date: '2026-11-28', note: '  Migros ' })
    expect(t.note).toBe('Migros')
    const removed = await deleteTransaction(t.id)
    expect(await db.transactions.count()).toBe(0)
    await restoreTransaction(removed!)
    expect(await db.transactions.get(t.id)).toEqual(t)
  })

  it('geçersiz girişleri reddeder', async () => {
    await expect(addTransaction({ type: 'expense', amount: 0, categoryId: 'market', date: '2026-11-28' })).rejects.toThrow()
    await expect(addTransaction({ type: 'expense', amount: 1.5, categoryId: 'market', date: '2026-11-28' })).rejects.toThrow()
    await expect(addTransaction({ type: 'expense', amount: 100, categoryId: '', date: '2026-11-28' })).rejects.toThrow()
    await expect(addTransaction({ type: 'expense', amount: 100, categoryId: 'market', date: '28.11.2026' })).rejects.toThrow()
  })

  it('düzenleme createdAt korur, updatedAt ilerletir', async () => {
    const t = await addTransaction({ type: 'expense', amount: 100, categoryId: 'market', date: '2026-11-28' })
    await new Promise((r) => setTimeout(r, 5))
    await updateTransaction(t.id, { type: 'expense', amount: 200, categoryId: 'yemek', date: '2026-11-27' })
    const u = (await db.transactions.get(t.id))!
    expect(u).toMatchObject({ amount: 200, categoryId: 'yemek', createdAt: t.createdAt })
    expect(u.updatedAt).toBeGreaterThan(t.updatedAt)
  })

  it('kullanılan kategori arşivlenir, kullanılmayan silinir', async () => {
    await addTransaction({ type: 'expense', amount: 100, categoryId: 'market', date: '2026-11-28' })
    expect(await removeCategory('market')).toBe('archived')
    expect((await db.categories.get('market'))?.archived).toBe(1)
    const c = await addCategory({ kind: 'expense', name: ' Spor ', icon: 'dumbbell', color: '#000' })
    expect(c.name).toBe('Spor')
    expect(await removeCategory(c.id)).toBe('deleted')
  })

  it('tüm verileri sil: işlemler gider, kategoriler varsayılana döner', async () => {
    await addTransaction({ type: 'expense', amount: 100, categoryId: 'market', date: '2026-11-28' })
    await addCategory({ kind: 'expense', name: 'Spor', icon: 'dumbbell', color: '#000' })
    await wipeAllData()
    expect(await db.transactions.count()).toBe(0)
    expect(await db.categories.count()).toBe(19)
  })
})
