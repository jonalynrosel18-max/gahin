import { Plus, X } from 'lucide-react'
import { t } from '../lib/i18n'
import type { PaySchedule } from '../lib/types'
import { Field, inputClass, quietButton } from './ui'

/** How often money arrives, which paces goals and the daily budget. */
export function PayScheduleFields({
  pay,
  today,
  onChange,
}: {
  pay: PaySchedule
  today: string
  onChange: (pay: PaySchedule) => void
}) {
  const options: [PaySchedule['kind'], string][] = [
    ['cutoffs', t('Twice a month (15th and 30th)')],
    ['days', t('My own days of the month')],
    ['weekly', t('Every week')],
    ['biweekly', t('Every 2 weeks')],
    ['none', t('No fixed date')],
  ]
  const setDay = (index: number, day: number) => onChange({ ...pay, days: pay.days.map((d, i) => (i === index ? day : d)) })

  return (
    <div className="space-y-3">
      <Field label={t('How often does money come in?')}>
        <select
          className={inputClass}
          value={pay.kind}
          onChange={(e) => {
            const kind = e.target.value as PaySchedule['kind']
            // Weekly schedules count from a payday; today is the starting guess.
            const weekly = kind === 'weekly' || kind === 'biweekly'
            onChange({ ...pay, kind, anchor: weekly ? today : pay.anchor })
          }}
        >
          {options.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>

      {pay.kind === 'days' && (
        <div className="space-y-2">
          {pay.days.map((day, index) => (
            <div key={index} className="flex gap-2">
              <select
                aria-label={t('Payday {n}', { n: index + 1 })}
                className={inputClass}
                value={day}
                onChange={(e) => setDay(index, Number(e.target.value))}
              >
                {Array.from({ length: 31 }, (_, d) => d + 1).map((d) => (
                  <option key={d} value={d}>
                    {t('Day {n}', { n: d })}
                  </option>
                ))}
              </select>
              {pay.days.length > 1 && (
                <button
                  type="button"
                  aria-label={t('Remove {name}', { name: t('Day {n}', { n: day }) })}
                  className="shrink-0 px-1 text-muted"
                  onClick={() => onChange({ ...pay, days: pay.days.filter((_, i) => i !== index) })}
                >
                  <X size={18} />
                </button>
              )}
            </div>
          ))}
          {pay.days.length < 4 && (
            <button
              type="button"
              className={`${quietButton} w-full`}
              onClick={() => onChange({ ...pay, days: [...pay.days, 5] })}
            >
              <Plus size={14} /> {t('Add a payday')}
            </button>
          )}
        </div>
      )}

      {(pay.kind === 'weekly' || pay.kind === 'biweekly') && (
        <Field label={t('A payday you know')}>
          <input
            type="date"
            className={inputClass}
            value={pay.anchor}
            onChange={(e) => e.target.value && onChange({ ...pay, anchor: e.target.value })}
          />
        </Field>
      )}

      {pay.kind === 'none' && (
        <p className="text-xs text-muted">{t('Log money whenever it arrives. Goals are paced by the week.')}</p>
      )}
    </div>
  )
}
