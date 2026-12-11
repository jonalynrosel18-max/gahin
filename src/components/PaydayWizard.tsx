import { t } from '../lib/i18n'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { byDue, dueDate, perCutoff, recommendSplit, remaining } from '../lib/budget'
import type { Action } from '../lib/budget'
import { cutoffsLeft, formatDay, isoDate, nextPayday } from '../lib/dates'
import { formatPeso } from '../lib/money'
import { WALLET_NAMES } from '../lib/types'
import type { Centavos, State, WalletId } from '../lib/types'
import { BonusSimulator } from './BonusSimulator'
import { Cashflow } from './Cashflow'
import { TransferChecklist } from './TransferChecklist'
import { MoneyInput, Peso, WalletSelect, card, primaryButton, quietButton } from './ui'
import { useFeedback } from './feedback'

export function PaydayWizard({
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
  const [step, setStep] = useState<1 | 2 | 3>(state.transfers.some((t) => !t.done) ? 3 : 1)
  const { pay, incomes } = state.settings
  const weekly = pay.kind === 'none'
  const payday = nextPayday(today, state.coveredThrough, pay)
  // Prefill with the income expected on this payday. Weekly pay doesn't match monthly entries.
  const [year, month] = payday.split('-').map(Number)
  const expected =
    pay.kind === 'cutoffs' || pay.kind === 'days'
      ? incomes.filter((i) => isoDate(year, month, i.day) === payday).reduce((n, i) => n + i.amount, 0)
      : 0
  const [amount, setAmount] = useState<Centavos>(expected)
  const [source, setSource] = useState<WalletId>(state.settings.salaryWallet)
  const [allocations, setAllocations] = useState<Record<string, Centavos>>({})

  const [stayed, setStayed] = useState<Centavos>(0)
  const [bonus, setBonus] = useState(false)

  const { ask } = useFeedback()
  const open = state.buckets.filter((b) => remaining(state, b) > 0).sort(byDue)
  const allocated = open.reduce((n, b) => n + (allocations[b.id] ?? 0), 0)
  const leftover = amount - allocated
  const overfilled = open.some((b) => (allocations[b.id] ?? 0) > remaining(state, b))

  const header = (
    <ol aria-label={t('Progress')} className="grid grid-cols-3 gap-2 text-xs">
      {[t('Payday'), t('Split'), t('Transfer')].map((label, i) => (
        <li
          key={label}
          aria-current={step === i + 1 ? 'step' : undefined}
          className={`border-t-2 pt-1 ${step >= i + 1 ? 'border-primary font-medium' : 'border-line text-muted'}`}
        >
          {label}
        </li>
      ))}
    </ol>
  )

  if (step === 1) {
    return (
      <div className="space-y-4">
        {header}
        <form
          className={`${card} space-y-4 p-4`}
          onSubmit={(e) => {
            e.preventDefault()
            setAllocations(recommendSplit(state, amount, today))
            setStep(2)
          }}
        >
          <p className="text-sm text-muted">
            {weekly ? t('Splitting money that just came in.') : t('Splitting the {date} payday.', { date: formatDay(payday) })}
          </p>
          <label className="block">
            <span className="mb-1 block text-sm text-muted">{t('How much came in?')}</span>
            <MoneyInput label={t('Payday amount')} value={amount} onChange={setAmount} />
          </label>
          <WalletSelect label={t('Where did it arrive?')} value={source} onChange={setSource} />
          <button type="submit" className={primaryButton} disabled={amount <= 0}>
            {t('See recommended split')}
          </button>
        </form>
        <button type="button" className={`${quietButton} h-11 w-full`} onClick={() => setBonus(true)}>
          {t('13th Month & Bonus Simulator')}
        </button>
        {bonus && (
          <BonusSimulator
            state={state}
            today={today}
            dispatch={dispatch}
            onClose={() => setBonus(false)}
            onApplied={(plan) => {
              setBonus(false)
              setStayed(0)
              notify(plan === 'debts' ? t('Bonus applied to debts') : t('Bonus reserved for goals'))
              if (plan === 'goals') setStep(3)
            }}
          />
        )}
        {state.transfers.length > 0 && (
          <button type="button" className={`${quietButton} w-full`} onClick={() => setStep(3)}>
            {t('View last transfer checklist')}
          </button>
        )}
        <Cashflow state={state} today={today} />
      </div>
    )
  }

  if (step === 2) {
    return (
      <div className="space-y-3">
        {header}
        <div className="flex items-center justify-between">
          <button type="button" className={quietButton} onClick={() => setStep(1)}>
            <ArrowLeft size={14} /> {t('Back')}
          </button>
          <button type="button" className={quietButton} onClick={() => setAllocations(recommendSplit(state, amount, today))}>
            {t('Use recommended')}
          </button>
        </div>
        {open.length === 0 && (
          <p className={`${card} p-4 text-sm text-muted`}>{t('Every bucket is funded. It all stays in Safe to Spend.')}</p>
        )}
        {open.map((b) => {
          const value = allocations[b.id] ?? 0
          const max = remaining(state, b)
          const set = (v: Centavos) => setAllocations((a) => ({ ...a, [b.id]: v }))
          return (
            <div key={b.id} className={`${card} p-4`}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{b.name}</p>
                  <p className="text-xs text-muted">
                    {WALLET_NAMES[b.walletId]} ·{' '}
                    {b.category === 'emergency'
                      ? t('no deadline')
                      : weekly
                        ? t('Weeks left: {n}', { n: cutoffsLeft(today, dueDate(b), state.coveredThrough, pay) })
                        : t('Paydays left: {n}', { n: cutoffsLeft(today, dueDate(b), state.coveredThrough, pay) })}{' '}
                    · {t('suggested {amount}', { amount: formatPeso(perCutoff(state, b, today)) })}
                  </p>
                </div>
                <MoneyInput label={t('Amount for {name}', { name: b.name })} value={value} onChange={set} className="w-32 shrink-0" />
              </div>
              <input
                type="range"
                aria-label={t('Slider for {name}', { name: b.name })}
                className="mt-3 w-full"
                min={0}
                max={max}
                step="any"
                value={Math.min(value, max)}
                onChange={(e) => {
                  const raw = Number(e.target.value)
                  set(raw >= max - 50 ? max : Math.round(raw / 100) * 100)
                }}
              />
              {value > max && <p className="text-xs text-danger">{t('Only {amount} is still needed.', { amount: formatPeso(max) })}</p>}
            </div>
          )
        })}

        <div className={`${card} sticky bottom-20 space-y-2 p-4`}>
          <div className="flex justify-between text-sm">
            <span className="text-muted">{t('To buckets')}</span>
            <Peso value={allocated} className="font-medium" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted">{leftover < 0 ? t('Over by') : t('Stays Safe to Spend')}</span>
            <Peso value={Math.abs(leftover)} className={`text-xl font-semibold ${leftover < 0 ? 'text-danger' : ''}`} />
          </div>
          <button
            type="button"
            className={primaryButton}
            disabled={leftover < 0 || overfilled}
            onClick={() => {
              const chosen = Object.fromEntries(open.map((b) => [b.id, allocations[b.id] ?? 0]))
              ask({
                title: t('Split this pay?'),
                detail: t('{amount} goes to buckets', { amount: formatPeso(allocated) }),
                onYes: () => {
                  dispatch({ type: 'split', amount, source, allocations: chosen, today })
                  notify(t('Pay split saved'))
                  setStayed(open.filter((b) => b.walletId === source).reduce((n, b) => n + chosen[b.id], 0))
                  setAmount(0)
                  setStep(3)
                  window.scrollTo(0, 0)
                },
              })
            }}
          >
            {t('Confirm split')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {header}
      <p className="text-sm text-muted">{t('Move the money in your apps, then tick each one off.')}</p>
      {stayed > 0 && (
        <p className={`${card} p-4 text-sm`}>
          {t('{amount} stays in {wallet} — already reserved, nothing to move.', {
            amount: formatPeso(stayed),
            wallet: WALLET_NAMES[source],
          })}
        </p>
      )}
      <TransferChecklist state={state} today={today} dispatch={dispatch} notify={notify} />
      <button type="button" className={`${quietButton} h-11 w-full`} onClick={() => setStep(1)}>
        {t('New payday split')}
      </button>
    </div>
  )
}
