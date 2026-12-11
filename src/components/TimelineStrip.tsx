import { t } from '../lib/i18n'
import { useEffect, useRef, useState } from 'react'
import { MONTHS, daysUntil, nextDueFor } from '../lib/dates'
import { byDue, dueDate } from '../lib/budget'
import { formatPeso } from '../lib/money'
import type { Bucket } from '../lib/types'
import { Peso, card } from './ui'

export function TimelineStrip({ buckets, today }: { buckets: Bucket[]; today: string }) {
  const currentMonth = Number(today.slice(5, 7))
  const [selected, setSelected] = useState(currentMonth)
  const stripRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const strip = stripRef.current!
    const pill = strip.children[currentMonth - 1] as HTMLElement
    strip.scrollLeft = pill.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + pill.clientWidth / 2
  }, [currentMonth])

  const events = buckets.filter((b) => b.category === 'event')
  const shown = events.filter((b) => b.dueMonth === selected).sort(byDue)
  const bills = buckets.filter((b) => b.category === 'bill')
  // Each pill stands for the next time that month comes around.
  const year = nextDueFor(selected, 31, today).dueYear

  return (
    <div>
      <div ref={stripRef} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
        {MONTHS.map((name, i) => {
          const month = i + 1
          const due = events.filter((b) => b.dueMonth === month)
          const soon = due.some((b) => daysUntil(today, dueDate(b)) <= 30)
          return (
            <button
              key={name}
              type="button"
              aria-pressed={selected === month}
              aria-label={t('{month}, events due: {n}', { month: name, n: due.length })}
              onClick={() => setSelected(month)}
              className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border text-sm font-medium ${
                selected === month ? 'border-primary bg-primary text-on-primary' : 'border-line bg-card'
              }`}
            >
              {name}
              <span
                aria-hidden
                className={`h-1.5 w-1.5 rounded-full ${
                  !due.length ? 'bg-transparent' : selected === month ? 'bg-tan' : soon ? 'bg-due' : 'bg-moss'
                }`}
              />
            </button>
          )
        })}
      </div>

      <div className={`${card} mt-1 px-4 py-3`}>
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
