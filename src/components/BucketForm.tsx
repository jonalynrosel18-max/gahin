import { t } from '../lib/i18n'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { dueDate, perCutoff, reducer, remaining } from '../lib/budget'
import type { Action, BucketInput } from '../lib/budget'
import { MONTHS, cutoffsLeft, formatDay, perMonth } from '../lib/dates'
import { formatPeso } from '../lib/money'
import type { Bucket, Category, State, WalletId } from '../lib/types'
import { DangerButton, Field, MoneyInput, Peso, Segmented, Sheet, WalletSelect, inputClass, primaryButton } from './ui'
import { useFeedback } from './feedback'

export function BucketForm({
  bucket,
  state,
  today,
  dispatch,
  onClose,
}: {
  bucket?: Bucket
  state: State
  today: string
  dispatch: (action: Action) => void
  onClose: () => void
}) {
  const [name, setName] = useState(bucket?.name ?? '')
  const [category, setCategory] = useState<Category>(bucket?.category ?? 'event')
  const [target, setTarget] = useState(bucket?.target ?? 0)
  const [dueMonth, setMonth] = useState(bucket?.dueMonth ?? Number(today.slice(5, 7)))
  const [dueDay, setDay] = useState(String(bucket?.dueDay ?? 15))
  const [walletId, setWallet] = useState<WalletId>(bucket?.walletId ?? 'gotyme')

  const day = Number(dueDay)
  const dayValid = Number.isInteger(day) && day >= 1 && day <= 31
  const isCover = category === 'cover'
  const hasDate = category === 'bill' || category === 'event'
  const input: BucketInput = {
    id: bucket?.id,
    name: name || t('New bucket'),
    category,
    target,
    walletId,
    dueMonth,
    dueDay: day,
  }

  // Preview with the same reducer that will save it, so the numbers can't disagree.
  const preview = target > 0 && dayValid ? reducer(state, { type: 'saveBucket', input, today }) : null
  const next = preview?.buckets.find((b) => (bucket ? b.id === bucket.id : !state.buckets.some((o) => o.id === b.id)))

  const { ask, notify } = useFeedback()

  function submit(e: FormEvent) {
    e.preventDefault()
    ask({
      title: t('Save this bucket?'),
      detail: `${isCover ? input.name : name} · ${formatPeso(target)}`,
      onYes: () => {
        dispatch({ type: 'saveBucket', input: { ...input, name: isCover ? input.name : name }, today })
        notify(t('Bucket saved'))
        onClose()
      },
    })
  }

  return (
    <Sheet title={bucket ? t('Edit bucket') : t('New bucket')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {!isCover && (
          <>
        <Field label={t('Name')}>
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("e.g. Dad's Birthday")}
            maxLength={40}
          />
        </Field>
        <Segmented
          label={t('Category')}
          value={category}
          onChange={setCategory}
          options={[
            ['bill', t('Monthly bill')],
            ['event', t('Annual event')],
            ['emergency', t('Emergency')],
          ]}
        />
        <Field label={t('Target amount')}>
          <MoneyInput label={t('Target amount')} value={target} onChange={setTarget} />
        </Field>
          </>
        )}
        <div className={hasDate ? 'grid grid-cols-2 gap-3' : ''}>
          {hasDate && (
          <Field label={category === 'bill' ? t('Next due month') : t('Target month')}>
            <select className={inputClass} value={dueMonth} onChange={(e) => setMonth(Number(e.target.value))}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
          )}
          {category !== 'emergency' && (
          <Field label={isCover ? t('Statement due day of month') : t('Due day')}>
            <input
              className={`${inputClass} tabular-nums`}
              inputMode="numeric"
              value={dueDay}
              onChange={(e) => setDay(e.target.value.replace(/\D/g, '').slice(0, 2))}
            />
          </Field>
          )}
        </div>
        <WalletSelect label={t('Assigned wallet')} value={walletId} onChange={setWallet} />
        {bucket && bucket.walletId !== walletId && bucket.saved > 0 && (
          <p className="text-xs text-muted">
            {t('{amount} already saved stays where it is — move it with a wallet transfer.', { amount: formatPeso(bucket.saved) })}
          </p>
        )}

        {hasDate && (
        <div aria-live="polite" className="rounded-lg border border-line bg-card p-3 text-sm">
          {!dayValid ? (
            <p className="text-danger">{t('Due day must be between 1 and 31.')}</p>
          ) : preview && next ? (
            <>
              <div className="flex justify-between">
                <span className="text-muted">{state.settings.pay.kind === 'none' ? t('Per week') : t('Per payday')}</span>
                <Peso value={perCutoff(preview, next, today)} className="font-semibold" />
              </div>
              <div className="flex justify-between">
                <span className="text-muted">{t('Per month')}</span>
                <Peso
                  value={Math.min(
                    remaining(preview, next),
                    Math.ceil(perCutoff(preview, next, today) * perMonth(state.settings.pay)),
                  )}
                  className="font-semibold"
                />
              </div>
              <p className="mt-1 text-xs text-muted">
                {t(state.settings.pay.kind === 'none' ? 'Weeks until {date}: {n}' : 'Paydays until {date}: {n}', {
                  date: `${formatDay(dueDate(next))}, ${next.dueYear}`,
                  n: cutoffsLeft(today, dueDate(next), preview.coveredThrough, state.settings.pay),
                })}
              </p>
            </>
          ) : (
            <p className="text-muted">{t('Enter a target to see your contribution.')}</p>
          )}
        </div>
        )}
        {category === 'emergency' && (
          <p className="text-xs text-muted">{t('No deadline. Add to it from Payday Split whenever you can.')}</p>
        )}

        <button type="submit" className={primaryButton} disabled={isCover ? !dayValid : !name.trim() || !preview}>
          {t('Save bucket')}
        </button>
        {bucket && (
          <DangerButton
            label={t('Delete bucket')}
            onClick={() =>
              ask({
                title: t('Delete {name}?', { name: bucket.name }),
                detail: t('Money saved in it returns to Safe to Spend.'),
                yes: t('Delete'),
                danger: true,
                onYes: () => {
                  dispatch({ type: 'deleteBucket', id: bucket.id })
                  notify(t('Bucket deleted'))
                  onClose()
                },
              })
            }
          />
        )}
      </form>
    </Sheet>
  )
}
