import { ArrowLeft, Briefcase, CalendarCheck, Layers } from 'lucide-react'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { t } from '../lib/i18n'
import { splashLeft } from '../lib/splash'
import { WALLET_IDS, WALLET_NAMES } from '../lib/types'
import type { Lang, State } from '../lib/types'
import { Envelope } from './Envelope'
import { MoneyInput, Segmented, card, primaryButton, quietButton } from './ui'

const after = (seconds: number) => ({ '--delay': `${seconds}s` }) as CSSProperties

/** First launch: say what the app is for, then begin with real balances or sample data. */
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
  const [step, setStep] = useState<'intro' | 'balances'>('intro')
  // Entrances start as the opening animation leaves.
  const [wait] = useState(splashLeft)

  const features = [
    [Layers, t('Envelopes for every goal'), t('Save for bills and plans from January to December')],
    [CalendarCheck, t('Never miss a due date'), t('See what is due and what is safe to spend')],
    [Briefcase, t('Track client payments'), t('Know who still owes you, and when')],
  ] as const

  if (step === 'balances') {
    return (
      <main className="mx-auto max-w-md space-y-4 px-4 py-6">
        <button type="button" className={quietButton} onClick={() => setStep('intro')}>
          <ArrowLeft size={14} /> {t('Back')}
        </button>
        <div className="rise">
          <p className="font-display text-sm font-bold tracking-[0.3em] text-primary">GAHIN</p>
          <h1 className="text-xl font-semibold tracking-tight">{t('Your wallets')}</h1>
        </div>
        <form
          className={`${card} rise space-y-3 p-4`}
          style={after(0.1)}
          onSubmit={(e) => {
            e.preventDefault()
            onStart(balances)
          }}
        >
          <p className="text-sm text-muted">{t('How much is in each wallet right now? You can change these later.')}</p>
          {WALLET_IDS.map((id) => (
            <div key={id} className="grid grid-cols-[6.5rem_1fr] items-center gap-3">
              <span className="flex items-center gap-2 text-sm font-medium">
                <span
                  aria-hidden
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-paper font-display text-xs font-bold text-primary"
                >
                  {WALLET_NAMES[id][0]}
                </span>
                {WALLET_NAMES[id]}
              </span>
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
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 py-6">
      <header className="flex flex-col items-center text-center">
        <Envelope delay={wait} className="w-36" />
        <h1
          className="rise mt-3 font-display text-4xl font-bold pl-[0.35em] tracking-[0.35em] text-primary"
          style={after(wait)}
        >
          GAHIN
        </h1>
        <p className="rise mt-2 text-base text-muted" style={after(wait + 0.1)}>
          {t('Every peso, in its own envelope.')}
        </p>
      </header>

      <ul className="space-y-2">
        {features.map(([Icon, title, body], i) => (
          <li key={title} className={`${card} rise flex items-center gap-3 p-3`} style={after(wait + 0.2 + i * 0.12)}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
              <Icon size={18} aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-semibold">{title}</span>
              <span className="block text-xs text-muted">{body}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="rise mt-auto space-y-3" style={after(wait + 0.6)}>
        <Segmented
          label={t('Language')}
          value={lang}
          onChange={onLang}
          options={[
            ['en', 'English'],
            ['bis', 'Bisaya'],
          ]}
        />
        <button type="button" className={`${primaryButton} h-12`} onClick={() => setStep('balances')}>
          {t('Get started')}
        </button>
        <button type="button" className={`${quietButton} h-11 w-full`} onClick={onSample}>
          {t('Look around with sample data')}
        </button>
        <p className="text-center text-xs text-muted">
          {t('Your data stays in this browser only. To bring a backup, start first, then restore it in Settings.')}
        </p>
      </div>
    </main>
  )
}
