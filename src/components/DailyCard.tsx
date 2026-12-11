import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { Action } from '../lib/budget'
import { formatDay } from '../lib/dates'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import { dayLog, todaySpending } from '../lib/tools'
import type { Entry, State } from '../lib/types'
import { EntryRow } from './EntryRow'
import { EntrySheet } from './EntrySheet'
import { Peso, Progress, Sheet, card, quietButton } from './ui'

const SHOWN = 5
const DAYS = 14

/** Today's expenses against the daily limit, with the earlier days one tap away. */
export function DailyCard({
  state,
  today,
  dispatch,
  onAdd,
}: {
  state: State
  today: string
  dispatch: (action: Action) => void
  onAdd: () => void
}) {
  const [history, setHistory] = useState(false)
  const [days, setDays] = useState(DAYS)
  const [editing, setEditing] = useState<Entry | null>(null)
  const { entries, total, fromSafe, limit, left } = todaySpending(state, today)
  const log = dayLog(state.entries)

  return (
    <section aria-label={t('Daily expenses')} className={card}>
      <div className="space-y-2 px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted">{t('Spent today')}</p>
            <p className="text-2xl font-semibold">
              <Peso value={total} />
            </p>
          </div>
          <button type="button" className={quietButton} onClick={onAdd}>
            <Plus size={14} /> {t('Add expense')}
          </button>
        </div>
        <Progress value={fromSafe} max={limit || fromSafe} />
        <p className={`text-xs ${left < 0 ? 'font-medium text-danger' : 'text-muted'}`}>
          {left < 0
            ? t('Over today’s {limit} budget by {amount}', { limit: formatPeso(limit), amount: formatPeso(-left) })
            : t('{amount} left of today’s {limit} budget', { amount: formatPeso(left), limit: formatPeso(limit) })}
        </p>
        {total > fromSafe && (
          <p className="text-xs text-muted">{t('{amount} of today’s spending was already set aside', { amount: formatPeso(total - fromSafe) })}</p>
        )}
      </div>

      {entries.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {entries.slice(0, SHOWN).map((e) => (
            <EntryRow key={e.id} entry={e} onEdit={setEditing} dated={false} />
          ))}
        </ul>
      )}
      {log.length > 0 && (
        <button type="button" className="w-full border-t border-line px-4 py-3 text-left text-sm font-medium" onClick={() => setHistory(true)}>
          {t('Daily history')} →
        </button>
      )}

      {history && (
        <Sheet title={t('Daily expenses')} onClose={() => setHistory(false)}>
          <div className="space-y-3">
            {log.length === 0 && <p className="text-sm text-muted">{t('No spending logged yet.')}</p>}
            {log.slice(0, days).map((day) => (
              <div key={day.date} className="space-y-1">
                <p className="flex justify-between gap-3 text-sm font-semibold">
                  <span>{day.date === today ? t('Today') : formatDay(day.date)}</span>
                  <Peso value={day.total} />
                </p>
                <ul className={`${card} divide-y divide-line`}>
                  {day.entries.map((e) => (
                    <EntryRow key={e.id} entry={e} onEdit={setEditing} dated={false} />
                  ))}
                </ul>
              </div>
            ))}
            {log.length > days && (
              <button type="button" className={`${quietButton} w-full`} onClick={() => setDays(days + DAYS)}>
                {t('Show more')}
              </button>
            )}
          </div>
        </Sheet>
      )}
      {editing && (
        <EntrySheet entry={editing} state={state} today={today} dispatch={dispatch} onClose={() => setEditing(null)} />
      )}
    </section>
  )
}
