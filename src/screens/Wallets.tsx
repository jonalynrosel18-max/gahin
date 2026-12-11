import { useState } from 'react'
import { Analytics } from '../components/Analytics'
import { BalanceSheet } from '../components/BalanceSheet'
import { Ledger } from '../components/Ledger'
import { SavingsYield } from '../components/SavingsYield'
import { WalletList } from '../components/WalletList'
import { Peso, SectionTitle } from '../components/ui'
import { total } from '../lib/budget'
import type { Action } from '../lib/budget'
import { t } from '../lib/i18n'
import type { State, WalletId } from '../lib/types'

export function Wallets({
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
  const [editing, setEditing] = useState<WalletId | null>(null)

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <div className="flex items-baseline justify-between">
          <SectionTitle>{t('Wallets')}</SectionTitle>
          <Peso value={total(state)} className="text-sm font-semibold" />
        </div>
        <WalletList state={state} onEdit={setEditing} />
      </section>
      <SavingsYield state={state} today={today} dispatch={dispatch} notify={notify} />
      <Analytics entries={state.entries} today={today} />
      <Ledger state={state} today={today} dispatch={dispatch} />
      {editing && (
        <BalanceSheet
          walletId={editing}
          state={state}
          today={today}
          dispatch={dispatch}
          notify={notify}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
