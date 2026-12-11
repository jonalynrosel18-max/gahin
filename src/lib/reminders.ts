import { owedOn } from './clients'
import { dueDate } from './budget'
import { addDays } from './dates'
import { t } from './i18n'
import { toPlain } from './money'
import type { Centavos, State } from './types'

export interface Reminder {
  title: string
  date: string
  amount: Centavos
  repeat: 'none' | 'monthly' | 'yearly'
  /** The due day as set, which short months can't always hold. */
  day?: number
}

/** Everything with a due date that still involves money, soonest first. */
export function reminders(s: State): (Reminder & { id: string })[] {
  const buckets = s.buckets
    .filter((b) => b.category !== 'emergency' && b.target > 0)
    .map((b) => ({
      id: b.id,
      title: b.category === 'event' ? b.name : t('Pay {name}', { name: b.name }),
      date: dueDate(b),
      amount: b.category === 'cover' ? b.saved : b.target,
      // Annual events come round again, as they do in the app's own calendar.
      repeat: b.category === 'event' ? ('yearly' as const) : ('monthly' as const),
      day: b.dueDay,
    }))
  const debts = s.debts
    .filter((d) => d.balance > 0)
    .map((d) => ({
      id: d.id,
      title: t('Pay {name}', { name: d.name }),
      date: dueDate(d),
      amount: Math.min(d.installment, d.balance),
      repeat: 'monthly' as const,
      day: d.dueDay,
    }))
  const clients = s.projects
    .filter((p) => owedOn(p) > 0)
    .map((p) => ({
      id: p.id,
      title: t('Collect from {name}', { name: p.client }),
      date: p.due,
      amount: owedOn(p),
      repeat: 'none' as const,
    }))
  return [...buckets, ...debts, ...clients].filter((r) => r.amount > 0).sort((a, b) => a.date.localeCompare(b.date))
}

const compact = (iso: string) => iso.replaceAll('-', '')

/** A prefilled "new event" page in Google Calendar. Nothing is sent until the user opens it. */
export function calendarUrl({ title, date, amount, repeat, day = 0 }: Reminder): string {
  const url = new URL('https://calendar.google.com/calendar/render')
  url.searchParams.set('action', 'TEMPLATE')
  url.searchParams.set('text', title)
  url.searchParams.set('dates', `${compact(date)}/${compact(addDays(date, 1))}`)
  url.searchParams.set('details', `₱${toPlain(amount)} · Gahin`)
  if (repeat === 'yearly') url.searchParams.set('recur', 'RRULE:FREQ=YEARLY')
  if (repeat === 'monthly') {
    // Day 29–31 would be skipped in short months, so take the last of those that exists.
    const late = Array.from({ length: Math.max(0, day - 27) }, (_, i) => 28 + i)
    const rule = day > 28 ? `;BYMONTHDAY=${late.join(',')};BYSETPOS=-1` : ''
    url.searchParams.set('recur', `RRULE:FREQ=MONTHLY${rule}`)
  }
  return url.toString()
}
