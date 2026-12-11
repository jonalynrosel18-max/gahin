import cash from '../assets/wallets/cash.svg'
import gcash from '../assets/wallets/gcash.png'
import gotyme from '../assets/wallets/gotyme.png'
import maya from '../assets/wallets/maya.png'
import seabank from '../assets/wallets/seabank.png'
import type { WalletId } from '../lib/types'

// The wallets' own app icons, which belong to their companies; used only to tell the wallets apart.
const ICONS: Record<WalletId, string> = { gcash, maya, gotyme, seabank, cash }

/** Decorative: the wallet's name is always written next to it. */
export function WalletIcon({ id, className = 'h-8 w-8' }: { id: WalletId; className?: string }) {
  return <img src={ICONS[id]} alt="" width={32} height={32} className={`shrink-0 rounded-[22%] border border-line ${className}`} />
}
