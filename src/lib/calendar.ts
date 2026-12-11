import { owedOn } from './clients'
import { daysInMonth, isoDate } from './dates'
import type { Centavos, State } from './types'

export type DayItemKind = 'bill' | 'event' | 'cover' | 'debt' | 'client'

export interface DayItem {
  kind: DayItemKind
  id: string
  name: string
  amount: Centavos
  date: string
  /** The cycle that can be paid or collected now. Later ones are only a heads-up. */
  current: boolean
}

/** What falls due on each day of a month (1-12), keyed by ISO date. */
export function monthItems(s: State, year: number, month: number): Record<string, DayItem[]> {
  const days: Record<string, DayItem[]> = {}
  const add = (item: DayItem) => {
    if (item.amount > 0) (days[item.date] ??= []).push(item)
  }
  /** Months from a due month to the one on screen. */
  const after = (due: { dueYear: number; dueMonth: number }) => (year - due.dueYear) * 12 + month - due.dueMonth

  for (const b of s.buckets) {
    // The emergency fund has no due date.
    if (b.category === 'emergency') continue
    const k = after(b)
    const repeats = b.category === 'bill' ? k >= 0 : b.category === 'event' ? k >= 0 && k % 12 === 0 : k === 0
    if (!repeats) continue
    const current = k === 0
    // A card statement is whatever has been swiped and set aside.
    const amount = b.category === 'cover' ? b.saved : current ? b.target - b.spent : b.target
    add({ kind: b.category, id: b.id, name: b.name, amount, date: isoDate(year, month, b.dueDay), current })
  }

  for (const d of s.debts) {
    const k = after(d)
    if (d.balance <= 0 || k < 0) continue
    const first = Math.min(Math.max(0, d.installment - d.paid), d.balance)
    const amount = k === 0 ? first : Math.min(d.installment, d.balance - first - (k - 1) * d.installment)
    add({ kind: 'debt', id: d.id, name: d.name, amount, date: isoDate(year, month, d.dueDay), current: k === 0 })
  }

  const prefix = isoDate(year, month, 1).slice(0, 8)
  for (const p of s.projects)
    if (p.due.startsWith(prefix))
      add({ kind: 'client', id: p.id, name: `${p.client} · ${p.name}`, amount: owedOn(p), date: p.due, current: true })

  return days
}

/** Blank cells before the 1st (Sunday first), then every date of the month. */
export function monthGrid(year: number, month: number): (string | null)[] {
  const blanks = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  return [
    ...Array<null>(blanks).fill(null),
    ...Array.from({ length: daysInMonth(year, month) }, (_, i) => isoDate(year, month, i + 1)),
  ]
}

export function dayTotals(items: DayItem[]) {
  const sum = (list: DayItem[]) => list.reduce((n, i) => n + i.amount, 0)
  return { out: sum(items.filter((i) => i.kind !== 'client')), in: sum(items.filter((i) => i.kind === 'client')) }
}
