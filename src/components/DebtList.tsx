import { t } from '../lib/i18n'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { dueDate } from '../lib/budget'
import type { Action } from '../lib/budget'
import { formatDay } from '../lib/dates'
import { formatPeso } from '../lib/money'
import { WALLET_NAMES } from '../lib/types'
import type { Centavos, Debt, State, WalletId } from '../lib/types'
import { DangerButton, Field, MoneyInput, Peso, Sheet, WalletSelect, card, inputClass, primaryButton, quietButton } from './ui'
import { useFeedback } from './feedback'

type Props = { state: State; today: string; dispatch: (action: Action) => void }

export function DebtList({ state, today, dispatch, onChooseRollover }: Props & { onChooseRollover: () => void }) {
  const [paying, setPaying] = useState<Debt | null>(null)
  const [editing, setEditing] = useState<Debt | 'new' | null>(null)
  const { ask, notify } = useFeedback()
  // Snowball order: smallest balance first, paid-off ones last.
  const debts = [...state.debts].sort((a, b) => (a.balance || Infinity) - (b.balance || Infinity))
  const owed = debts.reduce((n, d) => n + d.balance, 0)

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {t('Snowball: pay the smallest first. Still owed: {amount}', { amount: formatPeso(owed) })}
      </p>

      {state.rollovers.length > 0 && (
        <button type="button" onClick={onChooseRollover} className={`${card} w-full p-4 text-left text-sm`}>
          <span className="font-semibold text-sage-ink">
            {t('{amount} / month freed up', { amount: formatPeso(state.rollovers[0].amount) })}
          </span>
          <span className="block text-muted">{t('Tap to choose where it goes next.')}</span>
        </button>
      )}

      {debts.length === 0 && <p className="py-6 text-center text-sm text-muted">{t('No debts. Nice!')}</p>}
      {debts.map((d, i) => (
        <div key={d.id} className={`${card} p-4`}>
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 truncate text-sm font-semibold">{d.name}</p>
            {d.balance === 0 ? (
              <span className="text-sm font-medium text-sage-ink">{t('Paid off!')}</span>
            ) : (
              <Peso value={d.balance} className="text-sm font-semibold" />
            )}
          </div>
          {d.balance > 0 && (
            <p className="mt-0.5 text-xs text-muted">
              {t('{amount} / month', { amount: formatPeso(d.installment) })} · {WALLET_NAMES[d.walletId]} ·{' '}
              {t('due {date}', { date: formatDay(dueDate(d)) })}
              {d.paid > 0 && ` · ${t('{amount} paid', { amount: formatPeso(d.paid) })}`}
              {i === 0 && ` · ${t('Pay this first')}`}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            {d.balance > 0 ? (
              <>
                <button type="button" className={quietButton} onClick={() => setPaying(d)}>
                  {t('Pay')}
                </button>
                <button type="button" className={quietButton} onClick={() => setEditing(d)}>
                  {t('Edit')}
                </button>
              </>
            ) : (
              <button type="button" className={quietButton} onClick={() =>
                  ask({
                    title: t('Remove {name}?', { name: d.name }),
                    yes: t('Remove'),
                    danger: true,
                    onYes: () => {
                      dispatch({ type: 'deleteDebt', id: d.id })
                      notify(t('Debt removed'))
                    },
                  })
                }
              >
                {t('Remove')}
              </button>
            )}
          </div>
        </div>
      ))}
      <button type="button" onClick={() => setEditing('new')} className={`${quietButton} h-11 w-full`}>
        <Plus size={16} /> {t('Add debt')}
      </button>

      {paying && <PayDebt debt={paying} state={state} today={today} dispatch={dispatch} onClose={() => setPaying(null)} />}
      {editing && (
        <DebtForm
          debt={editing === 'new' ? undefined : editing}
          today={today}
          dispatch={dispatch}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

function PayDebt({ debt, state, today, dispatch, onClose }: Props & { debt: Debt; onClose: () => void }) {
  const [amount, setAmount] = useState<Centavos>(Math.min(debt.installment - debt.paid, debt.balance))
  const [walletId, setWallet] = useState<WalletId>(debt.walletId)
  const { ask, notify } = useFeedback()
  const error =
    amount > debt.balance
      ? t('You only owe {amount}.', { amount: formatPeso(debt.balance) })
      : amount > state.balances[walletId]
        ? t('{wallet} only has {amount}', { wallet: WALLET_NAMES[walletId], amount: formatPeso(state.balances[walletId]) })
        : ''

  return (
    <Sheet title={t('Pay: {name}', { name: debt.name })} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          ask({
            title: t('Pay this?'),
            detail: `${debt.name} · ${formatPeso(amount)} · ${WALLET_NAMES[walletId]}`,
            onYes: () => {
              dispatch({ type: 'payDebt', id: debt.id, amount, walletId, today })
              notify(t('{amount} paid', { amount: formatPeso(amount) }))
              onClose()
            },
          })
        }}
      >
        <Field label={t('Amount')}>
          <MoneyInput label={t('Payment amount')} value={amount} onChange={setAmount} />
        </Field>
        <WalletSelect label={t('From wallet')} value={walletId} onChange={setWallet} />
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" className={primaryButton} disabled={amount <= 0 || !!error}>
          {t('Save payment')}
        </button>
      </form>
    </Sheet>
  )
}

function DebtForm({ debt, today, dispatch, onClose }: Omit<Props, 'state'> & { debt?: Debt; onClose: () => void }) {
  const [name, setName] = useState(debt?.name ?? '')
  const [balance, setBalance] = useState(debt?.balance ?? 0)
  const [installment, setInstallment] = useState(debt?.installment ?? 0)
  const [dueDay, setDay] = useState(String(debt?.dueDay ?? 15))
  const [walletId, setWallet] = useState<WalletId>(debt?.walletId ?? 'gcash')
  const day = Number(dueDay)
  const valid = name.trim() && balance > 0 && installment > 0 && day >= 1 && day <= 31

  const { ask, notify } = useFeedback()

  function submit(e: FormEvent) {
    e.preventDefault()
    ask({
      title: t('Save this debt?'),
      detail: `${name} · ${formatPeso(balance)}`,
      onYes: () => {
        dispatch({ type: 'saveDebt', input: { id: debt?.id, name, balance, installment, walletId, dueDay: day }, today })
        notify(t('Debt saved'))
        onClose()
      },
    })
  }

  return (
    <Sheet title={debt ? t('Edit debt') : t('Add debt')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={t('Name')}>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </Field>
        <Field label={t('Balance still owed')}>
          <MoneyInput label={t('Balance still owed')} value={balance} onChange={setBalance} />
        </Field>
        <Field label={t('Monthly installment')}>
          <MoneyInput label={t('Monthly installment')} value={installment} onChange={setInstallment} />
        </Field>
        <Field label={t('Due day of month (1–31)')}>
          <input
            className={`${inputClass} tabular-nums`}
            inputMode="numeric"
            value={dueDay}
            onChange={(e) => setDay(e.target.value.replace(/\D/g, '').slice(0, 2))}
          />
        </Field>
        <WalletSelect label={t('Usually paid from')} value={walletId} onChange={setWallet} />
        <button type="submit" className={primaryButton} disabled={!valid}>
          {t('Save debt')}
        </button>
        {debt && (
          <DangerButton
            label={t('Delete')}
            onClick={() =>
              ask({
                title: t('Delete {name}?', { name: debt.name }),
                yes: t('Delete'),
                danger: true,
                onYes: () => {
                  dispatch({ type: 'deleteDebt', id: debt.id })
                  notify(t('Debt removed'))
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
