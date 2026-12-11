import { useState } from 'react'
import type { Action } from '../lib/budget'
import { t } from '../lib/i18n'
import { formatPeso } from '../lib/money'
import { interestEarned, interestEstimate, interestOnBuckets } from '../lib/tools'
import { WALLET_IDS, WALLET_NAMES } from '../lib/types'
import type { Centavos, State, WalletId } from '../lib/types'
import { Field, MoneyInput, SectionTitle, Sheet, WalletSelect, card, primaryButton, quietButton } from './ui'
import { Draft } from './Draft'
import { useFeedback } from './feedback'

export function SavingsYield({
  state,
  today,
  dispatch,
  notify,
}: {
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
}) {
  const [logging, setLogging] = useState(false)
  const [walletId, setWallet] = useState<WalletId>('seabank')
  const [amount, setAmount] = useState<Centavos>(0)
  const year = today.slice(0, 4)
  const { ask } = useFeedback()

  return (
    <section className="space-y-2">
      <SectionTitle>{t('Savings interest')}</SectionTitle>
      <ul className={`${card} divide-y divide-line`}>
        {WALLET_IDS.filter((id) => id !== 'cash').map((id) => (
          <li key={id} className="flex items-center justify-between gap-3 px-4 py-2">
            <div className="min-w-0">
              <p className="text-sm font-medium">{WALLET_NAMES[id]}</p>
              <p className="text-xs text-muted">
                {t('≈ {amount} / month · {parked} from buckets', {
                  amount: formatPeso(interestEstimate(state, id)),
                  parked: formatPeso(interestOnBuckets(state, id)),
                })}
              </p>
            </div>
            <label className="flex shrink-0 items-center gap-1 text-sm text-muted">
              <Draft
                value={state.apy[id] ?? 0}
                onSave={(rate) => dispatch({ type: 'setApy', walletId: id, rate })}
              >
                {(rate, setRate) => (
                  <input
                    aria-label={t('Yearly interest rate for {wallet}', { wallet: WALLET_NAMES[id] })}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step="0.1"
                    className="h-9 w-16 rounded-lg border border-line bg-card px-2 text-right text-ink"
                    value={rate || ''}
                    placeholder="0"
                    onChange={(e) => setRate(Number(e.target.value))}
                  />
                )}
              </Draft>
              %
            </label>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {t('Interest logged in {year}: {amount}', { year, amount: formatPeso(interestEarned(state, year)) })}
        </p>
        <button type="button" className={quietButton} onClick={() => setLogging(true)}>
          {t('Log interest')}
        </button>
      </div>
      <p className="text-xs text-muted">
        {t('Estimates are before tax. Rates are yours to set; check what your bank pays now.')}
      </p>

      {logging && (
        <Sheet title={t('Log interest')} onClose={() => setLogging(false)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              ask({
                title: t('Log this interest?'),
                detail: `${formatPeso(amount)} · ${WALLET_NAMES[walletId]}`,
                onYes: () => {
                  dispatch({ type: 'income', amount, walletId, label: t('Interest'), interest: true, today })
                  notify(t('Saved {amount}', { amount: formatPeso(amount) }))
                  setAmount(0)
                  setLogging(false)
                },
              })
            }}
          >
            <WalletSelect label={t('Into wallet')} value={walletId} onChange={setWallet} />
            <Field label={t('Amount credited by the bank')}>
              <MoneyInput label={t('Amount credited by the bank')} value={amount} onChange={setAmount} />
            </Field>
            <button type="submit" className={primaryButton} disabled={amount <= 0}>
              {t('Save')}
            </button>
          </form>
        </Sheet>
      )}
    </section>
  )
}
