import { useState } from 'react'
import { reducer } from '../lib/budget'
import type { Action } from '../lib/budget'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import type { Entry, State } from '../lib/types'
import { useFeedback } from './feedback'
import { DangerButton, Field, MoneyInput, Sheet, WalletSelect, inputClass, primaryButton } from './ui'

/** Correct or remove something logged by hand. */
export function EntrySheet({
  entry,
  state,
  today,
  dispatch,
  onClose,
}: {
  entry: Entry
  state: State
  today: string
  dispatch: (action: Action) => void
  onClose: () => void
}) {
  const [amount, setAmount] = useState(entry.amount)
  const [walletId, setWallet] = useState(entry.walletId)
  const [toWalletId, setToWallet] = useState(entry.toWalletId)
  const [label, setLabel] = useState(entry.label)
  const [date, setDate] = useState(entry.date)
  const { ask, notify } = useFeedback()

  const remove: Action = { type: 'deleteEntry', id: entry.id }
  const save: Action = { type: 'editEntry', id: entry.id, amount, walletId, toWalletId, label: label.trim() || entry.label, date }
  // The rules decide, so the buttons and the reducer can't disagree.
  const locked = reducer(state, remove) === state
  const invalid = !date || date > today || reducer(state, save) === state
  const detail = `${entry.label} · ${formatPeso(entry.amount)}`

  return (
    <Sheet title={t('Edit entry')} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          ask({
            title: t('Save these changes?'),
            detail: `${label.trim() || entry.label} · ${formatPeso(amount)}`,
            onYes: () => {
              dispatch(save)
              notify(t('Entry updated'))
              onClose()
            },
          })
        }}
      >
        <Field label={t('Amount')}>
          <MoneyInput label={t('Amount')} value={amount} onChange={setAmount} />
        </Field>
        <Field label={t('Date')}>
          <input type="date" className={inputClass} max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {entry.kind !== 'swipe' && (
          <WalletSelect label={entry.kind === 'income' ? t('Into wallet') : t('From wallet')} value={walletId} onChange={setWallet} />
        )}
        {toWalletId && <WalletSelect label={t('To wallet')} value={toWalletId} onChange={setToWallet} />}
        <Field label={t('Note')}>
          <input className={inputClass} value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} />
        </Field>

        {(locked || (invalid && amount > 0)) && (
          <p role="alert" className="text-sm text-danger">
            {locked
              ? t('This money has already been moved or spent, so it can’t be changed.')
              : t('Check the amount, date and wallet. There may not be enough money.')}
          </p>
        )}
        <button type="submit" className={primaryButton} disabled={invalid}>
          {t('Save changes')}
        </button>
        {!locked && (
          <DangerButton
            label={t('Delete entry')}
            onClick={() =>
              ask({
                title: t('Delete this entry?'),
                detail,
                yes: t('Delete'),
                danger: true,
                onYes: () => {
                  dispatch(remove)
                  notify(t('Entry deleted'))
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
