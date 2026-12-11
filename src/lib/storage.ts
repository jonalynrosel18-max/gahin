import { parseState } from './backup'
import type { State } from './types'

const KEY = 'sobre:v1'

const read = (raw: string) => {
  try {
    return parseState(JSON.parse(raw))
  } catch {
    return null
  }
}

/** Null when there is nothing usable to load, so the app can ask how to start. */
export function loadState(): State | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const state = read(raw)
    if (state)
      return state.settings.hideOnLaunch ? { ...state, settings: { ...state.settings, hideAmounts: true } } : state
    // Keep what couldn't be read, so it isn't lost when new data is saved over it.
    localStorage.setItem(`${KEY}:unreadable`, raw)
  } catch {
    // storage is blocked
  }
  return null
}

/** Returns false when the browser refuses to save (private mode, full quota). */
export function saveState(state: State): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

/** What another open tab just saved, or null if the event isn't about our data. */
export const fromStorageEvent = (key: string | null, value: string | null) =>
  key === KEY && value ? read(value) : null

export function savedRaw(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/** Wraps saved data as a backup file. Unreadable text is passed through untouched. */
export function backupOfRaw(raw: string): string {
  try {
    return JSON.stringify({ app: 'gahin', version: 1, data: JSON.parse(raw) }, null, 2)
  } catch {
    return raw
  }
}
