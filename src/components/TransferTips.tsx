import { t } from '../lib/i18n'
import { WALLET_NAMES } from '../lib/types'
import type { WalletId } from '../lib/types'
import { card } from './ui'

/** Last reviewed Dec 2026. Banks change these, so the card tells people to check the fee screen. */
const tips = (): Record<WalletId, string> => ({
  seabank: t('SeaBank is now MariBank, which lists InstaPay transfers as free and unlimited.'),
  gotyme: t('GoTyme has offered 20 free InstaPay transfers a month, then up to ₱9 each.'),
  gcash: t('GCash to a bank by InstaPay was cut to ₱10 in July 2026. Send in one go per wallet.'),
  maya: t('Maya to a bank by InstaPay was cut to ₱10 in July 2026. Maya to Maya is free.'),
  cash: t('Depositing cash may have a fee, depending on the outlet.'),
})

export function TransferTips({ sources }: { sources: WalletId[] }) {
  return (
    <aside className={`${card} p-4 text-xs text-muted`}>
      <p className="mb-1 text-sm font-semibold text-ink">{t('Free-transfer tips')}</p>
      <ul className="space-y-1">
        {[...new Set<WalletId>([...sources, 'seabank', 'gotyme'])].map((id) => (
          <li key={id}>
            <span className="font-medium text-ink">{WALLET_NAMES[id]}: </span>
            {tips()[id]}
          </li>
        ))}
        <li>
          <span className="font-medium text-ink">QR Ph: </span>
          {t("you can scan the receiving wallet's QR instead of typing the account number. Check for a fee first.")}
        </li>
      </ul>
      <p className="mt-2">{t('Fees change — check the amount your app shows before you confirm.')}</p>
    </aside>
  )
}
