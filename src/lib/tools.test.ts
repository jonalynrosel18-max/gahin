import { defaultSettings } from './backup'
import { describe, expect, it } from 'vitest'
import { committed, perCutoff, reducer, safeToSpend, total } from './budget'
import { parseSms } from './sms'
import { bonusPlan, dailyBudget, percentOf, previewPurchase } from './tools'
import type { Bucket, Debt, State } from './types'

const TODAY = '2026-12-11'

const bucket = (over: Partial<Bucket>): Bucket => ({
  id: 'b', name: 'B', category: 'event', target: 100000, saved: 0, spent: 0,
  walletId: 'gotyme', dueDay: 25, dueMonth: 12, dueYear: 2026, ...over,
})
const debt = (over: Partial<Debt>): Debt => ({
  id: 'd', name: 'D', balance: 200000, installment: 100000, paid: 0,
  walletId: 'gcash', dueDay: 20, dueMonth: 12, dueYear: 2026, ...over,
})
const state = (over: Partial<State> = {}): State => ({
  balances: { gcash: 1000000, maya: 0, gotyme: 0, seabank: 0, cash: 0 },
  buckets: [], debts: [], rollovers: [], transfers: [], entries: [], coveredThrough: null, settings: defaultSettings(), wants: { cap: 0, left: 0, resetOn: null }, apy: {}, projects: [], ...over,
})

describe('tithe', () => {
  it('takes a percentage to the nearest centavo', () => {
    expect(percentOf(2500000, 10)).toBe(250000)
    expect(percentOf(12345, 15)).toBe(1852)
  })
})

describe('daily budget', () => {
  it('spreads Safe to Spend over the days until payday', () => {
    expect(dailyBudget(state(), TODAY)).toMatchObject({ days: 4, payday: '2026-12-15', due: 0, perDay: 250000 })
  })
  it('first sets aside unfunded dues that fall before payday', () => {
    const s = state({
      buckets: [bucket({ target: 100000, dueDay: 13 })],
      debts: [debt({ dueDay: 14 }), debt({ id: 'later', dueDay: 20 })],
    })
    expect(dailyBudget(s, TODAY)).toMatchObject({ due: 200000, perDay: 200000 })
  })
  it('runs to the following payday once this one is split', () => {
    expect(dailyBudget(state({ coveredThrough: '2026-12-15' }), TODAY)).toMatchObject({ days: 19, payday: '2026-12-30' })
  })
})

describe('purchase check', () => {
  const s = state({
    buckets: [bucket({ id: 'soon', saved: 100000 }), bucket({ id: 'late', saved: 300000, target: 400000, dueMonth: 5, dueYear: 2027 })],
  })
  it('only lowers the daily budget while the price fits', () => {
    const p = previewPurchase(s, 200000, TODAY)
    expect(p).toMatchObject({ verdict: 'fits', before: 150000, after: 100000, delayed: [] })
  })
  it('borrows from the latest-due bucket first', () => {
    const p = previewPurchase(s, 700000, TODAY)
    expect(p.verdict).toBe('delays')
    expect(p.after).toBe(0)
    expect(p.delayed.map((d) => [d.bucket.id, d.taken])).toEqual([['late', 100000]])
  })
  it('says no when even the buckets cannot cover it', () => {
    expect(previewPurchase(s, 1000001, TODAY).verdict).toBe('no')
  })
})

describe('debts', () => {
  it('moves to next month once the installment is paid', () => {
    const s = state({ debts: [debt({})] })
    const half = reducer(s, { type: 'payDebt', id: 'd', amount: 40000, walletId: 'gcash', today: TODAY })
    expect(half.debts[0]).toMatchObject({ balance: 160000, paid: 40000, dueMonth: 12 })
    const full = reducer(half, { type: 'payDebt', id: 'd', amount: 60000, walletId: 'gcash', today: TODAY })
    expect(full.debts[0]).toMatchObject({ balance: 100000, paid: 0, dueMonth: 1, dueYear: 2027 })
    expect(full.rollovers).toEqual([])
  })
  it('asks where the installment goes when a debt reaches zero', () => {
    const s = state({ debts: [debt({}), debt({ id: 'e', balance: 500000 })], buckets: [bucket({ dueMonth: 1, dueYear: 2027, dueDay: 30 })] })
    const paid = reducer(s, { type: 'payDebt', id: 'd', amount: 200000, walletId: 'gcash', today: TODAY })
    expect(paid.rollovers).toEqual([{ id: 'd', name: 'D', amount: 100000 }])

    const toDebt = reducer(paid, { type: 'rollover', id: 'd', to: { kind: 'debt', id: 'e' } })
    expect(toDebt.debts[1].installment).toBe(200000)
    expect(toDebt.rollovers).toEqual([])

    const toGoal = reducer(paid, { type: 'rollover', id: 'd', to: { kind: 'bucket', id: 'b' } })
    // 4 cutoffs share ₱1,000, plus half of the freed ₱1,000 a month.
    expect(perCutoff(toGoal, toGoal.buckets[0], TODAY)).toBe(75000)
  })
  it('refuses to overpay', () => {
    const s = state({ debts: [debt({})] })
    expect(reducer(s, { type: 'payDebt', id: 'd', amount: 200001, walletId: 'gcash', today: TODAY })).toBe(s)
  })
})

describe('13th month', () => {
  const s = state({
    debts: [debt({ id: 'big', balance: 800000 }), debt({ id: 'small', balance: 200000 })],
    buckets: [bucket({ id: 'xmas', target: 500000 }), bucket({ id: 'trip', target: 900000, walletId: 'gcash', dueMonth: 8, dueYear: 2027 })],
  })

  it('plans tithe first, then smallest debt first', () => {
    expect(bonusPlan(s, 1000000, true, 'debts')).toEqual({ tithe: 100000, shares: { small: 200000, big: 700000 }, leftover: 0 })
  })
  it('plans goals soonest first', () => {
    expect(bonusPlan(s, 1000000, false, 'goals')).toEqual({ tithe: 0, shares: { xmas: 500000, trip: 500000 }, leftover: 0 })
  })
  it('applies the debt plan to the ledger', () => {
    const after = reducer(s, { type: 'bonus', amount: 1000000, walletId: 'maya', tithe: true, plan: 'debts', today: TODAY })
    expect(after.balances.maya).toBe(0)
    expect(total(after)).toBe(total(s))
    expect(after.debts.map((d) => d.balance)).toEqual([100000, 0])
    expect(after.rollovers.map((r) => r.id)).toEqual(['small'])
  })
  it('reserves the goal plan and queues transfers', () => {
    const after = reducer(s, { type: 'bonus', amount: 1000000, walletId: 'gcash', tithe: false, plan: 'goals', today: TODAY })
    expect(committed(after)).toBe(1000000)
    expect(safeToSpend(after)).toBe(safeToSpend(s))
    expect(after.transfers).toMatchObject([{ from: 'gcash', to: 'gotyme' }])
    expect(after.coveredThrough).toBeNull()
  })
})

describe('MariBank messages', () => {
  it('maps the new name to the SeaBank wallet', () => {
    expect(parseSms('PHP 50 paid via MariBank')?.walletId).toBe('seabank')
  })
})
