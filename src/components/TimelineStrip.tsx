import { t } from '../lib/i18n'
import { useState } from 'react'
import { MONTHS, daysUntil, nextDueFor } from '../lib/dates'
import { byDue, dueDate } from '../lib/budget'
import { formatPeso } from '../lib/money'
import type { Bucket } from '../lib/types'
import { Peso, card } from './ui'

export function TimelineStrip({ buckets, today }: { buckets: Bucket[]; today: string }) {
  const currentMonth = Number(today.slice(5, 7))
  const [selected, setSelected] = useState(currentMonth)

  const events = buckets.filter((b) => b.category === 'event')
  const shown = events.filter((b) => b.dueMonth === selected).sort(byDue)
  const bills = buckets.filter((b) => b.category === 'bill')
  // Each pill stands for the next time that month comes around.
  const year = nextDueFor(selected, 31, today).dueYear

  return (
    <div>
      <div className="grid grid-cols-6 gap-1.5">
        {MONTHS.map((name, i) => {
          const month = i + 1
          const due = events.filter((b) => b.dueMonth === month)
          const soon = due.some((b) => daysUntil(today, dueDate(b)) <= 30)
          const active = selected === month
          return (
            <button
              key={name}
              type="button"
              aria-pressed={active}
              aria-current={month === currentMonth ? 'date' : undefined}
              aria-label={t('{month}, events due: {n}', { month: name, n: due.length })}
              onClick={() => setSelected(month)}
              className={`flex h-[4.75rem] flex-col items-center justify-center gap-1 rounded-full border transition-colors ${
                active
                  ? 'border-primary bg-primary text-on-primary shadow-md shadow-primary/30'
                  : month === currentMonth
                    ? 'border-2 border-primary bg-card text-primary'
                    : 'border-line bg-card'
              }`}
            >
              <span className="font-display text-sm font-bold uppercase tracking-wider">{name}</span>
              <span className={`text-[10px] leading-none ${active ? 'text-on-primary' : 'text-muted'}`}>
                {nextDueFor(month, 31, today).dueYear}
              </span>
              <span
                aria-hidden
                className={`h-1.5 w-1.5 rounded-full ${
                  !due.length ? 'bg-transparent' : active ? 'bg-tan' : soon ? 'bg-due' : 'bg-moss'
                }`}
              />
            </button>
          )
        })}
      </div>

      <div className={`${card} mt-2 px-4 py-3`}>
        <p className="text-xs text-muted">
          {MONTHS[selected - 1]} {year}
        </p>
        {shown.length === 0 && <p className="py-1 text-sm text-muted">{t('No events due.')}</p>}
        <ul>
          {shown.map((b) => (
            <li key={b.id} className="flex justify-between gap-3 py-1 text-sm">
              <span className="truncate">{b.name}</span>
              <Peso value={b.target} className="font-medium" />
            </li>
          ))}
        </ul>
        {bills.length > 0 && (
          <p className="mt-1 border-t border-line pt-2 text-xs text-muted">
            {t('Plus monthly bills: {n} · {amount}', {
              n: bills.length,
              amount: formatPeso(bills.reduce((sum, b) => sum + b.target, 0)),
            })}
          </p>
        )}
      </div>
    </div>
  )
}
