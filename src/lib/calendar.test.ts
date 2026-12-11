import { describe, expect, it } from 'vitest'
import { available, remaining, reducer, total } from './budget'
import { dayTotals, monthGrid, monthItems } from './calendar'
import { isPayday } from './dates'
import { seedState } from './seed'
import type { Bucket, Debt, State } from './types'

const TODAY = '2026-12-11'
const empty: State = { ...seedState(TODAY), buckets: [], debts: [], projects: [], transfers: [], entries: [] }
const bill: Bucket = {
  id: 'rent', name: 'Rent', category: 'bill', target: 500000, saved: 0, spent: 0,
  walletId: 'gcash', dueDay: 31, dueMonth: 12, dueYear: 2026,
}
const debt: Debt = {
  id: 'loan', name: 'Loan', balance: 250000, installment: 100000, paid: 40000,
  walletId: 'maya', dueDay: 5, dueMonth: 12, dueYear: 2026,
}
const on = (s: State, year: number, month: number) => Object.values(monthItems(s, year, month)).flat()

describe('projecting due dates', () => {
  it('repeats a monthly bill from its current month, clamped to short months', () => {
    const s = { ...empty, buckets: [bill] }
    expect(on(s, 2026, 11)).toHaveLength(0)
    expect(on(s, 2026, 12)[0]).toMatchObject({ date: '2026-12-31', current: true, amount: 500000 })
    expect(on(s, 2027, 2)[0]).toMatchObject({ date: '2027-02-28', current: false })
  })
  it('repeats an event once a year', () => {
    const s = { ...empty, buckets: [{ ...bill, category: 'event' as const, spent: 200000 }] }
    expect(on(s, 2027, 1)).toHaveLength(0)
    expect(on(s, 2026, 12)[0].amount).toBe(300000)
    expect(on(s, 2027, 12)[0]).toMatchObject({ amount: 500000, current: false })
  })
  it('stops a debt when the balance runs out, with the remainder last', () => {
    const s = { ...empty, debts: [debt] }
    const amounts = [[2026, 12], [2027, 1], [2027, 2], [2027, 3]].map(([y, m]) => on(s, y, m)[0]?.amount)
    expect(amounts).toEqual([60000, 100000, 90000, undefined])
  })
  it('shows only what a client still owes, on the deadline', () => {
    const project = { id: 'p', client: 'Ana', name: 'Logo', fee: 100000, walletId: 'gcash' as const, due: '2026-12-20', createdAt: '', payments: [] }
    const s = { ...empty, projects: [project] }
    expect(dayTotals(monthItems(s, 2026, 12)['2026-12-20'])).toEqual({ out: 0, in: 100000 })
    expect(on(s, 2027, 1)).toHaveLength(0)
  })
  it('marks paydays and lays out the month from Sunday', () => {
    expect(['2026-12-15', '2026-12-30', '2027-02-28'].every((date) => isPayday(date))).toBe(true)
    expect(isPayday('2026-12-31')).toBe(false)
    const grid = monthGrid(2026, 12)
    expect(grid.indexOf('2026-12-01')).toBe(2)
    expect(grid).toHaveLength(33)
  })
})

describe('setting money aside for one bucket', () => {
  const s = { ...empty, buckets: [bill], balances: { gcash: 100000, maya: 900000, gotyme: 0, seabank: 0, cash: 0 } }
  const fund = (from: 'gcash' | 'maya', amount: number) => reducer(s, { type: 'fund', id: 'rent', from, amount, today: TODAY })

  it('only reserves when the money is already in the bucket wallet', () => {
    const next = fund('gcash', 100000)
    expect(next.buckets[0].saved).toBe(100000)
    expect(next.balances).toEqual(s.balances)
    expect(next.entries).toHaveLength(0)
    expect(available(next, 'gcash')).toBe(0)
  })
  it('moves it across wallets and logs the transfer', () => {
    const next = fund('maya', 500000)
    expect(next.balances).toMatchObject({ gcash: 600000, maya: 400000 })
    expect(total(next)).toBe(total(s))
    expect(remaining(next, next.buckets[0])).toBe(0)
    expect(next.entries[0]).toMatchObject({ kind: 'transfer', walletId: 'maya', toWalletId: 'gcash', amount: 500000 })
  })
  it('refuses more than is free or still needed', () => {
    expect(fund('gcash', 100001)).toBe(s)
    expect(fund('maya', 500001)).toBe(s)
    expect(fund('maya', 0)).toBe(s)
  })
})
