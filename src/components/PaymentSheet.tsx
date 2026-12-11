import { useEffect, useState } from 'react'
import type { Action } from '../lib/budget'
import { owedOn } from '../lib/clients'
import { formatStamp } from '../lib/dates'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import { WALLET_NAMES } from '../lib/types'
import type { Centavos, Project, WalletId } from '../lib/types'
import { Field, MoneyInput, Sheet, WalletSelect, inputClass, primaryButton } from './ui'
import { useFeedback } from './feedback'

export function PaymentSheet({
  project,
  today,
  dispatch,
  notify,
  onClose,
}: {
  project: Project
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
  onClose: () => void
}) {
  const owed = owedOn(project)
  const [amount, setAmount] = useState<Centavos>(owed)
  const [walletId, setWallet] = useState<WalletId>(project.walletId)
  const [note, setNote] = useState('')
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const { ask } = useFeedback()

  return (
    <Sheet title={t('Log payment')} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          ask({
            title: t('Log this payment?'),
            detail: `${project.client} · ${formatPeso(amount)} · ${WALLET_NAMES[walletId]}`,
            onYes: () => {
              // Stamped at the moment of confirming, not when the sheet opened.
              dispatch({ type: 'logPayment', id: project.id, amount, walletId, note, now: new Date().toISOString(), today })
              notify(t('Saved {amount}', { amount: formatPeso(amount) }))
              onClose()
            },
          })
        }}
      >
        <p className="text-sm font-semibold">
          {project.client} · {project.name}
        </p>
        <p className="text-xs text-muted">{t('Recording at {date}', { date: formatStamp(now.toISOString()) })}</p>
        <Field label={t('Amount')}>
          <MoneyInput label={t('Payment amount')} value={amount} onChange={setAmount} />
        </Field>
        <WalletSelect label={t('Into wallet')} value={walletId} onChange={setWallet} />
        <Field label={t('Reference note (optional)')}>
          <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={60} />
        </Field>
        {amount > owed && (
          <p role="alert" className="text-sm text-danger">
            {t('Only {amount} is still needed.', { amount: formatPeso(owed) })}
          </p>
        )}
        <button type="submit" className={primaryButton} disabled={amount <= 0 || amount > owed}>
          {t('Confirm payment')}
        </button>
      </form>
    </Sheet>
  )
}
