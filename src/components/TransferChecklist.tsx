import { t } from '../lib/i18n'
import { Copy } from 'lucide-react'
import { transferAmount, transferError } from '../lib/budget'
import type { Action } from '../lib/budget'
import { copyText } from '../lib/clipboard'
import { formatPeso, toPlain } from '../lib/money'
import { WALLET_NAMES } from '../lib/types'
import type { State } from '../lib/types'
import { TransferTips } from './TransferTips'
import { Peso, card, quietButton } from './ui'
import { useFeedback } from './feedback'

export function TransferChecklist({
  state,
  today,
  dispatch,
  notify,
}: {
  state: State
  today: string
  dispatch: (action: Action) => void
  notify: (message: string, tone?: 'done' | 'warn') => void
}) {
  const { ask } = useFeedback()
  const nameOf = (id: string) => state.buckets.find((b) => b.id === id)?.name ?? t('Removed bucket')

  if (state.transfers.length === 0) {
    return <p className={`${card} p-4 text-sm text-muted`}>{t('No transfers needed — your split is already in place.')}</p>
  }

  return (
    <div className="space-y-3">
    <ul className="space-y-3">
      {state.transfers.map((move) => {
        const amount = transferAmount(move)
        const blocked = transferError(state, move)
        return (
          <li key={move.id} className={`${card} p-4`}>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 h-5 w-5 shrink-0"
                checked={move.done}
                onChange={() =>
                  blocked
                    ? notify(blocked, 'warn')
                    : ask({
                        title: move.done ? t('Mark this transfer as not done?') : t('Mark this transfer as done?'),
                        detail: `${formatPeso(amount)} · ${WALLET_NAMES[move.from]} → ${WALLET_NAMES[move.to]}`,
                        onYes: () => {
                          dispatch({ type: 'toggleTransfer', id: move.id, today })
                          notify(move.done ? t('Marked as not done') : t('Marked as done'))
                        },
                      })
                }
              />
              <span className="min-w-0">
                <span className={`block text-sm font-semibold ${move.done ? 'text-muted line-through' : ''}`}>
                  {t('Move {amount} to {wallet}', { amount: formatPeso(amount), wallet: WALLET_NAMES[move.to] })}
                </span>
                <span className="block text-xs text-muted">{t('From {wallet}', { wallet: WALLET_NAMES[move.from] })}</span>
              </span>
            </label>
            <ul className="mt-2 pl-8 text-xs text-muted">
              {move.parts.map((p) => (
                <li key={p.bucketId} className="flex justify-between gap-3">
                  <span className="truncate">{nameOf(p.bucketId)}</span>
                  <Peso value={p.amount} />
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2 pl-8">
              <button
                type="button"
                className={quietButton}
                onClick={async () =>
                  notify(
                    (await copyText(toPlain(amount)))
                      ? t('Copied {amount}', { amount: formatPeso(amount) })
                      : t("Couldn't copy — the amount is {amount}", { amount: formatPeso(amount) }),
                  )
                }
              >
                <Copy size={14} /> {t('Copy amount')}
              </button>
            </div>
          </li>
        )
      })}
    </ul>
    <TransferTips sources={state.transfers.map((move) => move.from)} />
    </div>
  )
}
