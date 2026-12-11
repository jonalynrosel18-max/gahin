import { Pencil } from 'lucide-react'
import { t } from '../lib/i18n'
import { earmarked } from '../lib/budget'
import { formatPeso } from '../lib/money'
import { WALLET_IDS, WALLET_NAMES } from '../lib/types'
import type { State, WalletId } from '../lib/types'
import { Peso, Progress, card } from './ui'
import { WalletIcon } from './WalletIcon'

export function WalletList({ state, onEdit }: { state: State; onEdit: (id: WalletId) => void }) {
  return (
    <ul className={`${card} divide-y divide-line`}>
      {WALLET_IDS.map((id) => {
        const balance = state.balances[id]
        const held = earmarked(state, id)
        return (
          <li key={id} className="px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <WalletIcon id={id} />
                {WALLET_NAMES[id]}
              </span>
              <button
                type="button"
                aria-label={t('Set {wallet} balance', { wallet: WALLET_NAMES[id] })}
                onClick={() => onEdit(id)}
                className="flex items-center gap-1.5"
              >
                <Peso value={balance} className="font-semibold" />
                <Pencil size={13} aria-hidden className="text-muted" />
              </button>
            </div>
            <div className="my-2">
              <Progress value={held} max={balance} />
            </div>
            <div className="flex justify-between gap-3 text-xs text-muted">
              <span>
                {t('{amount} for buckets', { amount: formatPeso(held) })}
              </span>
              {held > balance ? (
                <span className="text-danger">
                  {t('Short {amount}', { amount: formatPeso(held - balance) })}
                </span>
              ) : (
                <span>
                  {t('{amount} free', { amount: formatPeso(balance - held) })}
                </span>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
