import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, FinanceDB } from '@/db'
import {
  addGoal, addGoalMove, addTransaction, applyBudgetPlan, deleteGoal, goalBalance, removeCategory, replaceAllData, restoreGoal,
  setCategoryBudget,
} from '@/db/repo'
import { buildBackup, parseBackup, BACKUP_FORMAT } from '@/lib/backup'
import { goalProgress, limitStatuses, monthsBetween } from '@/lib/stats'
import type { Goal, Transaction } from '@/types'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const goalIn = { name: 'Acil durum fonu', icon: 'piggy', color: '#5ec5a0', target: 150_000_00 }

describe('hedefler', () => {
  it('ekle / çek; bakiyeden fazla çekilemez', async () => {
    const g = await addGoal(goalIn)
    await addGoalMove(g.id, 15_000_00, '2026-11-28')
    await addGoalMove(g.id, -5_000_00, '2026-11-29')
    expect(await goalBalance(g.id)).toBe(10_000_00)
    await expect(addGoalMove(g.id, -10_000_01, '2026-11-29')).rejects.toThrow(/fazlasını/)
    await expect(addGoal({ ...goalIn, name: ' ' })).rejects.toThrow()
    await expect(addGoal({ ...goalIn, target: 0 })).rejects.toThrow()
  })

  it('silinen hedef hareketleriyle geri gelir', async () => {
    const g = await addGoal(goalIn)
    await addGoalMove(g.id, 100, '2026-11-28')
    const removed = await deleteGoal(g.id)
    expect(await db.goalMoves.count()).toBe(0)
    await restoreGoal(removed!)
    expect(await goalBalance(g.id)).toBe(100)
  })

  it('ilerleme ve ayda gereken tutar', () => {
    const goal: Goal = { id: 'g', ...goalIn, target: 90_000_00, targetDate: '2027-05-28', order: 0, createdAt: 0 }
    const p = goalProgress(goal, [{ id: 'm', goalId: 'g', amount: 30_000_00, date: '2026-11-28', createdAt: 0 }], '2026-11-28')
    expect(p).toMatchObject({ saved: 30_000_00, remaining: 60_000_00, monthsLeft: 6, monthlyNeeded: 10_000_00, done: false })
    expect(goalProgress({ ...goal, targetDate: undefined }, [], '2026-11-28').monthlyNeeded).toBeNull()
    expect(monthsBetween('2026-11-28', '2026-12-05')).toBe(1)
    expect(monthsBetween('2026-11-28', '2026-10-01')).toBe(0)
  })
})

describe('kategori limitleri', () => {
  it('durumlar riskliden aza sıralanır', () => {
    const tx = (categoryId: string, amount: number): Transaction => ({ id: Math.random() + '', type: 'expense', amount, categoryId, date: '2026-11-10', createdAt: 0, updatedAt: 0 })
    const s = limitStatuses([tx('yemek', 4_200_00), tx('market', 5_000_00)], [
      { categoryId: 'market', amount: 6_000_00 }, { categoryId: 'yemek', amount: 4_000_00 }, { categoryId: 'kahve', amount: 1_000_00 },
    ])
    expect(s.map((x) => [x.categoryId, x.state])).toEqual([['yemek', 'over'], ['market', 'warn'], ['kahve', 'ok']])
  })

  it('plan uygulama ve kategori silinince limit kalkar', async () => {
    await applyBudgetPlan(50_000_00, [{ categoryId: 'market', amount: 7_000_00 }, { categoryId: 'yemek', amount: 0 }])
    expect(await db.budgets.count()).toBe(1)
    expect((await db.meta.get('monthlyBudget'))?.value).toBe(50_000_00)
    await setCategoryBudget('kahve', 1_000_00)
    await setCategoryBudget('kahve', null)
    expect(await db.budgets.get('kahve')).toBeUndefined()
    await addTransaction({ type: 'expense', amount: 1, categoryId: 'market', date: '2026-11-28' })
    await removeCategory('market')
    expect(await db.budgets.get('market')).toBeUndefined()
  })
})

describe('yedek v2 ve uyumluluk', () => {
  it('hedef ve limitler yedekle birlikte geri gelir', async () => {
    const g = await addGoal(goalIn)
    await addGoalMove(g.id, 5_000_00, '2026-11-28')
    await setCategoryBudget('market', 7_000_00)
    const data = {
      transactions: await db.transactions.toArray(), categories: await db.categories.toArray(), meta: await db.meta.toArray(),
      budgets: await db.budgets.toArray(), goals: await db.goals.toArray(), goalMoves: await db.goalMoves.toArray(),
    }
    const parsed = parseBackup(JSON.stringify(buildBackup(data)))
    expect(parsed.ok && parsed.summary.goals).toBe(1)
    await db.goals.clear(); await db.goalMoves.clear(); await db.budgets.clear()
    if (parsed.ok) await replaceAllData(parsed.backup.data)
    expect(await goalBalance(g.id)).toBe(5_000_00)
    expect((await db.budgets.get('market'))?.amount).toBe(7_000_00)
  })

  it('eski (v1) yedek okunur', () => {
    const v1 = {
      format: BACKUP_FORMAT, version: 1, exportedAt: '2026-11-28T10:00:00Z',
      data: { categories: [{ id: 'c', kind: 'expense', name: 'X', icon: 'more', color: '#000', order: 0, archived: 0 }], transactions: [], meta: [] },
    }
    const r = parseBackup(JSON.stringify(v1))
    expect(r.ok && r.backup.data.goals).toEqual([])
  })

  it('v1 veritabanı v2ye yükseltilirken veriler korunur', async () => {
    const name = 'upgrade-test'
    await Dexie.delete(name)
    const old = new Dexie(name)
    old.version(1).stores({ transactions: 'id, date, type, categoryId, createdAt, recurringId', categories: 'id, kind, order, archived', meta: 'key' })
    await old.table('transactions').add({ id: 't1', type: 'expense', amount: 100, categoryId: 'market', date: '2026-11-28', createdAt: 0, updatedAt: 0 })
    old.close()
    const upgraded = new FinanceDB(name)
    expect(await upgraded.transactions.count()).toBe(1)
    expect(await upgraded.goals.count()).toBe(0)
    upgraded.close()
  })
})
