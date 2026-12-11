import { parsePeso } from './money'
import type { Centavos, Entry, WalletId } from './types'

export interface ParsedSms {
  kind: Entry['kind']
  amount: Centavos
  walletId?: WalletId
  toWalletId?: WalletId
  merchant?: string
}

const WALLET_PATTERN = /\b(g-?cash|maya|go ?tyme|sea ?bank|cash|mari ?bank)\b/gi

const toWalletId = (name: string) => {
  const id = name.toLowerCase().replace(/[ -]/g, '')
  return (id === 'maribank' ? 'seabank' : id) as WalletId
}

export function parseSms(text: string): ParsedSms | null {
  // The first amount is the transaction; later ones are usually the new balance.
  const amountMatch = /(?:PHP|₱|\bP(?=\d))\s?(\d[\d,]*(?:\.\d{1,2})?)/i.exec(text)
  const amount = amountMatch && parsePeso(amountMatch[1])
  if (!amount) return null

  const wallets = [...text.replace(/cash[ -]?(in|out)\b/gi, '').matchAll(WALLET_PATTERN)].map((m) => toWalletId(m[1]))
  const [first, second] = [...new Set(wallets)]

  if (/\b(received|credited|cash[ -]?in|salary|deposit(ed)?)\b/i.test(text)) {
    return { kind: 'income', amount, walletId: first }
  }
  if (second && /\b(sent|transferred|transfer|moved)\b/i.test(text)) {
    return { kind: 'transfer', amount, walletId: first, toWalletId: second }
  }
  const merchant = /\b(?:paid|payment)\b.*?\bto\s+(.+?)(?=\s+(?:via|using|from|on)\b|[.,](?:\s|$)|$)/i.exec(text)?.[1]
  return { kind: 'expense', amount, walletId: first, merchant }
}
