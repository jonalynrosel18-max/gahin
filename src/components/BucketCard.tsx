import { t } from '../lib/i18n'
import { dueDate, pendingFor, perCutoff, remaining } from '../lib/budget'
import { MONTHS, daysUntil, formatDay } from '../lib/dates'
import { formatPeso } from '../lib/money'
import { WALLET_NAMES } from '../lib/types'
import type { Bucket, State } from '../lib/types'
import { Peso, Progress, card } from './ui'

export function BucketCard({
  bucket,
  state,
  today,
  onEdit,
}: {
  bucket: Bucket
  state: State
  today: string
  onEdit: () => void
}) {
  const funded = bucket.saved + bucket.spent
  const left = remaining(state, bucket)
  const pending = pendingFor(state, bucket.id)
  const days = daysUntil(today, dueDate(bucket))
  const isCover = bucket.category === 'cover'
  const isEmergency = bucket.category === 'emergency'

  return (
    <button type="button" onClick={onEdit} className={`${card} block w-full p-4 text-left`}>
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 truncate text-sm font-semibold">{bucket.name}</span>
        <span className="shrink-0 rounded-md border border-line px-1.5 py-0.5 text-xs text-muted tabular-nums">
          {isEmergency ? t('Anytime') : `${MONTHS[bucket.dueMonth - 1]} ${bucket.dueYear}`}
        </span>
      </span>
      <span className="mt-0.5 block text-xs text-muted">
        {WALLET_NAMES[bucket.walletId]}
        {!isEmergency && (
          <>
            {' · '}
            <span className={days <= 7 && (left > 0 || (isCover && bucket.saved > 0)) ? 'font-medium text-due' : ''}>
              {t(days < 0 && (left > 0 || bucket.saved > 0) ? 'overdue since {date}' : 'due {date}', { date: formatDay(dueDate(bucket)) })}
            </span>
          </>
        )}
      </span>

      <span className="mt-3 block">
        <Progress value={funded} max={bucket.target} />
      </span>
      <span className="mt-2 flex justify-between text-sm">
        <span>
          <Peso value={funded} className="font-medium" />
          <span className="text-muted">
            {' / '}
            <Peso value={bucket.target} />
          </span>
        </span>
        {bucket.spent > 0 && (
          <span className="text-muted">{t('{amount} spent', { amount: formatPeso(bucket.spent) })}</span>
        )}
      </span>

      <span className="mt-1 block text-xs">
        {isCover ? (
          <span className="text-muted">
            {t(bucket.saved > 0 ? 'Reserved for your statement' : 'Nothing swiped right now')}
          </span>
        ) : isEmergency && left > 0 ? (
          <span className="text-muted">
            {t('{amount} to your goal', { amount: formatPeso(left) })}
          </span>
        ) : left > 0 ? (
          <span className="text-muted">
            {state.settings.pay.kind === 'none'
              ? t('Save {amount} / week to hit goal', { amount: formatPeso(perCutoff(state, bucket, today)) })
              : t('Save {amount} / payday to hit goal', { amount: formatPeso(perCutoff(state, bucket, today)) })}
          </span>
        ) : pending ? (
          <span className="text-muted">
            {t('{amount} waiting for transfer', { amount: formatPeso(pending) })}
          </span>
        ) : (
          <span className="font-medium text-sage-ink">{t('Fully funded')}</span>
        )}
      </span>
      {!!bucket.boost && (
        <span className="mt-1 block text-xs text-sage-ink">
          {t('+{amount} / month from a paid-off debt', { amount: formatPeso(bucket.boost) })}
        </span>
      )}
    </button>
  )
}
