import { byDue, committed, dueDate, earmarked, remaining, safeToSpend } from './budget'
import { addMonth, daysUntil, isoDate, nextPayday } from './dates'
import type { Bucket, Centavos, Entry, Spend, State, WalletId } from './types'

export const percentOf = (amount: Centavos, percent: number) => Math.round((amount * percent) / 100)

/** The next payday whose money you don't have yet. */
function nextIncomeDate(s: State, today: string) {
  const covered = s.coveredThrough && s.coveredThrough > today ? s.coveredThrough : today
  return nextPayday(today, covered, s.settings.pay)
}

/**
 * What can be spent per day until the next payday ("Petsa de Peligro Shield").
 * Unfunded bills and installments due before then are held back first.
 */
export function dailyBudget(s: State, today: string, safe = safeToSpend(s)) {
  const payday = nextIncomeDate(s, today)
  const before = <T extends { dueYear: number; dueMonth: number; dueDay: number }>(x: T) => dueDate(x) < payday
  const due =
    s.buckets.filter((b) => b.category !== 'emergency' && before(b)).reduce((n, b) => n + remaining(s, b), 0) +
    s.debts.filter(before).reduce((n, d) => n + Math.max(0, Math.min(d.installment - d.paid, d.balance)), 0)
  const days = Math.max(1, daysUntil(today, payday))
  return { payday, days, due, perDay: Math.floor(Math.max(0, safe - due) / days) }
}

export interface Delayed {
  bucket: Bucket
  taken: Centavos
}

/** "Paliton Ba Nako?" A preview only; nothing is saved. */
export function previewPurchase(s: State, price: Centavos, today: string) {
  const safe = safeToSpend(s)
  const before = dailyBudget(s, today).perDay
  const after = dailyBudget(s, today, safe - price).perDay
  let shortfall = Math.max(0, price - safe)
  // Card cover is already owed, so it is never borrowed from.
  const covered = s.buckets.filter((b) => b.category === 'cover').reduce((n, b) => n + b.saved, 0)
  const verdict = shortfall === 0 ? 'fits' : price > safe + committed(s) - covered - s.wants.left ? 'no' : 'delays'
  const delayed: Delayed[] = []
  // Latest due first, and the emergency fund only as a last resort.
  const order = [...s.buckets]
    .filter((b) => b.category !== 'cover')
    .sort(byDue)
    .reverse()
    .sort((a, b) => Number(a.category === 'emergency') - Number(b.category === 'emergency'))
  for (const bucket of order) {
    const taken = Math.min(bucket.saved, shortfall)
    if (taken > 0) delayed.push({ bucket, taken })
    shortfall -= taken
  }
  return { verdict: verdict as 'fits' | 'delays' | 'no', before, after, delayed }
}

/** How a 13th-month or bonus would be split. Tithe comes off the top. */
export function bonusPlan(s: State, amount: Centavos, tithe: boolean, plan: 'debts' | 'goals') {
  const titheAmount = tithe ? percentOf(amount, 10) : 0
  let left = amount - titheAmount
  const needs: [string, Centavos][] =
    plan === 'debts'
      ? [...s.debts].sort((a, b) => a.balance - b.balance).map((d) => [d.id, d.balance])
      : s.buckets.filter((b) => b.category === 'event').sort(byDue).map((b) => [b.id, remaining(s, b)])
  const shares: Record<string, Centavos> = {}
  for (const [id, need] of needs) {
    const share = Math.min(need, left)
    if (share > 0) shares[id] = share
    left -= share
  }
  return { tithe: titheAmount, shares, leftover: left }
}

/**
 * What "Start Next Month" would move. Without an explicit month it catches up to the
 * current month if anything is behind, and otherwise prepares the following one.
 */
export function monthPlan(s: State, when: string | { month: number; year: number }) {
  const recurring = [
    ...s.buckets.filter((b) => b.category === 'bill'),
    ...s.debts.filter((d) => d.balance > 0),
  ]
  const key = (year: number, month: number) => isoDate(year, month, 1).slice(0, 7)
  let month: number
  let year: number
  if (typeof when === 'string') {
    const [y, m] = when.split('-').map(Number)
    const behind = recurring.some((x) => key(x.dueYear, x.dueMonth) < key(y, m))
    ;({ dueMonth: month, dueYear: year } = behind ? { dueMonth: m, dueYear: y } : addMonth(m, y))
  } else {
    ;({ month, year } = when)
  }
  return { month, year, items: recurring.filter((x) => key(x.dueYear, x.dueMonth) < key(year, month)) }
}

/** Months the emergency fund covers essential bills and installments, rounded down to 0.1. */
export function runway(s: State) {
  const fund = s.buckets.filter((b) => b.category === 'emergency').reduce((n, b) => n + b.saved, 0)
  const essentials =
    s.buckets.filter((b) => b.category === 'bill').reduce((n, b) => n + b.target, 0) +
    s.debts.reduce((n, d) => n + Math.min(d.installment, d.balance), 0)
  return { fund, essentials, months: essentials ? Math.floor((fund / essentials) * 10) / 10 : null }
}

// ---------- savings interest ----------

/** One month of interest on what sits in the wallet, before tax. */
export const interestEstimate = (s: State, wallet: WalletId) =>
  Math.round((s.balances[wallet] * (s.apy[wallet] ?? 0)) / 100 / 12)

/** The part of that estimate earned by money parked for buckets. */
export const interestOnBuckets = (s: State, wallet: WalletId) =>
  Math.round((Math.min(s.balances[wallet], earmarked(s, wallet)) * (s.apy[wallet] ?? 0)) / 100 / 12)

export const interestEarned = (s: State, year: string) =>
  s.entries.filter((e) => e.interest && e.date.startsWith(year)).reduce((n, e) => n + e.amount, 0)

// ---------- projected cashflow ----------

/** Jan–Dec of one year, assuming today's incomes, bills, goals and debts carry on. */
export function projectYear(s: State, year: number) {
  const income = s.settings.incomes.reduce((n, i) => n + i.amount, 0)
  const bills = s.buckets.filter((b) => b.category === 'bill').reduce((n, b) => n + b.target, 0)
  const wants = Math.round((s.wants.cap * 52) / 12)
  return Array.from({ length: 12 }, (_, i) => {
    const month = i + 1
    const events = s.buckets
      .filter((b) => b.category === 'event' && b.dueMonth === month && year >= b.dueYear)
      .reduce((n, b) => n + (year === b.dueYear ? Math.max(0, b.target - b.spent) : b.target), 0)
    const debts = s.debts.reduce((n, d) => {
      const index = (year - d.dueYear) * 12 + month - d.dueMonth
      if (index < 0) return n
      const first = d.installment - d.paid
      const before = index === 0 ? 0 : first + (index - 1) * d.installment
      return n + Math.max(0, Math.min(index === 0 ? first : d.installment, d.balance - before))
    }, 0)
    const out = bills + debts + events + wants
    return { month, income, bills, debts, events, wants, out, net: income - out }
  })
}

// ---------- daily spending ----------

const isSpending = (e: Entry) => e.kind === 'expense' && !e.adjust

/** Expenses grouped by day, newest day first. */
export function dayLog(entries: Entry[]) {
  const days = new Map<string, Entry[]>()
  for (const e of entries.filter(isSpending)) days.set(e.date, [...(days.get(e.date) ?? []), e])
  return [...days]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, list]) => ({ date, entries: list, total: list.reduce((n, e) => n + e.amount, 0) }))
}

/** Today's expenses against a limit that holds still while the day's money is spent. */
export function todaySpending(s: State, today: string) {
  const entries = s.entries.filter((e) => isSpending(e) && e.date === today)
  const total = entries.reduce((n, e) => n + e.amount, 0)
  // Bucket and wants money was set aside already; bills the app records itself are not daily spending.
  const fromSafe = entries.reduce(
    (n, e) => n + (e.undo ? Math.max(0, e.amount - (e.undo.bucket?.saved ?? 0) - (e.undo.wants ?? 0)) : 0),
    0,
  )
  const limit = dailyBudget(s, today, safeToSpend(s) + fromSafe).perDay
  return { entries, total, fromSafe, limit, left: limit - fromSafe }
}

// ---------- spending analytics ----------

const spentOn = (e: Entry): Spend =>
  e.category ?? (e.label.startsWith('Ikapulo') ? 'tithe' : e.label.startsWith('Utang:') ? 'needs' : 'other')

/** Expense totals by purpose, optionally for one "YYYY-MM". */
export function spending(entries: Entry[], month = '') {
  const totals: Record<Spend, Centavos> = { needs: 0, goals: 0, tithe: 0, wants: 0, other: 0 }
  for (const e of entries) if (e.kind === 'expense' && !e.adjust && e.date.startsWith(month)) totals[spentOn(e)] += e.amount
  return totals
}
