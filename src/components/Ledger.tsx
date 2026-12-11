import { Search } from 'lucide-react'
import { useState } from 'react'
import { formatDay } from '../lib/dates'
import { t } from '../lib/i18n'
import { WALLET_IDS, WALLET_NAMES } from '../lib/types'
import type { Entry, WalletId } from '../lib/types'
import { Peso, SectionTitle, card, inputClass, quietButton } from './ui'

const PAGE = 20

export function Ledger({ entries }: { entries: Entry[] }) {
  const [query, setQuery] = useState('')
  const [wallet, setWallet] = useState<WalletId | ''>('')
  const [kind, setKind] = useState<Entry['kind'] | ''>('')
  const [shown, setShown] = useState(PAGE)

  const needle = query.trim().toLowerCase()
  // A card swipe hasn't left any wallet yet, so it doesn't match a wallet filter.
  const matches = entries.filter(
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
          <li key={e.id} className="flex justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{e.label}</p>
              <p className="text-xs text-muted">
                {formatDay(e.date)} · {e.kind === 'swipe' ? t('Card / BNPL') : WALLET_NAMES[e.walletId]}
                {e.toWalletId && ` → ${WALLET_NAMES[e.toWalletId]}`}
              </p>
            </div>
            <span className="shrink-0 text-sm font-medium">
              {e.kind === 'expense' ? '−' : e.kind === 'income' ? '+' : ''}
              <Peso value={e.amount} />
            </span>
          </li>
        ))}
      </ul>
      {matches.length > shown && (
        <button type="button" className={`${quietButton} w-full`} onClick={() => setShown(shown + PAGE)}>
          {t('Show more')}
        </button>
      )}
    </section>
  )
}
