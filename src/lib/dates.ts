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

/** First 15th or 30th (end of February) on or after today that hasn't been split yet. */
export function nextPayday(today: string, coveredThrough: string | null): string {
  let [year, month] = parts(today)
  for (;;) {
    for (const day of [15, 30]) {
      const date = isoDate(year, month, day)
      if (date >= today && (!coveredThrough || date > coveredThrough)) return date
    }
    ;({ dueMonth: month, dueYear: year } = addMonth(month, year))
  }
}

/** Paydays left up to the due date. At least 1: something already due must be funded now. */
export function cutoffsLeft(today: string, due: string, coveredThrough: string | null): number {
  let count = 0
  let payday = nextPayday(today, coveredThrough)
  while (payday <= due) {
    count++
    payday = nextPayday(today, payday)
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
