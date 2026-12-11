import { defaultSettings } from './backup'
import { describe, expect, it } from 'vitest'
import { cutoffsLeft, daysUntil, nextDueFor, nextPayday } from './dates'
import { formatPeso, parsePeso } from './money'
import { committed, earmarked, perCutoff, recommendSplit, reducer, remaining, safeToSpend, total } from './budget'
import type { Bucket, State } from './types'

const TODAY = '2026-12-11'

const bucket = (over: Partial<Bucket>): Bucket => ({
  id: 'b', name: 'B', category: 'event', target: 100000, saved: 0, spent: 0,
  walletId: 'gotyme', dueDay: 25, dueMonth: 12, dueYear: 2026, ...over,
})

const state = (buckets: Bucket[] = []): State => ({
  balances: { gcash: 1000000, maya: 0, gotyme: 0, seabank: 0, cash: 0 },
  buckets, debts: [], rollovers: [], transfers: [], entries: [], coveredThrough: null, settings: defaultSettings(), wants: { cap: 0, left: 0, resetOn: null }, apy: {}, projects: [],
})

describe('money', () => {
  it('parses without float drift', () => {
    expect(parsePeso('25,000')).toBe(2500000)
    expect(parsePeso('₱1,450.5')).toBe(145050)
    expect(parsePeso('0.29')).toBe(29)
    expect(parsePeso('abc')).toBeNull()
    expect(parsePeso('1.234')).toBeNull()
    expect(parsePeso('-5')).toBeNull()
  })
  it('formats pesos, showing centavos only when present', () => {
    expect(formatPeso(2500000)).toBe('₱25,000')
    expect(formatPeso(145050)).toBe('₱1,450.50')
    expect(formatPeso(-5000)).toBe('−₱50')
  })
})

describe('dates', () => {
  it('rolls a passed month into next year', () => {
    expect(nextDueFor(5, 12, TODAY)).toEqual({ dueMonth: 5, dueYear: 2027 })
    expect(nextDueFor(12, 25, TODAY)).toEqual({ dueMonth: 12, dueYear: 2026 })
    expect(nextDueFor(12, 1, TODAY)).toEqual({ dueMonth: 12, dueYear: 2027 })
  })
  it('uses the 15th and 30th, or the last day of February', () => {
    expect(nextPayday(TODAY, null)).toBe('2026-12-15')
    expect(nextPayday('2027-02-16', null)).toBe('2027-02-28')
    expect(nextPayday(TODAY, '2026-12-15')).toBe('2026-12-30')
    expect(nextPayday('2026-12-31', null)).toBe('2027-01-15')
  })
  it('counts cutoffs up to the due date, never below one', () => {
    expect(cutoffsLeft(TODAY, '2026-12-25', null)).toBe(1)
    expect(cutoffsLeft(TODAY, '2026-12-30', null)).toBe(2)
    expect(cutoffsLeft(TODAY, '2027-05-12', null)).toBe(10)
    expect(cutoffsLeft(TODAY, '2026-12-12', null)).toBe(1)
    expect(daysUntil(TODAY, '2026-12-25')).toBe(14)
  })
})

describe('pacing', () => {
  it('splits what is left across cutoffs, rounded up to a whole peso', () => {
    const b = bucket({ target: 100000, dueMonth: 1, dueYear: 2027, dueDay: 30 })
    expect(perCutoff(state([b]), b, TODAY)).toBe(25000)
    const odd = { ...b, target: 100001 }
    expect(perCutoff(state([odd]), odd, TODAY)).toBe(25100)
  })
  it('subtracts saved, spent and pending transfers', () => {
    const b = bucket({ saved: 20000, spent: 30000 })
    const s = { ...state([b]), transfers: [{ id: 't', from: 'gcash' as const, to: 'gotyme' as const, done: false, parts: [{ bucketId: 'b', amount: 10000 }] }] }
    expect(remaining(s, b)).toBe(40000)
  })
  it('funds the soonest buckets first when pay is short', () => {
    const late = bucket({ id: 'late', dueMonth: 5, dueYear: 2027 })
    const soon = bucket({ id: 'soon' })
    expect(recommendSplit(state([late, soon]), 105000, TODAY)).toEqual({ soon: 100000, late: 5000 })
  })
})

describe('payday split', () => {
  const same = bucket({ id: 'same', walletId: 'gcash' })
  const other = bucket({ id: 'other', walletId: 'gotyme' })
  const split = reducer(state([same, other]), {
    type: 'split', amount: 2500000, source: 'gcash', allocations: { same: 100000, other: 60000 }, today: TODAY,
  })

  it('adds the pay and reserves everything immediately', () => {
    expect(total(split)).toBe(3500000)
    expect(committed(split)).toBe(160000)
    expect(safeToSpend(split)).toBe(3340000)
    expect(split.buckets[0].saved).toBe(100000)
    expect(split.buckets[1].saved).toBe(0)
    expect(earmarked(split, 'gcash')).toBe(160000)
    expect(split.coveredThrough).toBe('2026-12-15')
  })
  it('ticking moves the money; unticking restores it', () => {
    const id = split.transfers[0].id
    const done = reducer(split, { type: 'toggleTransfer', id, today: TODAY })
    expect(done.balances.gotyme).toBe(60000)
    expect(done.balances.gcash).toBe(3440000)
    expect(done.buckets[1].saved).toBe(60000)
    expect(committed(done)).toBe(160000)
    expect(reducer(done, { type: 'toggleTransfer', id, today: TODAY })).toEqual(split)
  })
  it('rejects a split larger than the pay', () => {
    const s = state([same])
    expect(reducer(s, { type: 'split', amount: 100, source: 'gcash', allocations: { same: 101 }, today: TODAY })).toBe(s)
  })
  it('deleting a bucket releases its pending reservation', () => {
    const after = reducer(split, { type: 'deleteBucket', id: 'other' })
    expect(after.transfers).toEqual([])
    expect(committed(after)).toBe(100000)
  })
})

describe('ledger', () => {
  it('paying a bill draws it down and moves it to next month', () => {
    const bill = bucket({ category: 'bill', target: 280000, saved: 280000, walletId: 'gcash', dueDay: 31, dueMonth: 1, dueYear: 2027 })
    const s = reducer(state([bill]), { type: 'expense', amount: 145000, walletId: 'gcash', bucketId: 'b', label: 'Meralco', today: TODAY })
    expect(s.balances.gcash).toBe(855000)
    expect(s.buckets[0]).toMatchObject({ saved: 135000, spent: 0, dueMonth: 2, dueYear: 2027, dueDay: 31 })
  })
  it('keeps an event open until it is paid in full', () => {
    const ev = bucket({ saved: 100000, walletId: 'gcash' })
    const part = reducer(state([ev]), { type: 'expense', amount: 40000, walletId: 'gcash', bucketId: 'b', label: 'x', today: TODAY })
    expect(part.buckets[0]).toMatchObject({ saved: 60000, spent: 40000, dueYear: 2026 })
    expect(remaining(part, part.buckets[0])).toBe(0)
    const full = reducer(part, { type: 'expense', amount: 60000, walletId: 'gcash', bucketId: 'b', label: 'x', today: TODAY })
    expect(full.buckets[0]).toMatchObject({ saved: 0, spent: 0, dueYear: 2027 })
  })
  it('refuses to overdraw a wallet', () => {
    const s = state()
    expect(reducer(s, { type: 'expense', amount: 1000001, walletId: 'gcash', label: 'x', today: TODAY })).toBe(s)
    expect(reducer(s, { type: 'transfer', amount: 1, from: 'maya', to: 'gcash', today: TODAY })).toBe(s)
  })
  it('records income and transfers', () => {
    let s = reducer(state(), { type: 'income', amount: 500, walletId: 'maya', label: 'Refund', today: TODAY })
    s = reducer(s, { type: 'transfer', amount: 500, from: 'maya', to: 'cash', today: TODAY })
    expect(s.balances).toMatchObject({ maya: 0, cash: 500 })
    expect(s.entries).toHaveLength(2)
  })
})
