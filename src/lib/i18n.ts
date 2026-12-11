import { BIS } from './bis'
import type { Lang } from './types'

export { BIS }

let lang: Lang = 'bis'

/** Set by the app before it renders, so every label below follows the setting. */
export const setLang = (next: Lang) => {
  lang = next
}

/** English text is the key. `{name}` placeholders are filled from `values`. */
export function t(english: string, values: Record<string, string | number> = {}): string {
  const text = lang === 'bis' ? (BIS[english] ?? english) : english
  return text.replace(/\{(\w+)\}/g, (match, key) => String(values[key] ?? match))
}
