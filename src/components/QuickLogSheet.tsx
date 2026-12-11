import { t } from '../lib/i18n'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { byDue } from '../lib/budget'
import type { Action } from '../lib/budget'
import { formatDay } from '../lib/dates'
import { formatPeso } from '../lib/money'
import { parseSms } from '../lib/sms'
import { percentOf } from '../lib/tools'
import { safeToSpend } from '../lib/budget'
import { WALLET_NAMES } from '../lib/types'
import type { Bucket, Centavos, Entry, State, WalletId } from '../lib/types'
import { Field, MoneyInput, Peso, Segmented, Sheet, WalletSelect, inputClass, primaryButton } from './ui'
import { useFeedback } from './feedback'

const SAMPLE = 'You have paid PHP 1,450.00 to MERALCO via GCash'

/** Matches a bucket when a distinctive word of its name appears in the merchant. */
const guessBucket = (buckets: Bucket[], merchant: string) =>
  buckets.find((b) =>
    b.name
      .toLowerCase()
      .split(/\W+/)
      .some((word) => word.length >= 4 && merchant.toLowerCase().includes(word)),
  )

export function QuickLogSheet({
  titheOnly = false,
  state,
  today,
  dispatch,
  notify,
  onClose,
}: {
  /** Opens as the dedicated tithe calculator. */
  titheOnly?: boolean
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string) => void
  onClose: () => void
}) {
  const [kind, setKind] = useState<Entry['kind'] | 'tithe'>(titheOnly ? 'tithe' : 'expense')
  const [typed, setAmount] = useState<Centavos>(0)
  const [income, setIncome] = useState<Centavos>(0)
  // Tithe is always a tenth of the income entered.
  const amount = kind === 'tithe' ? percentOf(income, 10) : typed
  const [walletId, setWallet] = useState<WalletId>('gcash')
  const [toWalletId, setToWallet] = useState<WalletId>('gotyme')
  const [bucketId, setBucket] = useState('')
  const [note, setNote] = useState('')
  const [picked, setDate] = useState(today)
  // Something forgotten can be dated back, never forward.
  const date = picked && picked < today ? picked : today
  const [sms, setSms] = useState('')
  const [smsStatus, setSmsStatus] = useState('')

  function readSms(text: string) {
    setSms(text)
    if (!text.trim()) return setSmsStatus('')
    const parsed = parseSms(text)
    if (!parsed) return setSmsStatus(t('No peso amount found — fill in the form by hand.'))

    setKind(parsed.kind)
    setAmount(parsed.amount)
    if (parsed.walletId) setWallet(parsed.walletId)
    if (parsed.toWalletId) setToWallet(parsed.toWalletId)
    const match = parsed.merchant ? guessBucket(state.buckets, parsed.merchant) : undefined
    setBucket(match?.id ?? '')
    setNote(parsed.merchant ?? '')
    setSmsStatus(
      parsed.walletId
        ? t('Filled {amount} from {wallet}. Check before saving.', {
            amount: formatPeso(parsed.amount),
            wallet: WALLET_NAMES[parsed.walletId],
          })
        : t('Filled {amount} — pick the wallet. Check before saving.', { amount: formatPeso(parsed.amount) }),
    )
  }

  const isSwipe = kind === 'swipe'
  const spendsFrom = kind !== 'income' && !isSwipe
  const error =
    spendsFrom && amount > state.balances[walletId]
      ? t('{wallet} only has {amount}', { wallet: WALLET_NAMES[walletId], amount: formatPeso(state.balances[walletId]) })
      : kind === 'transfer' && walletId === toWalletId
        ? t('Pick two different wallets.')
        : ''
  const bucket = state.buckets.find((b) => b.id === bucketId)

  const { ask } = useFeedback()

  /** What the confirmation says is about to be saved. */
  function summary() {
    const money = formatPeso(amount)
    if (isSwipe) return `${t('Card / BNPL swipe')} · ${money}`
    if (kind === 'transfer') return `${money} · ${WALLET_NAMES[walletId]} → ${WALLET_NAMES[toWalletId]}`
    const what =
      kind === 'tithe'
        ? t('Tithe')
        : kind === 'income'
          ? t('Income')
          : (bucket?.name ?? (bucketId === 'wants' ? t('Wants') : t('Expense')))
    return `${what} · ${money} · ${WALLET_NAMES[walletId]}`
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const when = date === today ? '' : ` · ${formatDay(date)}`
    ask({ title: t('Save this entry?'), detail: summary() + when, onYes: save })
  }

  function save() {
    if (isSwipe) {
      dispatch({ type: 'swipe', amount, label: note || t('Card / BNPL swipe'), today, date })
    } else if (kind === 'tithe') {
      dispatch({ type: 'expense', amount, walletId, label: `${t('Tithe')} (10%)`, tithe: true, today: date })
    } else if (kind === 'transfer') dispatch({ type: 'transfer', amount, from: walletId, to: toWalletId, today: date })
    else if (kind === 'income') dispatch({ type: 'income', amount, walletId, label: note || t('Income'), today: date })
    else
      dispatch({
        type: 'expense',
        amount,
        walletId,
        bucketId: bucket?.id,
        wants: bucketId === 'wants',
        label: note || bucket?.name || (bucketId === 'wants' ? t('Wants') : t('Expense')),
        today: date,
      })
    notify(t('Saved {amount}', { amount: formatPeso(amount) }))
    onClose()
  }

  return (
    <Sheet title={titheOnly ? t('Tithe calculator') : t('Quick log')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {!titheOnly && (
        <details className="rounded-lg border border-line bg-card px-3 py-2">
          <summary className="text-sm font-medium">{t('Paste e-wallet SMS / notification')}</summary>
          <textarea
            aria-label={t('SMS or notification text')}
            rows={3}
            className="mt-2 w-full rounded-lg border border-line bg-card p-2 text-base"
            placeholder={SAMPLE}
            value={sms}
            onChange={(e) => readSms(e.target.value)}
          />
          <div className="flex items-start justify-between gap-3">
            <p aria-live="polite" className="text-xs text-muted">
              {smsStatus}
            </p>
            <button type="button" className="shrink-0 text-xs font-medium underline" onClick={() => readSms(SAMPLE)}>
              {t('Try a sample')}
            </button>
          </div>
        </details>
        )}

        {!titheOnly && (
        <Segmented
          label={t('Entry type')}
          value={kind}
          onChange={setKind}
          options={[
            ['expense', t('Expense')],
            ['income', t('Income')],
            ['transfer', t('Transfer')],
            ['tithe', t('Tithe')],
            ['swipe', t('Card')],
          ]}
        />
        )}
        {kind === 'tithe' ? (
          <>
            <Field label={t('Income to tithe from')}>
              <MoneyInput label={t('Income to tithe from')} value={income} onChange={setIncome} />
            </Field>
            <p className="flex items-baseline justify-between text-sm">
              <span className="text-muted">{t('Tithe')} (10%)</span>
              <Peso value={amount} className="text-lg font-semibold" />
            </p>
          </>
        ) : (
          <Field label={t('Amount')}>
            <MoneyInput label={t('Amount')} value={typed} onChange={setAmount} />
          </Field>
        )}
        {isSwipe ? (
          <p className="text-xs text-muted">
            {t(
              'Credit Card / BNPL Swipe (credit card, SPayLater, GGives): no cash leaves your wallets yet. The amount moves from Safe to Spend into your Cover bucket.',
            )}
          </p>
        ) : (
          <WalletSelect
            label={kind === 'income' ? t('Into wallet') : t('From wallet')}
            value={walletId}
            onChange={setWallet}
          />
        )}
        {isSwipe && amount > safeToSpend(state) && (
          <p role="alert" className="text-sm text-danger">
            {t('This is more than your Safe to Spend. It will still be recorded.')}
          </p>
        )}
        {kind === 'transfer' && <WalletSelect label={t('To wallet')} value={toWalletId} onChange={setToWallet} />}
        {kind === 'expense' && (
          <Field label={t('Bucket')}>
            <select className={inputClass} value={bucketId} onChange={(e) => setBucket(e.target.value)}>
              <option value="">{t('None — from Safe to Spend')}</option>
              {state.wants.cap > 0 && (
                <option value="wants">{t('Guilt-free wants ({amount} left)', { amount: formatPeso(state.wants.left) })}</option>
              )}
              {[...state.buckets].sort(byDue).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({t('{amount} saved', { amount: formatPeso(b.saved) })})
                </option>
              ))}
            </select>
          </Field>
        )}
        {kind === 'expense' && bucket?.category === 'bill' && (
          <p className="text-xs text-muted">{t('This marks {name} paid and moves it to next month.', { name: bucket.name })}</p>
        )}
        {(kind === 'expense' || kind === 'income' || isSwipe) && (
          <Field label={t('Note (optional)')}>
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={60} />
          </Field>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Field label={t('Date')}>
          <input type="date" className={inputClass} max={today} value={picked} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <button type="submit" className={primaryButton} disabled={amount <= 0 || !!error}>
          {t('Save')}
        </button>
      </form>
    </Sheet>
  )
}
