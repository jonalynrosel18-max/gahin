import type { Centavos } from './types'

/** Parses "₱1,450.50" into 145050 using integer math. Returns null if not a valid amount. */
export function parsePeso(input: string): Centavos | null {
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(input.replace(/[₱,\s]/g, ''))
  if (!match) return null
  const value = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return Number.isSafeInteger(value) ? value : null
}

/** Plain number for inputs and the clipboard: "4500" or "4500.50". */
export function toPlain(value: Centavos): string {
  const abs = Math.abs(value)
  const cents = abs % 100
  return `${value < 0 ? '-' : ''}${Math.floor(abs / 100)}${cents ? `.${String(cents).padStart(2, '0')}` : ''}`
}

let hidden = false

/** Privacy mode. Set by the app before it renders, so every formatted amount is masked. */
export const setAmountsHidden = (value: boolean) => {
  hidden = value
}

export function formatPeso(value: Centavos): string {
  if (hidden) return '₱••••'
  const [whole, cents] = toPlain(Math.abs(value)).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${value < 0 ? '−' : ''}₱${grouped}${cents ? `.${cents}` : ''}`
}
