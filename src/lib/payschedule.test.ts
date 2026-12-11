import { describe, expect, it } from 'vitest'
import { parseState } from './backup'
import { reducer } from './budget'
import { DEFAULT_PAY, cutoffsLeft, isPayday, nextPayday, perMonth } from './dates'
import { seedState } from './seed'
import { dailyBudget } from './tools'
import type { PaySchedule, State } from './types'

const TODAY = '2026-12-11'
const of = (kind: PaySchedule['kind'], more: Partial<PaySchedule> = {}): PaySchedule => ({ ...DEFAULT_PAY, kind, ...more })
const seed = seedState(TODAY)
const withPay = (pay: PaySchedule) => reducer(seed, { type: 'setSettings', patch: { pay } })

describe('chosen days of the month', () => {
  const pay = of('days', { days: [20, 5] })
  it('goes through them in order and across months', () => {
    expect(nextPayday(TODAY, null, pay)).toBe('2026-12-20')
    expect(nextPayday(TODAY, '2026-12-20', pay)).toBe('2027-01-05')
    expect(cutoffsLeft(TODAY, '2027-01-25', null, pay)).toBe(3)
  })
  it('uses the last day when a month is too short', () => {
    expect(isPayday('2027-02-28', of('days', { days: [31] }))).toBe(true)
  })
})

describe('weekly and fortnightly pay', () => {
  it('counts from a known payday, before or after it', () => {
    const weekly = of('weekly', { anchor: '2026-12-04' })
    expect(nextPayday(TODAY, null, weekly)).toBe('2026-12-11')
    expect(nextPayday(TODAY, '2026-12-11', weekly)).toBe('2026-12-18')
    expect(isPayday('2026-11-27', weekly)).toBe(true)
    const biweekly = of('biweekly', { anchor: '2027-01-01' })
    expect(nextPayday(TODAY, null, biweekly)).toBe('2026-12-18')
    expect(isPayday('2026-12-25', biweekly)).toBe(false)
    expect(Math.round(perMonth(biweekly) * 10)).toBe(22)
  })
})

describe('no fixed date', () => {
  const pay = of('none')
  it('paces by the week and marks no paydays', () => {
    expect(isPayday('2026-12-15', pay)).toBe(false)
    expect(cutoffsLeft(TODAY, '2027-01-08', null, pay)).toBe(4)
    expect(dailyBudget(withPay(pay), TODAY)).toMatchObject({ payday: '2026-12-18', days: 7 })
  })
  it('never counts a split as an early payday', () => {
    const next = reducer(withPay(pay), { type: 'split', amount: 100000, source: 'gcash', allocations: {}, today: TODAY })
    expect(next.coveredThrough).toBeNull()
  })
})

describe('changing the schedule', () => {
  it('forgets what the old one had covered, and other settings keep it', () => {
    const s: State = { ...seed, coveredThrough: '2026-12-15' }
    expect(reducer(s, { type: 'setSettings', patch: { pay: of('weekly') } }).coveredThrough).toBeNull()
    expect(reducer(s, { type: 'setSettings', patch: { lang: 'en' } }).coveredThrough).toBe('2026-12-15')
  })
  it('older saved data gets the 15th and 30th, and a bad schedule is refused', () => {
    const { pay: _, ...old } = seed.settings
    expect(parseState({ ...seed, settings: old })?.settings.pay).toEqual(DEFAULT_PAY)
    expect(parseState({ ...seed, settings: { ...seed.settings, pay: of('days', { days: [] }) } })).toBeNull()
  })
})
