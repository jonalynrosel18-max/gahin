import { useState } from 'react'
import { t } from '../lib/i18n'
import { WALLET_IDS, WALLET_NAMES } from '../lib/types'
import type { Lang, State } from '../lib/types'
import { MoneyInput, Segmented, card, primaryButton, quietButton } from './ui'

/** First launch: begin with real balances, or look around with sample data. */
export function Welcome({
  lang,
  onLang,
  onStart,
  onSample,
}: {
  lang: Lang
  onLang: (lang: Lang) => void
  onStart: (balances: State['balances']) => void
  onSample: () => void
}) {
  const [balances, setBalances] = useState<State['balances']>({ gcash: 0, maya: 0, gotyme: 0, seabank: 0, cash: 0 })

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-sage-ink">Gahin</p>
        <h1 className="text-xl font-semibold tracking-tight">{t('Welcome to Gahin')}</h1>
      </div>
      <Segmented
        label={t('Language')}
        value={lang}
        onChange={onLang}
        options={[
          ['en', 'English'],
          ['bis', 'Bisaya'],
        ]}
      />
      <form
        className={`${card} space-y-3 p-4`}
        onSubmit={(e) => {
          e.preventDefault()
          onStart(balances)
        }}
      >
        <p className="text-sm text-muted">{t('How much is in each wallet right now? You can change these later.')}</p>
        {WALLET_IDS.map((id) => (
          <div key={id} className="grid grid-cols-[5rem_1fr] items-center gap-3">
            <span className="text-sm font-medium">{WALLET_NAMES[id]}</span>
            <MoneyInput
              label={WALLET_NAMES[id]}
              value={balances[id]}
              onChange={(amount) => setBalances((b) => ({ ...b, [id]: amount }))}
            />
          </div>
        ))}
        <button type="submit" className={primaryButton}>
          {t('Start with my balances')}
        </button>
      </form>
      <button type="button" className={`${quietButton} h-11 w-full`} onClick={onSample}>
        {t('Look around with sample data')}
      </button>
      <p className="text-xs text-muted">
        {t('Your data stays in this browser only. To bring a backup, start first, then restore it in Settings.')}
      </p>
    </main>
  )
}
