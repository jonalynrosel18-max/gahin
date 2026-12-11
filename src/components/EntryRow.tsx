import { CreditCard, Pencil } from 'lucide-react'
import { formatDay } from '../lib/dates'
import { t } from '../lib/i18n'
import { WALLET_NAMES } from '../lib/types'
import type { Entry } from '../lib/types'
import { Peso } from './ui'
import { WalletIcon } from './WalletIcon'

/** One ledger line. Those the user logged by hand open for editing. */
export function EntryRow({ entry: e, onEdit, dated = true }: { entry: Entry; onEdit: (e: Entry) => void; dated?: boolean }) {
  const where = e.kind === 'swipe' ? t('Card / BNPL') : WALLET_NAMES[e.walletId]
  const body = (
    <>
      {/* A card swipe has not left any wallet yet. */}
      {e.kind === 'swipe' ? <CreditCard size={20} aria-hidden className="mx-1.5 shrink-0 text-muted" /> : <WalletIcon id={e.walletId} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{e.label}</span>
        <span className="block text-xs text-muted">
          {dated && `${formatDay(e.date)} · `}
          {where}
          {e.toWalletId && ` → ${WALLET_NAMES[e.toWalletId]}`}
        </span>
      </span>
      <span className="shrink-0 text-sm font-medium">
        {e.kind === 'expense' ? '−' : e.kind === 'income' ? '+' : ''}
        <Peso value={e.amount} />
      </span>
    </>
  )
  const row = 'flex w-full items-center gap-3 px-4 py-3 text-left'

  return (
    <li>
      {e.undo ? (
        <button type="button" className={row} onClick={() => onEdit(e)}>
          {body}
          <Pencil size={14} aria-label={t('Edit')} className="shrink-0 text-muted" />
        </button>
      ) : (
        <div className={row}>
          {body}
          <span aria-hidden className="w-3.5 shrink-0" />
        </div>
      )}
    </li>
  )
}
