import { useState } from 'react'
import type { Action } from '../lib/budget'
import { t } from '../lib/i18n'
import { WALLET_NAMES } from '../lib/types'
import type { Centavos, State, WalletId } from '../lib/types'
import { Field, MoneyInput, Sheet, primaryButton } from './ui'
import { useFeedback } from './feedback'
import { formatPeso } from '../lib/money'

export function BalanceSheet({
  walletId,
  state,
  today,
  dispatch,
  notify,
  onClose,
}: {
  walletId: WalletId
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
  onClose: () => void
}) {
  const [amount, setAmount] = useState<Centavos>(state.balances[walletId])
  const wallet = WALLET_NAMES[walletId]

  const { ask } = useFeedback()

  return (
    <Sheet title={t('Set {wallet} balance', { wallet })} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          ask({
            title: t('Change the {wallet} balance?', { wallet }),
            detail: formatPeso(amount),
            onYes: () => {
              dispatch({ type: 'setBalance', walletId, amount, today })
              notify(t('Balance updated'))
              onClose()
            },
          })
        }}
      >
        <Field label={t('Balance shown in your app')}>
          <MoneyInput label={t('Balance shown in your app')} value={amount} onChange={setAmount} />
        </Field>
        <p className="text-xs text-muted">
          {t('The difference is listed in your activity as a correction. It does not count as spending.')}
        </p>
        <button type="submit" className={primaryButton}>
          {t('Save')}
        </button>
      </form>
    </Sheet>
  )
}
