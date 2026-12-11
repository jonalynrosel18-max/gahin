import { t } from '../lib/i18n'
import { useState } from 'react'
import { dueDate } from '../lib/budget'
import type { Action } from '../lib/budget'
import { MONTHS, addMonth, formatDay } from '../lib/dates'
import { formatPeso } from '../lib/money'
import { monthPlan } from '../lib/tools'
import type { State } from '../lib/types'
import { Segmented, Sheet, card, primaryButton } from './ui'
import { useFeedback } from './feedback'

export function StartMonthSheet({
  state,
  today,
  dispatch,
  notify,
  onClose,
}: {
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
  onClose: () => void
}) {
  const [year, month] = today.split('-').map(Number)
  const next = addMonth(month, year)
  const options = [
    { id: 'this', month, year },
    { id: 'next', month: next.dueMonth, year: next.dueYear },
  ]
  const [choice, setChoice] = useState(() => (monthPlan(state, today).month === month ? 'this' : 'next'))
  const target = options.find((o) => o.id === choice)!
  const { items } = monthPlan(state, target)
  const released = state.buckets
    .filter((b) => b.category === 'bill' && items.some((i) => i.id === b.id))
    .reduce((n, b) => n + b.saved, 0)

  const { ask } = useFeedback()

  return (
    <Sheet title={t('Start Next Month')} onClose={onClose}>
      <div className="space-y-3">
        <Segmented
          label={t('Month to start')}
          value={choice}
          onChange={setChoice}
          options={options.map((o) => [o.id, `${MONTHS[o.month - 1]} ${o.year}`])}
        />
        {items.length === 0 ? (
          <p className={`${card} p-4 text-sm text-muted`}>
            {t('Nothing to move — every bill and debt is already in {month} or later.', { month: MONTHS[target.month - 1] })}
          </p>
        ) : (
          <>
            <p className="text-sm">
              {t("These haven't been paid in the app. They move to {month} and start again at zero:", {
                month: MONTHS[target.month - 1],
              })}
            </p>
            <ul className={`${card} divide-y divide-line`}>
              {items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3 px-4 py-2 text-sm">
                  <span className="truncate">{i.name}</span>
                  <span className="shrink-0 text-muted">{t('due {date}', { date: formatDay(dueDate(i)) })}</span>
                </li>
              ))}
            </ul>
            {released > 0 && (
              <p className="text-sm text-muted">
                {t('{amount} saved for these bills returns to Safe to Spend.', { amount: formatPeso(released) })}
              </p>
            )}
            <p className="text-xs text-muted">{t('Annual events, card cover and debt balances stay as they are.')}</p>
          </>
        )}
        <button
          type="button"
          className={primaryButton}
          disabled={items.length === 0}
          onClick={() => {
            const month = `${MONTHS[target.month - 1]} ${target.year}`
            ask({
              title: t('Start {month}', { month }) + '?',
              detail: t('Unpaid bills and debts move to that month.'),
              onYes: () => {
                dispatch({ type: 'startMonth', month: target.month, year: target.year })
                notify(t('Started {month}', { month }))
                onClose()
              },
            })
          }}
        >
          {t('Start {month}', { month: MONTHS[target.month - 1] })}
        </button>
      </div>
    </Sheet>
  )
}
