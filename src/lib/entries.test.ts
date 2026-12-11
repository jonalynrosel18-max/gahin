import { describe, expect, it } from 'vitest'
import { defaultSettings, parseState } from './backup'
import { reducer, safeToSpend } from './budget'
import type { Action } from './budget'
import { dayLog, todaySpending } from './tools'
import type { Bucket, State } from './types'

const TODAY = '2026-12-11'

const bucket = (over: Partial<Bucket>): Bucket => ({
  id: 'b', name: 'B', category: 'bill', target: 100000, saved: 0, spent: 0,
  walletId: 'gcash', dueDay: 25, dueMonth: 12, dueYear: 2026, ...over,
})

const state = (buckets: Bucket[] = []): State => ({
  balances: { gcash: 1000000, maya: 0, gotyme: 0, seabank: 0, cash: 0 },
  buckets, debts: [], rollovers: [], transfers: [], entries: [], coveredThrough: null,
  settings: defaultSettings(), wants: { cap: 50000, left: 50000, resetOn: null }, apy: {}, projects: [],
})

const run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s)
const spend = (amount: number, over: object = {}): Action =>
  ({ type: 'expense', amount, walletId: 'gcash', label: 'Food', today: TODAY, ...over }) as Action
const remove = (s: State, index = 0) => reducer(s, { type: 'deleteEntry', id: s.entries[index].id })
const edit = (s: State, over: object, index = 0) => {
  const e = s.entries[index]
  return reducer(s, {
    type: 'editEntry', id: e.id, amount: e.amount, walletId: e.walletId, toWalletId: e.toWalletId,
    label: e.label, date: e.date, ...over,
  } as Action)
}
/** Everything but the ledger, which is what undoing has to give back. */
const money = ({ balances, buckets, wants }: State) => ({ balances, buckets, wants })

describe('deleting a logged entry', () => {
  it.each([
    ['a plain expense', state(), spend(5000)],
    ['a wants expense', state(), spend(5000, { wants: true })],
    ['a paid bill', state([bucket({ saved: 100000 })]), spend(100000, { bucketId: 'b' })],
    ['part of an event', state([bucket({ category: 'event', saved: 40000 })]), spend(30000, { bucketId: 'b' })],
    ['a finished event', state([bucket({ category: 'event', saved: 40000, spent: 80000 })]), spend(30000, { bucketId: 'b' })],
    ['income', state(), { type: 'income', amount: 7000, walletId: 'maya', label: 'Gift', today: TODAY } as Action],
    ['a transfer', state(), { type: 'transfer', amount: 7000, from: 'gcash', to: 'maya', today: TODAY } as Action],
  ])('puts everything back after %s', (_, before, action) => {
    const after = run(before, action)
    expect(after).not.toBe(before)
    const undone = remove(after)
    expect(money(undone)).toEqual(money(before))
    expect(undone.entries).toEqual([])
  })

  it('takes a card swipe back out of the cover bucket', () => {
    const one = run(state(), { type: 'swipe', amount: 3000, label: 'Shoes', today: TODAY })
    const two = run(one, { type: 'swipe', amount: 2000, label: 'Bag', today: TODAY })
    const undone = remove(two)
    expect(undone.buckets[0]).toMatchObject({ saved: 3000, target: 3000 })
  })

  it('only steps a bill back by the month it added', () => {
    const paidTwice = run(state([bucket({})]), spend(1000, { bucketId: 'b' }), spend(2000, { bucketId: 'b' }))
    expect(paidTwice.buckets[0]).toMatchObject({ dueMonth: 2, dueYear: 2027 })
    expect(remove(paidTwice, 1).buckets[0]).toMatchObject({ dueMonth: 1, dueYear: 2027 })
  })

  it('leaves wants alone once a new week has started', () => {
    const s = run(state(), spend(5000, { wants: true }), { type: 'resetWants', today: '2026-12-18' })
    expect(remove(s).wants.left).toBe(50000)
    expect(remove(s).balances.gcash).toBe(1000000)
  })

  it('refuses when the money has already moved on', () => {
    const got = run(state(), { type: 'income', amount: 7000, walletId: 'maya', label: 'Gift', today: TODAY })
    const gone = run(got, spend(7000, { walletId: 'maya' }))
    expect(remove(gone, 1)).toBe(gone)
    const paid = run(
      state(),
      { type: 'swipe', amount: 3000, label: 'Shoes', today: TODAY },
      spend(3000, { bucketId: 'cover' }),
    )
    expect(remove(paid, 1)).toBe(paid)
  })

  it('leaves records made by the app itself alone', () => {
    const s = run(state(), { type: 'setBalance', walletId: 'gcash', amount: 5, today: TODAY })
    expect(remove(s)).toBe(s)
    expect(reducer(s, { type: 'deleteEntry', id: 'nothing' })).toBe(s)
  })
})

describe('editing a logged entry', () => {
  it('corrects the amount, wallet, note and date in place', () => {
    const s = run(state(), spend(500), spend(5000))
    const start = { ...s, balances: { ...s.balances, cash: 10000 } }
    const next = edit(start, { amount: 800, walletId: 'cash', label: 'Fare', date: '2026-12-10' })
    expect(next.balances).toMatchObject({ gcash: 1000000 - 500, cash: 10000 - 800 })
    expect(next.entries[0]).toMatchObject({
      id: start.entries[0].id, amount: 800, walletId: 'cash', label: 'Fare', date: '2026-12-10',
    })
    expect(next.entries[1]).toBe(start.entries[1])
  })

  it('keeps a bill paid once, and still undoable', () => {
    const before = state([bucket({ saved: 100000 })])
    const next = edit(run(before, spend(90000, { bucketId: 'b' })), { amount: 95000 })
    expect(next.buckets[0]).toMatchObject({ saved: 5000, dueMonth: 1 })
    expect(money(remove(next))).toEqual(money(before))
  })

  it('does not charge the new week for last week’s want', () => {
    const s = run(state(), spend(5000, { wants: true }), { type: 'resetWants', today: '2026-12-18' })
    const next = edit(s, { amount: 6000 })
    expect(next.wants.left).toBe(50000)
    expect(next.entries[0].category).toBe('wants')
  })

  it('changes nothing when the new amount is not affordable or invalid', () => {
    const s = run(state(), spend(5000))
    expect(edit(s, { amount: 99999999 })).toBe(s)
    expect(edit(s, { amount: 0 })).toBe(s)
    expect(edit(s, { date: 'yesterday' })).toBe(s)
  })

  it('survives a backup and restore', () => {
    const s = run(state([bucket({ saved: 100000 })]), spend(100000, { bucketId: 'b' }), spend(100, { wants: true }))
    expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s)
    const broken = { ...s, entries: [{ ...s.entries[0], undo: { wants: -1 } }] }
    expect(parseState(broken)).toBeNull()
  })
})

describe('backdating', () => {
  it('does not take a want from a week that started later', () => {
    const s = run(state(), { type: 'resetWants', today: TODAY }, spend(5000, { wants: true, today: '2026-12-01' }))
    expect(s.wants.left).toBe(50000)
    expect(s.entries[0]).toMatchObject({ date: '2026-12-01', category: 'wants' })
  })
  it('dates a card swipe without moving its due date', () => {
    const s = run(state(), { type: 'swipe', amount: 100, label: 'x', today: TODAY, date: '2026-10-01' })
    expect(s.entries[0].date).toBe('2026-10-01')
    expect(s.buckets[0]).toMatchObject({ dueMonth: 12, dueYear: 2026 })
  })
})

describe('daily spending', () => {
  const s = run(
    state([bucket({ saved: 30000 })]),
    spend(1000, { today: '2026-12-10' }),
    spend(30000, { bucketId: 'b' }),
    spend(2000),
    { type: 'income', amount: 9000, walletId: 'gcash', label: 'Gift', today: TODAY },
    { type: 'setBalance', walletId: 'cash', amount: 500, today: TODAY },
  )

  it('groups spending by day, newest first, without income or corrections', () => {
    const days = dayLog(s.entries)
    expect(days.map((d) => [d.date, d.total, d.entries.length])).toEqual([
      [TODAY, 32000, 2],
      ['2026-12-10', 1000, 1],
    ])
  })

  it('counts only what came out of Safe to Spend against the daily limit', () => {
    const today = todaySpending(s, TODAY)
    expect(today.total).toBe(32000)
    expect(today.fromSafe).toBe(2000)
  })

  it('keeps the limit steady while the day’s money is spent', () => {
    const start = state()
    const limit = todaySpending(start, TODAY).limit
    const later = run(start, spend(2000))
    expect(todaySpending(later, TODAY).limit).toBe(limit)
    expect(safeToSpend(later)).toBe(safeToSpend(start) - 2000)
  })
})
