import { t } from '../lib/i18n'
import { useState } from 'react'
import type { Action } from '../lib/budget'
import { formatPeso } from '../lib/money'
import { WALLET_NAMES } from '../lib/types'
import type { Bucket, Centavos, State, WalletId } from '../lib/types'
import { Field, MoneyInput, Sheet, WalletSelect, primaryButton } from './ui'
import { useFeedback } from './feedback'

export function PayCardSheet({
  bucket,
  state,
  today,
  dispatch,
  notify,
  onClose,
}: {
  bucket: Bucket
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
  onClose: () => void
}) {
  const [amount, setAmount] = useState<Centavos>(bucket.saved)
  const [walletId, setWallet] = useState<WalletId>(bucket.walletId)
  const short = amount > state.balances[walletId]

  const { ask } = useFeedback()

  return (
    <Sheet title={t('Pay card')} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          ask({
            title: t('Pay this?'),
            detail: `${bucket.name} · ${formatPeso(amount)} · ${WALLET_NAMES[walletId]}`,
            onYes: () => {
              dispatch({ type: 'expense', amount, walletId, bucketId: bucket.id, label: t('Card / BNPL payment'), today })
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
        {short && (
          <p role="alert" className="text-sm text-danger">
            {t('{wallet} only has {amount}', { wallet: WALLET_NAMES[walletId], amount: formatPeso(state.balances[walletId]) })}
          </p>
        )}
        <button type="submit" className={primaryButton} disabled={amount <= 0 || short}>
          {t('Save payment')}
        </button>
      </form>
    </Sheet>
  )
}
