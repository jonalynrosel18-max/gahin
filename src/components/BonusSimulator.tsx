import { t } from '../lib/i18n'
import { useState } from 'react'
import type { Action } from '../lib/budget'
import { formatPeso } from '../lib/money'
import { bonusPlan } from '../lib/tools'
import { WALLET_NAMES } from '../lib/types'
import type { Centavos, State, WalletId } from '../lib/types'
import { Field, MoneyInput, Peso, Sheet, WalletSelect, primaryButton } from './ui'
import { useFeedback } from './feedback'

type Plan = 'debts' | 'goals'

export function BonusSimulator({
  state,
  today,
  dispatch,
  onApplied,
  onClose,
}: {
  state: State
  today: string
  dispatch: (action: Action) => void
  onApplied: (plan: Plan) => void
  onClose: () => void
}) {
  const [amount, setAmount] = useState<Centavos>(0)
  const [walletId, setWallet] = useState<WalletId>('gcash')
  const [tithe, setTithe] = useState(false)
  const [plan, setPlan] = useState<Plan>('debts')

  const { ask } = useFeedback()

  const nameOf = (id: string) => [...state.debts, ...state.buckets].find((x) => x.id === id)?.name

  return (
    <Sheet title={t('13th Month & Bonus Simulator')} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          ask({
            title: t('Apply this bonus?'),
            detail: `${formatPeso(amount)} · ${WALLET_NAMES[walletId]}`,
            onYes: () => {
              dispatch({ type: 'bonus', amount, walletId, tithe, plan, today })
              onApplied(plan)
            },
          })
        }}
      >
        <Field label={t('How much is the bonus?')}>
          <MoneyInput label={t('Bonus amount')} value={amount} onChange={setAmount} />
        </Field>
        <WalletSelect label={t('Where did it arrive?')} value={walletId} onChange={setWallet} />
        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
          <input type="checkbox" className="h-5 w-5" checked={tithe} onChange={(e) => setTithe(e.target.checked)} />
          {t('Set aside 10% Tithe first')}
        </label>

        {(['debts', 'goals'] as const).map((id) => {
          const result = bonusPlan(state, amount, tithe, id)
          const items = Object.entries(result.shares)
          return (
            <label key={id} className={`block cursor-pointer rounded-xl border bg-card p-4 ${plan === id ? 'border-primary' : 'border-line'}`}>
              <span className="flex items-center gap-2 text-sm font-semibold">
                <input type="radio" name="plan" checked={plan === id} onChange={() => setPlan(id)} />
                {id === 'debts' ? t('Option A · Wipe out debts') : t('Option B · Fund Jan–Dec goals')}
              </span>
              {amount > 0 && (
                <span className="mt-2 block text-xs text-muted">
                  {result.tithe > 0 && <span className="block">{t('Tithe: {amount}', { amount: formatPeso(result.tithe) })}</span>}
                  {items.map(([itemId, share]) => (
                    <span key={itemId} className="flex justify-between gap-3">
                      <span className="truncate">{nameOf(itemId)}</span>
                      <Peso value={share} />
                    </span>
                  ))}
                  {items.length === 0 && <span className="block">{t('Nothing left to fund here.')}</span>}
                  <span className="mt-1 flex justify-between font-medium text-ink">
                    <span>{t('Left in Safe to Spend')}</span>
                    <Peso value={result.leftover} />
                  </span>
                </span>
              )}
            </label>
          )
        })}

        <button type="submit" className={primaryButton} disabled={amount <= 0}>
          {t('Apply Option {letter}', { letter: plan === 'debts' ? 'A' : 'B' })}
        </button>
      </form>
    </Sheet>
  )
}
