/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'
import { parseState } from './backup'
import { committed, reducer, safeToSpend } from './budget'
import { toSnapshotCsv } from './csv'
import { BIS, setLang, t } from './i18n'
import { seedState } from './seed'
import { interestEstimate, interestEarned, projectYear, spending } from './tools'

const TODAY = '2026-12-11'
const seed = seedState(TODAY)

describe('weekly wants cap', () => {
  it('is set aside from Safe to Spend and drawn down first', () => {
    const spent = reducer(seed, { type: 'expense', amount: 40000, walletId: 'gcash', wants: true, label: 'Coffee', today: TODAY })
    expect(spent.wants.left).toBe(110000)
    expect(safeToSpend(spent)).toBe(safeToSpend(seed))
    expect(committed(spent)).toBe(committed(seed) - 40000)
    expect(spent.entries[0].category).toBe('wants')
  })
  it('overspending comes out of Safe to Spend, and reset refills', () => {
    const over = reducer(seed, { type: 'expense', amount: 200000, walletId: 'gcash', wants: true, label: 'x', today: TODAY })
    expect(over.wants.left).toBe(0)
    expect(safeToSpend(over)).toBe(safeToSpend(seed) - 50000)
    expect(reducer(over, { type: 'resetWants', today: TODAY }).wants).toEqual({ cap: 150000, left: 150000, resetOn: TODAY })
  })
  it('keeps what was already spent when the cap changes', () => {
    const spent = reducer(seed, { type: 'expense', amount: 40000, walletId: 'gcash', wants: true, label: 'x', today: TODAY })
    expect(reducer(spent, { type: 'setWantsCap', cap: 200000 }).wants.left).toBe(160000)
    expect(reducer(spent, { type: 'setWantsCap', cap: 0 }).wants.left).toBe(0)
  })
})

describe('interest', () => {
  it('estimates a month before tax, and counts only what is logged', () => {
    expect(interestEstimate(seed, 'gotyme')).toBe(7000) // ₱21,000 × 4% ÷ 12
    const logged = reducer(seed, { type: 'income', amount: 1234, walletId: 'gotyme', label: 'Interest', interest: true, today: TODAY })
    expect(interestEarned(logged, '2026')).toBe(1234)
    expect(interestEarned(logged, '2027')).toBe(0)
  })
  it('ignores impossible rates', () => {
    expect(reducer(seed, { type: 'setApy', walletId: 'cash', rate: 101 })).toBe(seed)
    expect(reducer(seed, { type: 'setApy', walletId: 'cash', rate: 2 }).apy.cash).toBe(2)
  })
})

describe('projected cashflow', () => {
  const year = projectYear(seed, 2027)
  it('adds incomes and monthly costs, with yearly events in their month', () => {
    expect(year).toHaveLength(12)
    expect(year[0].income).toBe(4900000)
    expect(year[0].events).toBe(0)
    expect(year[4].events).toBe(500000) // Mom's birthday in May
    expect(year[11].events).toBe(1500000) // Christmas comes around again
    expect(year[0].wants).toBe(650000)
    expect(year[0].net).toBe(year[0].income - year[0].out)
  })
  it('stops installments once a debt is cleared', () => {
    // Phone ₱7,500 at ₱1,250 from Dec 2026: five installments are left for 2027.
    // Utang kay Ate is a single payment in Dec 2026.
    expect(year.map((m) => m.debts)).toEqual([125000, 125000, 125000, 125000, 125000, 0, 0, 0, 0, 0, 0, 0])
  })
})

describe('spending analytics', () => {
  it('groups new expenses by what they were for', () => {
    let s = reducer(seed, { type: 'expense', amount: 100, walletId: 'gcash', bucketId: 'meralco', label: 'a', today: TODAY })
    s = reducer(s, { type: 'expense', amount: 200, walletId: 'gcash', bucketId: 'christmas', label: 'b', today: TODAY })
    s = reducer(s, { type: 'expense', amount: 300, walletId: 'gcash', tithe: true, label: 'c', today: TODAY })
    s = reducer(s, { type: 'payDebt', id: 'phone', amount: 400, walletId: 'gcash', today: TODAY })
    s = reducer(s, { type: 'income', amount: 900, walletId: 'gcash', label: 'd', today: TODAY })
    expect(spending(s.entries, '2026-12')).toEqual({ needs: 500, goals: 200, tithe: 300, wants: 0, other: 0 })
    expect(spending(s.entries, '2026-11').needs).toBe(0)
  })
  it('reads entries saved before categories existed', () => {
    const old = [
      { id: '1', date: TODAY, kind: 'expense' as const, amount: 5, walletId: 'gcash' as const, label: 'Ikapulo (10%)' },
      { id: '2', date: TODAY, kind: 'expense' as const, amount: 7, walletId: 'gcash' as const, label: 'Jollibee' },
    ]
    expect(spending(old)).toMatchObject({ tithe: 5, other: 7 })
  })
})

describe('older saved data', () => {
  it('loads with new fields off, so Safe to Spend does not change by itself', () => {
    const { wants, apy, settings, ...old } = seed
    const loaded = parseState({ ...old, settings: { hideAmounts: true } })!
    expect(loaded.wants.cap).toBe(0)
    expect(loaded.apy).toEqual({})
    expect(loaded.settings).toMatchObject({ hideAmounts: true, lang: 'bis', theme: 'light', efMonths: 3 })
    expect(loaded.settings.incomes.map((i) => i.amount)).toEqual([0, 0])
  })
})

describe('snapshot CSV', () => {
  it('lists wallets, buckets and debts', () => {
    const lines = toSnapshotCsv(seed).split('\r\n')
    expect(lines).toHaveLength(1 + 5 + seed.buckets.length + seed.debts.length)
    expect(lines.find((l) => l.startsWith('Debt,"Phone'))).toBe('Debt,"Phone installment",,Maya,2026-12-28,,,,7500,1250')
  })
})

describe('language', () => {
  const files = import.meta.glob(['../**/*.tsx', './budget.ts'], { query: '?raw', import: 'default', eager: true })
  const used = Object.values(files).flatMap((source) =>
    [...(source as string).matchAll(/(?<![\w.])t\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"([^"\n]*)")/g)].map((m) => m[1] ?? m[2]),
  )
  // Labels chosen with a condition, or wrapped onto their own line.
  const choices = [
    '1 day until {date}',
    '{n} days until {date}',
    'overdue since {date}',
    'due {date}',
    'Reserved for your statement',
    'Nothing swiped right now',
  ]
  it('has Bisaya for the labels picked by a condition', () => {
    expect(choices.filter((key) => !(key in BIS))).toEqual([])
  })
  it('has Bisaya for every label on screen', () => {
    expect(used.length).toBeGreaterThan(100)
    expect([...new Set(used)].filter((key) => !(key in BIS))).toEqual([])
  })
  it('switches and fills in values', () => {
    setLang('en')
    expect(t('{n} days left', { n: 4 })).toBe('4 days left')
    setLang('bis')
    expect(t('{n} days left', { n: 4 })).toBe('4 ka adlaw pa')
    setLang('en')
  })
})
