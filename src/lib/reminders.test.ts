import { describe, expect, it } from 'vitest'
import { reminders, calendarUrl } from './reminders'
import { seedState } from './seed'
import type { Bucket, State } from './types'

const bucket = (over: Partial<Bucket>): Bucket => ({
  id: 'b', name: 'Meralco', category: 'bill', target: 280000, saved: 0, spent: 0,
  walletId: 'gcash', dueDay: 22, dueMonth: 12, dueYear: 2026, ...over,
})
const state = (over: Partial<State>): State => ({ ...seedState('2026-12-11'), buckets: [], debts: [], projects: [], ...over })

describe('reminders', () => {
  it('lists what has a date and money still involved, soonest first', () => {
    const list = reminders(
      state({
        buckets: [
          bucket({ id: 'wed', name: 'Wedding', category: 'event', dueMonth: 6, dueYear: 2027 }),
          bucket({}),
          bucket({ id: 'ef', category: 'emergency' }),
          bucket({ id: 'card', category: 'cover', saved: 0, target: 0 }),
        ],
        debts: [
          { id: 'd', name: 'Loan', balance: 0, installment: 100, paid: 0, walletId: 'gcash', dueDay: 5, dueMonth: 1, dueYear: 2027 },
        ],
      }),
    )
    expect(list.map((r) => [r.id, r.date, r.repeat])).toEqual([
      ['b', '2026-12-22', 'monthly'],
      ['wed', '2027-06-22', 'yearly'],
    ])
  })
})

describe('calendar link', () => {
  const link = (over: object) =>
    new URL(calendarUrl({ title: 'Pay Meralco & more', date: '2026-12-31', amount: 280050, repeat: 'none', ...over }))

  it('opens a one-day event on the due date', () => {
    const url = link({})
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render')
    expect(url.searchParams.get('action')).toBe('TEMPLATE')
    expect(url.searchParams.get('text')).toBe('Pay Meralco & more')
    expect(url.searchParams.get('dates')).toBe('20261231/20270101')
    expect(url.searchParams.get('details')).toBe('₱2800.50 · Gahin')
    expect(url.searchParams.has('recur')).toBe(false)
  })
  it('repeats monthly or yearly', () => {
    expect(link({ date: '2026-12-22', repeat: 'monthly' }).searchParams.get('recur')).toBe('RRULE:FREQ=MONTHLY')
    expect(link({ repeat: 'yearly' }).searchParams.get('recur')).toBe('RRULE:FREQ=YEARLY')
  })
  it('uses the last day of short months for a late due day', () => {
    const recur = link({ date: '2026-11-30', day: 31, repeat: 'monthly' }).searchParams.get('recur')
    expect(recur).toBe('RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1')
  })
})
