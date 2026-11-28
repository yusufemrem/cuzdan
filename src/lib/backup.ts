import type { Category, CategoryBudget, Goal, GoalMove, MetaEntry, Transaction } from '@/types'
import { MAX_AMOUNT } from './money'

/**
 * JSON yedek biçimi. Sürüm numarası sayesinde ileride şema değişse de eski yedekler okunabilir.
 * Geri yükleme yalnızca tüm kayıtlar doğrulanırsa yapılır (yarım yükleme olmaz).
 */
export const BACKUP_FORMAT = 'personal-finance-backup'
export const BACKUP_VERSION = 2

export interface BackupData {
  transactions: Transaction[]
  categories: Category[]
  meta: MetaEntry[]
  budgets: CategoryBudget[]
  goals: Goal[]
  goalMoves: GoalMove[]
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  data: BackupData
}

export interface BackupSummary {
  exportedAt: string
  transactions: number
  categories: number
  goals: number
  firstDate: string | null
  lastDate: string | null
}

export function buildBackup(data: BackupData, now = new Date()): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: {
      transactions: data.transactions.map((t) => ({ ...t })),
      categories: data.categories.map((c) => ({ ...c })),
      // Yedek tarihi yedeğin içine yazılmaz (geri yüklenince yanıltmasın)
      meta: data.meta.filter((m) => m.key !== 'lastBackupAt'),
      budgets: data.budgets.map((b) => ({ ...b })),
      goals: data.goals.map((g) => ({ ...g })),
      goalMoves: data.goalMoves.map((m) => ({ ...m })),
    },
  }
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `cuzdan-yedek-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.json`
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const DATE = /^\d{4}-\d{2}-\d{2}$/
const PAYMENTS = ['cash', 'debit', 'credit', 'transfer']

export type ParseResult = { ok: true; backup: BackupFile; summary: BackupSummary } | { ok: false; error: string }

export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Dosya okunamadı: geçerli bir JSON değil.' }
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) return { ok: false, error: 'Bu dosya bir Cüzdan yedeği değil.' }
  if (!isNum(raw.version) || raw.version > BACKUP_VERSION)
    return { ok: false, error: 'Bu yedek uygulamanın daha yeni bir sürümüyle alınmış. Önce uygulamayı güncelle.' }
  const d = raw.data
  if (!isObj(d) || !Array.isArray(d.transactions) || !Array.isArray(d.categories) || !Array.isArray(d.meta))
    return { ok: false, error: 'Yedek dosyası eksik veya bozuk.' }

  const categories: Category[] = []
  const catIds = new Set<string>()
  for (const [i, c] of d.categories.entries()) {
    const bad = (why: string) => ({ ok: false as const, error: `Kategori #${i + 1} geçersiz (${why}).` })
    if (!isObj(c) || !isStr(c.id) || !c.id) return bad('kimlik')
    if (catIds.has(c.id)) return bad('tekrar eden kimlik')
    if (c.kind !== 'expense' && c.kind !== 'income') return bad('tür')
    if (!isStr(c.name) || !c.name.trim()) return bad('ad')
    if (!isStr(c.icon) || !isStr(c.color) || !isNum(c.order)) return bad('görünüm')
    catIds.add(c.id)
    categories.push({
      id: c.id, kind: c.kind, name: c.name.slice(0, 32), icon: c.icon, color: c.color, order: c.order,
      archived: c.archived ? 1 : 0, createdAt: isNum(c.createdAt) ? c.createdAt : 0,
    })
  }

  const transactions: Transaction[] = []
  const txIds = new Set<string>()
  for (const [i, t] of d.transactions.entries()) {
    const bad = (why: string) => ({ ok: false as const, error: `İşlem #${i + 1} geçersiz (${why}).` })
    if (!isObj(t) || !isStr(t.id) || !t.id) return bad('kimlik')
    if (txIds.has(t.id)) return bad('tekrar eden kimlik')
    if (t.type !== 'expense' && t.type !== 'income') return bad('tür')
    if (!isNum(t.amount) || !Number.isInteger(t.amount) || t.amount <= 0 || t.amount > MAX_AMOUNT) return bad('tutar')
    if (!isStr(t.categoryId) || !catIds.has(t.categoryId)) return bad('kategori')
    if (!isStr(t.date) || !DATE.test(t.date)) return bad('tarih')
    if (t.note !== undefined && !isStr(t.note)) return bad('açıklama')
    if (t.paymentMethod !== undefined && !PAYMENTS.includes(t.paymentMethod as string)) return bad('ödeme yöntemi')
    txIds.add(t.id)
    transactions.push({
      id: t.id, type: t.type, amount: t.amount, categoryId: t.categoryId, date: t.date,
      note: isStr(t.note) && t.note ? t.note.slice(0, 200) : undefined,
      paymentMethod: t.paymentMethod as Transaction['paymentMethod'],
      recurringId: isStr(t.recurringId) ? t.recurringId : undefined,
      createdAt: isNum(t.createdAt) ? t.createdAt : 0,
      updatedAt: isNum(t.updatedAt) ? t.updatedAt : 0,
    })
  }

  const meta: MetaEntry[] = []
  for (const m of d.meta) {
    if (isObj(m) && isStr(m.key) && m.key !== 'lastBackupAt') meta.push({ key: m.key, value: m.value })
  }
  if (!categories.length) return { ok: false, error: 'Yedekte hiç kategori yok.' }

  // v1 yedeklerinde bu alanlar yok: boş kabul edilir
  const rawBudgets = Array.isArray(d.budgets) ? d.budgets : []
  const rawGoals = Array.isArray(d.goals) ? d.goals : []
  const rawMoves = Array.isArray(d.goalMoves) ? d.goalMoves : []

  const budgets: CategoryBudget[] = []
  for (const b of rawBudgets) {
    if (!isObj(b) || !isStr(b.categoryId) || !catIds.has(b.categoryId)) continue // silinmiş kategoriye ait limit atlanır
    if (!isNum(b.amount) || !Number.isInteger(b.amount) || b.amount <= 0 || b.amount > MAX_AMOUNT)
      return { ok: false, error: 'Kategori limitlerinden biri geçersiz.' }
    if (!budgets.some((x) => x.categoryId === b.categoryId)) budgets.push({ categoryId: b.categoryId, amount: b.amount })
  }

  const goals: Goal[] = []
  const goalIds = new Set<string>()
  for (const [i, g] of rawGoals.entries()) {
    const bad = (why: string) => ({ ok: false as const, error: `Hedef #${i + 1} geçersiz (${why}).` })
    if (!isObj(g) || !isStr(g.id) || !g.id || goalIds.has(g.id)) return bad('kimlik')
    if (!isStr(g.name) || !g.name.trim()) return bad('ad')
    if (!isNum(g.target) || !Number.isInteger(g.target) || g.target <= 0) return bad('tutar')
    if (g.targetDate !== undefined && (!isStr(g.targetDate) || !DATE.test(g.targetDate))) return bad('tarih')
    goalIds.add(g.id)
    goals.push({
      id: g.id, name: g.name.slice(0, 40), icon: isStr(g.icon) ? g.icon : 'piggy', color: isStr(g.color) ? g.color : '#5ec5a0',
      target: g.target, targetDate: g.targetDate as string | undefined, order: isNum(g.order) ? g.order : i,
      createdAt: isNum(g.createdAt) ? g.createdAt : 0,
    })
  }

  const goalMoves: GoalMove[] = []
  const moveIds = new Set<string>()
  for (const [i, m] of rawMoves.entries()) {
    const bad = (why: string) => ({ ok: false as const, error: `Birikim hareketi #${i + 1} geçersiz (${why}).` })
    if (!isObj(m) || !isStr(m.id) || !m.id || moveIds.has(m.id)) return bad('kimlik')
    if (!isStr(m.goalId) || !goalIds.has(m.goalId)) return bad('hedef')
    if (!isNum(m.amount) || !Number.isInteger(m.amount) || m.amount === 0) return bad('tutar')
    if (!isStr(m.date) || !DATE.test(m.date)) return bad('tarih')
    moveIds.add(m.id)
    goalMoves.push({
      id: m.id, goalId: m.goalId, amount: m.amount, date: m.date,
      note: isStr(m.note) && m.note ? m.note.slice(0, 200) : undefined, createdAt: isNum(m.createdAt) ? m.createdAt : 0,
    })
  }

  const dates = transactions.map((t) => t.date).sort()
  const backup: BackupFile = {
    format: BACKUP_FORMAT,
    version: raw.version,
    exportedAt: isStr(raw.exportedAt) ? raw.exportedAt : '',
    data: { transactions, categories, meta, budgets, goals, goalMoves },
  }
  return {
    ok: true,
    backup,
    summary: {
      exportedAt: backup.exportedAt,
      transactions: transactions.length,
      categories: categories.length,
      goals: goals.length,
      firstDate: dates[0] ?? null,
      lastDate: dates[dates.length - 1] ?? null,
    },
  }
}
