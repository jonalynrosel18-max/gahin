import { afterEach, describe, expect, it } from 'vitest'
import { defaultSettings, parseBackup, toBackup } from './backup'
import { committed, reducer, safeToSpend, total } from './budget'
import { formatPeso, setAmountsHidden } from './money'
import { seedState } from './seed'
import { dailyBudget, monthPlan, previewPurchase, runway } from './tools'
import type { Bucket, Debt, State } from './types'

const TODAY = '2026-12-11'

const bucket = (over: Partial<Bucket>): Bucket => ({
  id: 'b', name: 'B', category: 'bill', target: 100000, saved: 0, spent: 0,
  walletId: 'gcash', dueDay: 25, dueMonth: 12, dueYear: 2026, ...over,
})
const debt = (over: Partial<Debt>): Debt => ({
  id: 'd', name: 'D', balance: 500000, installment: 100000, paid: 0,
  walletId: 'gcash', dueDay: 20, dueMonth: 12, dueYear: 2026, ...over,
})
const state = (over: Partial<State> = {}): State => ({
  balances: { gcash: 1000000, maya: 0, gotyme: 0, seabank: 0, cash: 0 },
  buckets: [], debts: [], rollovers: [], transfers: [], entries: [], coveredThrough: null,
  settings: defaultSettings(), wants: { cap: 0, left: 0, resetOn: null }, apy: {}, projects: [], ...over,
})

describe('start next month', () => {
  const s = state({
    buckets: [
      bucket({ id: 'rent', saved: 60000 }),
      bucket({ id: 'paidAhead', dueMonth: 1, dueYear: 2027, saved: 5000 }),
      bucket({ id: 'xmas', category: 'event', saved: 70000 }),
    ],
    debts: [debt({ paid: 40000 }), debt({ id: 'done', balance: 0 })],
  })

  it('prepares next month while nothing is behind', () => {
    expect(monthPlan(s, TODAY)).toMatchObject({ month: 1, year: 2027 })
    expect(monthPlan(s, TODAY).items.map((i) => i.id)).toEqual(['rent', 'd'])
  })
  it('catches up to the current month when something is behind', () => {
    expect(monthPlan(s, '2027-01-02')).toMatchObject({ month: 1, year: 2027 })
  })
  it('moves bills and debts, releasing saved money but keeping events and principal', () => {
    const after = reducer(s, { type: 'startMonth', month: 1, year: 2027 })
    expect(after.buckets[0]).toMatchObject({ dueMonth: 1, dueYear: 2027, saved: 0 })
    expect(after.buckets[1]).toEqual(s.buckets[1])
    expect(after.buckets[2]).toEqual(s.buckets[2])
    expect(after.debts[0]).toMatchObject({ dueMonth: 1, dueYear: 2027, paid: 0, balance: 500000 })
    expect(after.debts[1]).toEqual(s.debts[1])
    expect(safeToSpend(after)).toBe(safeToSpend(s) + 60000)
  })
  it('does nothing the second time', () => {
    const once = reducer(s, { type: 'startMonth', month: 1, year: 2027 })
    expect(reducer(once, { type: 'startMonth', month: 1, year: 2027 })).toBe(once)
  })
})

describe('card swipe', () => {
  const swiped = reducer(state(), { type: 'swipe', amount: 250000, label: 'Shoes', today: TODAY })
  it('reserves the money without touching any wallet', () => {
    expect(total(swiped)).toBe(1000000)
    expect(committed(swiped)).toBe(250000)
    expect(safeToSpend(swiped)).toBe(750000)
    expect(swiped.buckets[0]).toMatchObject({ category: 'cover', saved: 250000, target: 250000 })
    expect(swiped.entries[0]).toMatchObject({ kind: 'swipe', label: 'Shoes' })
  })
  it('adds to the same cover bucket and is still recorded past Safe to Spend', () => {
    const again = reducer(swiped, { type: 'swipe', amount: 900000, label: 'TV', today: TODAY })
    expect(again.buckets).toHaveLength(1)
    expect(safeToSpend(again)).toBe(-150000)
  })
  it('paying the card releases the reservation', () => {
    const paid = reducer(swiped, { type: 'expense', amount: 250000, walletId: 'gcash', bucketId: 'cover', label: 'Card', today: TODAY })
    expect(paid.buckets[0]).toMatchObject({ saved: 0, target: 0, spent: 0, dueYear: 2026 })
    expect(safeToSpend(paid)).toBe(750000)
  })
  it('is never borrowed from by the purchase check', () => {
    expect(previewPurchase(swiped, 800000, TODAY).verdict).toBe('no')
  })
})

describe('emergency fund', () => {
  const ef = bucket({ id: 'ef', category: 'emergency', target: 5000000, saved: 3000000, dueDay: 12 })
  it('divides by monthly bills plus installments, rounding down', () => {
    const s = state({ buckets: [ef, bucket({ target: 1249900 })], debts: [debt({ installment: 225000 })] })
    expect(runway(s)).toEqual({ fund: 3000000, essentials: 1474900, months: 2 })
  })
  it('is not treated as a bill that is due', () => {
    expect(dailyBudget(state({ buckets: [ef] }), TODAY).due).toBe(0)
  })
  it('stays put after being spent', () => {
    const after = reducer(state({ buckets: [ef] }), { type: 'expense', amount: 100000, walletId: 'gcash', bucketId: 'ef', label: 'x', today: TODAY })
    expect(after.buckets[0]).toMatchObject({ saved: 2900000, spent: 0, dueMonth: 12 })
  })
})

describe('backup', () => {
  const full = reducer(seedState(TODAY), { type: 'split', amount: 2500000, source: 'gcash', allocations: { rent: 100000 }, today: TODAY })

  it('restores exactly what was saved', () => {
    expect(parseBackup(toBackup(full, TODAY))).toEqual(full)
  })
  it('rejects other files and tampered values', () => {
    expect(parseBackup('not json')).toBeNull()
    expect(parseBackup('{"hello":1}')).toBeNull()
    expect(parseBackup(toBackup(full, TODAY).replace('"gcash": 4345000', '"gcash": "lots"'))).toBeNull()
    expect(parseBackup(toBackup(full, TODAY).replace('"category": "bill"', '"category": "nope"'))).toBeNull()
  })
})

describe('privacy', () => {
  afterEach(() => setAmountsHidden(false))
  it('masks every formatted amount', () => {
    setAmountsHidden(true)
    expect(formatPeso(2500000)).toBe('₱••••')
    expect(formatPeso(-1)).toBe('₱••••')
  })
})
