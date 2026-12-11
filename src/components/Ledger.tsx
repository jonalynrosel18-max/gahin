import { Search } from 'lucide-react'
import { useState } from 'react'
import { t } from '../lib/i18n'
import { WALLET_IDS, WALLET_NAMES } from '../lib/types'
import type { Action } from '../lib/budget'
import type { Entry, State, WalletId } from '../lib/types'
import { EntryRow } from './EntryRow'
import { EntrySheet } from './EntrySheet'
import { SectionTitle, card, inputClass, quietButton } from './ui'

const PAGE = 20

export function Ledger({ state, today, dispatch }: { state: State; today: string; dispatch: (action: Action) => void }) {
  const { entries } = state
  const [editing, setEditing] = useState<Entry | null>(null)
  const [query, setQuery] = useState('')
  const [wallet, setWallet] = useState<WalletId | ''>('')
  const [kind, setKind] = useState<Entry['kind'] | ''>('')
  const [shown, setShown] = useState(PAGE)

  const needle = query.trim().toLowerCase()
  // A card swipe hasn't left any wallet yet, so it doesn't match a wallet filter.
  // Newest day first, so something dated yesterday doesn't sit above today.
  const matches = [...entries].sort((a, b) => b.date.localeCompare(a.date)).filter(
    (e) =>
      (!needle || e.label.toLowerCase().includes(needle)) &&
      (!wallet || (e.kind !== 'swipe' && (e.walletId === wallet || e.toWalletId === wallet))) &&
      (!kind || e.kind === kind),
  )

  return (
    <section className="space-y-2">
      <SectionTitle>{t('Activity')}</SectionTitle>
      <div className="relative">
        <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          aria-label={t('Search activity')}
          placeholder={t('Search activity')}
          className={`${inputClass} pl-9`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label={t('Filter by wallet')}
          className={inputClass}
          value={wallet}
          onChange={(e) => setWallet(e.target.value as WalletId | '')}
        >
          <option value="">{t('All wallets')}</option>
          {WALLET_IDS.map((id) => (
            <option key={id} value={id}>
              {WALLET_NAMES[id]}
            </option>
          ))}
        </select>
        <select
          aria-label={t('Filter by type')}
          className={inputClass}
          value={kind}
          onChange={(e) => setKind(e.target.value as Entry['kind'] | '')}
        >
          <option value="">{t('All types')}</option>
          <option value="expense">{t('Expense')}</option>
          <option value="income">{t('Income')}</option>
          <option value="transfer">{t('Transfer')}</option>
          <option value="swipe">{t('Card')}</option>
        </select>
      </div>
      <ul className={`${card} divide-y divide-line`}>
        {matches.length === 0 && (
          <li className="px-4 py-3 text-sm text-muted">
            {entries.length === 0 ? t('Nothing logged yet.') : t('No matches.')}
          </li>
        )}
        {matches.slice(0, shown).map((e) => (
          <EntryRow key={e.id} entry={e} onEdit={setEditing} />
        ))}
      </ul>
      {matches.length > shown && (
        <button type="button" className={`${quietButton} w-full`} onClick={() => setShown(shown + PAGE)}>
          {t('Show more')}
        </button>
      )}
      {editing && (
        <EntrySheet entry={editing} state={state} today={today} dispatch={dispatch} onClose={() => setEditing(null)} />
      )}
    </section>
  )
}
