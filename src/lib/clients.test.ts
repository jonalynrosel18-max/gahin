import { describe, expect, it } from 'vitest'
import { parseState } from './backup'
import { reducer, safeToSpend, total } from './budget'
import { formatStamp } from './dates'
import { seedState } from './seed'
import { dueStatus, paidOn, receivables } from './clients'

const TODAY = '2026-12-11'
const NOW = '2026-12-11T06:05:00.000Z'
const base = { ...seedState(TODAY), projects: [] }
const input = { client: 'Ana', name: 'Website', fee: 2000000, walletId: 'gcash' as const, due: '2026-12-20' }
const create = (amount: number, credit = true) =>
  reducer(base, { type: 'saveProject', input, downpayment: { amount, credit }, now: NOW, today: TODAY })

describe('creating a project', () => {
  it('stamps it, and a downpayment credits the wallet and the ledger', () => {
    const s = create(500000)
    expect(s.projects[0].createdAt).toBe(NOW)
    expect(s.projects[0].payments[0]).toMatchObject({ amount: 500000, at: NOW, credited: true })
    expect(s.balances.gcash).toBe(base.balances.gcash + 500000)
    expect(s.entries[0]).toMatchObject({ kind: 'income', amount: 500000, label: 'Ana · Website' })
  })
  it('leaves the wallet alone when the money is already counted', () => {
    const s = create(500000, false)
    expect(paidOn(s.projects[0])).toBe(500000)
    expect(total(s)).toBe(total(base))
    expect(s.entries).toHaveLength(0)
  })
  it('rejects missing names, no fee, and a downpayment above the fee', () => {
    for (const bad of [{ ...input, client: ' ' }, { ...input, name: '' }, { ...input, fee: 0 }])
      expect(reducer(base, { type: 'saveProject', input: bad, now: NOW, today: TODAY })).toBe(base)
    expect(create(2000001)).toBe(base)
  })
})

describe('editing and deleting', () => {
  const s = create(500000)
  const id = s.projects[0].id
  it('keeps payments and the creation stamp, and the fee cannot drop below what was paid', () => {
    const edited = reducer(s, { type: 'saveProject', input: { ...input, id, fee: 900000 }, now: 'later', today: TODAY })
    expect(edited.projects[0]).toMatchObject({ fee: 900000, createdAt: NOW })
    expect(edited.projects[0].payments).toHaveLength(1)
    expect(total(edited)).toBe(total(s))
    expect(reducer(s, { type: 'saveProject', input: { ...input, id, fee: 400000 }, now: NOW, today: TODAY })).toBe(s)
  })
  it('deleting keeps the money and the ledger', () => {
    const gone = reducer(s, { type: 'deleteProject', id })
    expect(gone.projects).toHaveLength(0)
    expect(total(gone)).toBe(total(s))
    expect(gone.entries).toHaveLength(1)
  })
})

describe('payments', () => {
  const s = create(500000)
  const id = s.projects[0].id
  const pay = (amount: number) =>
    reducer(s, { type: 'logPayment', id, amount, walletId: 'maya', note: ' Final ', now: NOW, today: TODAY })
  it('credits the chosen wallet and adds to Safe to Spend only now', () => {
    expect(safeToSpend(base)).toBe(safeToSpend(reducer(base, { type: 'saveProject', input, now: NOW, today: TODAY })))
    const paid = pay(1500000)
    expect(paid.balances.maya).toBe(s.balances.maya + 1500000)
    expect(safeToSpend(paid)).toBe(safeToSpend(s) + 1500000)
    expect(paid.projects[0].payments[1]).toMatchObject({ note: 'Final', walletId: 'maya', at: NOW })
    expect(receivables(paid)).toEqual({ fee: 2000000, paid: 2000000, owed: 0 })
  })
  it('cannot pay more than what is owed', () => {
    expect(pay(1500001)).toBe(s)
    expect(pay(0)).toBe(s)
  })
  it('undo takes the money and the ledger line back out', () => {
    const paid = pay(100000)
    const undone = reducer(paid, { type: 'undoPayment', id, paymentId: paid.projects[0].payments[1].id })
    expect(undone.balances).toEqual(s.balances)
    expect(undone.entries).toEqual(s.entries)
    expect(undone.projects).toEqual(s.projects)
  })
  it('undo is refused when the wallet no longer holds the money', () => {
    const spent = { ...s, balances: { ...s.balances, gcash: 100 } }
    const paymentId = s.projects[0].payments[0].id
    expect(reducer(spent, { type: 'undoPayment', id, paymentId })).toBe(spent)
  })
})

describe('due badge and stamps', () => {
  const p = create(0).projects[0]
  it('counts down, then goes overdue, until fully paid', () => {
    expect(dueStatus(p, '2026-12-11')).toEqual({ kind: 'soon', days: 9 })
    expect(dueStatus(p, '2026-12-20')).toEqual({ kind: 'today', days: 0 })
    expect(dueStatus(p, '2026-12-21')).toEqual({ kind: 'overdue', days: -1 })
    expect(dueStatus(create(2000000).projects[0], '2027-01-01').kind).toBe('paid')
  })
  it('formats the local date and time', () => {
    expect(formatStamp(new Date(2026, 11, 5, 15, 4).toISOString())).toBe('Dec 05, 2026 • 03:04 PM')
    expect(formatStamp(new Date(2026, 0, 31, 0, 0).toISOString())).toBe('Jan 31, 2026 • 12:00 AM')
  })
})

describe('saved data', () => {
  it('older backups load with no projects, and bad ones are refused', () => {
    const { projects, ...old } = base
    expect(parseState(old)!.projects).toEqual([])
    const s = create(500000)
    expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s)
    expect(parseState({ ...s, projects: [{ ...s.projects[0], payments: 'x' }] })).toBeNull()
  })
})
