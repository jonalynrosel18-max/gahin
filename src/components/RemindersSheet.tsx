import { Check } from 'lucide-react'
import { useState } from 'react'
import { formatDay } from '../lib/dates'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import { calendarUrl, reminders } from '../lib/reminders'
import type { State } from '../lib/types'
import { useFeedback } from './feedback'
import { Sheet, card, quietButton } from './ui'

/** Hands due dates to Google Calendar, which can notify while this app is closed. */
export function RemindersSheet({ state, onClose }: { state: State; onClose: () => void }) {
  const { ask } = useFeedback()
  // Only for this visit: the app can't know what was actually saved in the calendar.
  const [opened, setOpened] = useState<string[]>([])
  const list = reminders(state)
  const repeats = { none: t('Once'), monthly: t('Repeats monthly'), yearly: t('Repeats yearly') }

  return (
    <Sheet title={t('Phone reminders')} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-muted">
          {t('Add each one to Google Calendar, then tap Save there. Your phone will remind you even when Gahin is closed.')}
        </p>
        {list.length === 0 ? (
          <p className="text-sm text-muted">{t('Nothing with a due date yet.')}</p>
        ) : (
          <ul className={`${card} divide-y divide-line`}>
            {list.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.title}</p>
                  <p className="text-xs text-muted">
                    {formatDay(r.date)}, {r.date.slice(0, 4)} · {formatPeso(r.amount)} · {repeats[r.repeat]}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={t('Add {name} to calendar', { name: r.title })}
                  className={quietButton}
                  onClick={() =>
                    ask({
                      title: t('Add to Google Calendar?'),
                      detail: t('The name, date and amount of “{name}” are sent to Google.', { name: r.title }),
                      onYes: () => {
                        window.open(calendarUrl(r), '_blank', 'noopener')
                        setOpened((ids) => [...ids, r.id])
                      },
                    })
                  }
                >
                  {opened.includes(r.id) && <Check size={14} aria-hidden />}
                  {t('Add')}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">
          {t('Add each one only once, or you will get two reminders. If a date or amount changes, edit it in Google Calendar too.')}
        </p>
      </div>
    </Sheet>
  )
}
