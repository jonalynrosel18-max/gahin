import { Bell, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { DayActionSheet } from '../components/DayActionSheet'
import { PaymentSheet } from '../components/PaymentSheet'
import { RemindersSheet } from '../components/RemindersSheet'
import { Peso, card, quietButton } from '../components/ui'
import { remaining } from '../lib/budget'
import type { Action } from '../lib/budget'
import { dayTotals, monthGrid, monthItems } from '../lib/calendar'
import type { DayItem, DayItemKind } from '../lib/calendar'
import { MONTHS, addMonth, isPayday, isoDate } from '../lib/dates'
import { t } from '../lib/i18n'
import type { State } from '../lib/types'

type Dot = 'out' | 'debt' | 'in'
const DOT: Record<Dot, string> = { out: 'bg-[#D97706]', debt: 'bg-[#DC2626]', in: 'bg-[#059669]' }
const dotFor = (kind: DayItemKind): Dot => (kind === 'debt' ? 'debt' : kind === 'client' ? 'in' : 'out')
const smallButton = `${quietButton} h-8 px-2.5 text-xs`

export function Calendar({
  state,
  today,
  dispatch,
  notify,
}: {
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
}) {
  const [selected, setSelected] = useState(today)
  const [action, setAction] = useState<{ mode: 'fund' | 'pay' | 'collect'; item: DayItem } | null>(null)
  const [reminding, setReminding] = useState(false)

  const [year, month, day] = selected.split('-').map(Number)
  const days = monthItems(state, year, month)
  const items = days[selected] ?? []
  const totals = dayTotals(items)
  const weekdays = [t('Sun'), t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat')]
  const kinds: Record<DayItemKind, string> = {
    bill: t('Bill'),
    event: t('Event'),
    cover: t('Card statement'),
    debt: t('Debt'),
    client: t('Client due'),
  }
  const project = action?.mode === 'collect' ? state.projects.find((p) => p.id === action.item.id) : undefined

  const step = (by: 1 | -1) => {
    const next =
      by === 1
        ? addMonth(month, year)
        : month === 1
          ? { dueMonth: 12, dueYear: year - 1 }
          : { dueMonth: month - 1, dueYear: year }
    const first = isoDate(next.dueYear, next.dueMonth, 1)
    setSelected(today.startsWith(first.slice(0, 8)) ? today : first)
  }

  return (
    <div className="space-y-3">
      <button type="button" className={`${quietButton} w-full`} onClick={() => setReminding(true)}>
        <Bell size={14} /> {t('Phone reminders')}
      </button>
      {reminding && <RemindersSheet state={state} onClose={() => setReminding(false)} />}

      <div className="flex items-center justify-between">
        <button type="button" aria-label={t('Previous month')} onClick={() => step(-1)} className={quietButton}>
          <ChevronLeft size={18} />
        </button>
        <p className="font-display text-base font-bold uppercase tracking-[0.2em] text-primary" aria-live="polite">
          {MONTHS[month - 1]} {year}
        </p>
        <button type="button" aria-label={t('Next month')} onClick={() => step(1)} className={quietButton}>
          <ChevronRight size={18} />
        </button>
      </div>

      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-muted">
        {(
          [
            ['out', t('Bills and events')],
            ['debt', t('Debts')],
            ['in', t('Paydays and client dues')],
          ] as const
        ).map(([dot, label]) => (
          <li key={dot} className="flex items-center gap-1.5">
            <span aria-hidden className={`h-2 w-2 rounded-full ${DOT[dot]}`} />
            {label}
          </li>
        ))}
      </ul>

      <div className={`${card} grid grid-cols-7 gap-1 p-2 text-center`}>
        {weekdays.map((name) => (
          <span key={name} className="py-1 text-[11px] font-semibold uppercase text-muted">
            {name}
          </span>
        ))}
        {monthGrid(year, month).map((date, i) => {
          if (!date) return <span key={`blank-${i}`} />
          const list = days[date] ?? []
          const dots = (['out', 'debt', 'in'] as const).filter(
            (dot) => list.some((x) => dotFor(x.kind) === dot) || (dot === 'in' && isPayday(date, state.settings.pay)),
          )
          const number = Number(date.slice(8))
          return (
            <button
              key={date}
              type="button"
              aria-pressed={date === selected}
              aria-current={date === today ? 'date' : undefined}
              aria-label={t('{month} {day}, items due: {n}', { month: MONTHS[month - 1], day: number, n: list.length })}
              onClick={() => setSelected(date)}
              className={`flex h-12 flex-col items-center justify-center gap-1 rounded-lg border-2 ${
                date === selected ? 'border-primary bg-primary/10' : 'border-transparent'
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-sm tabular-nums ${
                  date === today ? 'bg-primary font-semibold text-on-primary' : ''
                }`}
              >
                {number}
              </span>
              <span aria-hidden className="flex h-1.5 gap-0.5">
                {dots.map((dot) => (
                  <span key={dot} className={`h-1.5 w-1.5 rounded-full ${DOT[dot]}`} />
                ))}
              </span>
            </button>
          )
        })}
      </div>

      <section aria-label={t('Daily summary')} className={card}>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <h2 className="text-sm font-semibold">
            {weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]}, {MONTHS[month - 1]} {day}, {year}
          </h2>
          {isPayday(selected, state.settings.pay) && (
            <span className="shrink-0 rounded-full bg-[#059669] px-2 py-0.5 text-xs font-semibold text-white">
              {state.settings.pay.kind === 'cutoffs' ? t('Payday cutoff') : t('Payday')}
            </span>
          )}
        </div>
        <dl className="grid grid-cols-2 divide-x divide-line border-t border-line">
          <div className="px-4 py-3">
            <dt className="text-xs text-muted">{t('Bills and goals due')}</dt>
            <dd className="text-lg font-semibold">
              <Peso value={totals.out} />
            </dd>
          </div>
          <div className="px-4 py-3">
            <dt className="text-xs text-muted">{t('Clients owe you')}</dt>
            <dd className="text-lg font-semibold">
              <Peso value={totals.in} />
            </dd>
          </div>
        </dl>
        <ul className="divide-y divide-line border-t border-line">
          {items.length === 0 && <li className="px-4 py-3 text-sm text-muted">{t('Nothing due on this day.')}</li>}
          {items.map((item) => {
            const bucket = item.kind === 'debt' || item.kind === 'client' ? undefined : state.buckets.find((b) => b.id === item.id)
            const needs = bucket ? remaining(state, bucket) : 0
            return (
              <li key={`${item.kind}-${item.id}`} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2">
                    <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[dotFor(item.kind)]}`} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-muted">
                        {kinds[item.kind]}
                        {item.current && bucket && needs === 0 && ` · ${t('Funded')}`}
                        {!item.current && ` · ${t('Upcoming')}`}
                      </p>
                    </div>
                  </div>
                  <Peso value={item.amount} className="shrink-0 text-sm font-semibold" />
                </div>
                {item.current && (
                  <div className="mt-2 flex justify-end gap-2">
                    {needs > 0 && (
                      <button type="button" className={smallButton} onClick={() => setAction({ mode: 'fund', item })}>
                        + {t('Fund')}
                      </button>
                    )}
                    {item.kind === 'client' ? (
                      <button type="button" className={smallButton} onClick={() => setAction({ mode: 'collect', item })}>
                        + {t('Collect')}
                      </button>
                    ) : (
                      <button type="button" className={smallButton} onClick={() => setAction({ mode: 'pay', item })}>
                        {t('Pay')}
                      </button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      {action && action.mode !== 'collect' && (
        <DayActionSheet
          mode={action.mode}
          item={action.item}
          state={state}
          today={today}
          dispatch={dispatch}
          notify={notify}
          onClose={() => setAction(null)}
        />
      )}
      {project && (
        <PaymentSheet
          project={project}
          today={today}
          dispatch={dispatch}
          notify={notify}
          onClose={() => setAction(null)}
        />
      )}
    </div>
  )
}
