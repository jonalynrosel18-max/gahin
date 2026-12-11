import { useState } from 'react'
import { available, remaining } from '../lib/budget'
import type { Action } from '../lib/budget'
import type { DayItem } from '../lib/calendar'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import { WALLET_NAMES } from '../lib/types'
import type { Centavos, State, WalletId } from '../lib/types'
import { Field, MoneyInput, Sheet, WalletSelect, primaryButton } from './ui'
import { useFeedback } from './feedback'

/** Confirms setting money aside for, or paying, one bill, goal or debt on the calendar. */
export function DayActionSheet({
  mode,
  item,
  state,
  today,
  dispatch,
  notify,
  onClose,
}: {
  mode: 'fund' | 'pay'
  item: DayItem
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
  onClose: () => void
}) {
  const bucket = item.kind === 'debt' ? undefined : state.buckets.find((b) => b.id === item.id)
  const debt = item.kind === 'debt' ? state.debts.find((d) => d.id === item.id) : undefined
  const home: WalletId = (bucket ?? debt)?.walletId ?? 'gcash'
  const needed = bucket ? remaining(state, bucket) : 0

  const [walletId, setWallet] = useState<WalletId>(home)
  const [amount, setAmount] = useState<Centavos>(() =>
    mode === 'fund' ? Math.min(needed, available(state, home)) || needed : item.amount,
  )

  const free = mode === 'fund' ? available(state, walletId) : state.balances[walletId]
  const most = mode === 'fund' ? needed : (debt?.balance ?? Infinity)

  const { ask } = useFeedback()

  return (
    <Sheet title={t(mode === 'fund' ? 'Set money aside' : 'Pay')} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          ask({
            title: mode === 'fund' ? t('Set this money aside?') : t('Pay this?'),
            detail: `${item.name} · ${formatPeso(amount)} · ${WALLET_NAMES[walletId]}`,
            onYes: () => {
              if (mode === 'fund') dispatch({ type: 'fund', id: item.id, from: walletId, amount, today })
              else if (debt) dispatch({ type: 'payDebt', id: debt.id, amount, walletId, today })
              else dispatch({ type: 'expense', amount, walletId, bucketId: item.id, label: item.name, today })
              notify(t('Saved {amount}', { amount: formatPeso(amount) }))
              onClose()
            },
          })
        }}
      >
        <p className="text-sm font-semibold">{item.name}</p>
        <Field label={t('Amount')}>
          <MoneyInput label={t('Amount')} value={amount} onChange={setAmount} />
        </Field>
        <WalletSelect label={t('From wallet')} value={walletId} onChange={setWallet} />
        {mode === 'fund' && walletId !== home && (
          <p className="text-xs text-muted">
            {t('Move it in your e-wallet app too: {from} to {to}.', {
              from: WALLET_NAMES[walletId],
              to: WALLET_NAMES[home],
            })}
          </p>
        )}
        {amount > free && (
          <p role="alert" className="text-sm text-danger">
            {mode === 'fund'
              ? t('{wallet} only has {amount} free', { wallet: WALLET_NAMES[walletId], amount: formatPeso(free) })
              : t('{wallet} only has {amount}', { wallet: WALLET_NAMES[walletId], amount: formatPeso(free) })}
          </p>
        )}
        {amount > most && (
          <p role="alert" className="text-sm text-danger">
            {t('Only {amount} is still needed.', { amount: formatPeso(most) })}
          </p>
        )}
        <button type="submit" className={primaryButton} disabled={amount <= 0 || amount > free || amount > most}>
          {t('Confirm')}
        </button>
      </form>
    </Sheet>
  )
}
