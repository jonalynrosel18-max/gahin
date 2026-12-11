import type { PaySchedule } from './types'

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const pad = (n: number) => String(n).padStart(2, '0')

/** month is 1-12 */
export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()

/** ISO date with the day clamped to the month's length. ISO strings compare chronologically. */
export const isoDate = (year: number, month: number, day: number) =>
  `${year}-${pad(month)}-${pad(Math.min(day, daysInMonth(year, month)))}`

export const todayISO = (now = new Date()) => isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate())

const parts = (iso: string) => iso.split('-').map(Number) as [number, number, number]

export function daysUntil(from: string, to: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = parts(iso)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((utc(to) - utc(from)) / 86_400_000)
}

export function addMonth(month: number, year: number) {
  return month === 12 ? { dueMonth: 1, dueYear: year + 1 } : { dueMonth: month + 1, dueYear: year }
}

/** The next time this month/day happens, counting today. */
export function nextDueFor(month: number, day: number, today: string) {
  const [year] = parts(today)
  return { dueMonth: month, dueYear: isoDate(year, month, day) < today ? year + 1 : year }
}

/** This month's occurrence of a day, or next month's if it has passed. */
export function nextDayOfMonth(day: number, today: string) {
  const [year, month] = parts(today)
  return isoDate(year, month, day) < today ? addMonth(month, year) : { dueMonth: month, dueYear: year }
}

export const DEFAULT_PAY: PaySchedule = { kind: 'cutoffs', days: [15, 30], anchor: '2026-01-02' }

export const addDays = (iso: string, days: number) => {
  const [y, m, d] = parts(iso)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

const step = (pay: PaySchedule) => (pay.kind === 'biweekly' ? 14 : 7)
const monthDays = (pay: PaySchedule) => (pay.kind === 'days' ? [...pay.days].sort((a, b) => a - b) : [15, 30])

/** How many paydays a month holds, on average. */
export const perMonth = (pay: PaySchedule) =>
  pay.kind === 'cutoffs' || pay.kind === 'days' ? monthDays(pay).length : 52 / 12 / (step(pay) / 7)

export function isPayday(date: string, pay: PaySchedule = DEFAULT_PAY): boolean {
  if (pay.kind === 'none') return false
  if (pay.kind === 'weekly' || pay.kind === 'biweekly') return daysUntil(pay.anchor, date) % step(pay) === 0
  const [year, month] = parts(date)
  // A day the month doesn't have falls on its last day.
  return monthDays(pay).some((day) => isoDate(year, month, day) === date)
}

/**
 * First payday on or after today that hasn't been split yet.
 * With no fixed date there are none, so this is simply a week away.
 */
export function nextPayday(today: string, coveredThrough: string | null, pay: PaySchedule = DEFAULT_PAY): string {
  if (pay.kind === 'none') return addDays(today, 7)
  const from = coveredThrough && coveredThrough >= today ? addDays(coveredThrough, 1) : today
  if (pay.kind === 'weekly' || pay.kind === 'biweekly') {
    const every = step(pay)
    return addDays(pay.anchor, Math.ceil(daysUntil(pay.anchor, from) / every) * every)
  }
  let [year, month] = parts(from)
  for (;;) {
    for (const day of monthDays(pay)) {
      const date = isoDate(year, month, day)
      if (date >= from) return date
    }
    ;({ dueMonth: month, dueYear: year } = addMonth(month, year))
  }
}

/** Paydays (or weeks) left up to the due date. At least 1: something already due must be funded now. */
export function cutoffsLeft(
  today: string,
  due: string,
  coveredThrough: string | null,
  pay: PaySchedule = DEFAULT_PAY,
): number {
  if (pay.kind === 'none') return Math.max(1, Math.ceil(daysUntil(today, due) / 7))
  let count = 0
  let payday = nextPayday(today, coveredThrough, pay)
  while (payday <= due) {
    count++
    payday = nextPayday(today, payday, pay)
  }
  return Math.max(1, count)
}

export function formatDay(iso: string): string {
  const [, month, day] = parts(iso)
  return `${MONTHS[month - 1]} ${day}`
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** "Dec 05, 2026 • 03:04 PM", in the device's own time zone. */
export function formatStamp(at: string): string {
  const d = new Date(at)
  const h = d.getHours()
  return `${MONTHS[d.getMonth()]} ${pad(d.getDate())}, ${d.getFullYear()} • ${pad(h % 12 || 12)}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`
}
