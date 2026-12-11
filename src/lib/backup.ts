import { DEFAULT_PAY } from './dates'
import { SPEND, WALLET_IDS } from './types'
import type { Settings, State } from './types'

type Check = (value: unknown) => boolean

const int: Check = (v) => Number.isSafeInteger(v)
const amount: Check = (v) => int(v) && (v as number) >= 0
const text: Check = (v) => typeof v === 'string'
const flag: Check = (v) => typeof v === 'boolean'
const isoDay: Check = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const within = (min: number, max: number): Check => (v) => int(v) && (v as number) >= min && (v as number) <= max
const oneOf = (...allowed: readonly string[]): Check => (v) => allowed.includes(v as string)
const optional = (check: Check): Check => (v) => v === undefined || check(v)
const list = (check: Check): Check => (v) => Array.isArray(v) && v.every(check)
const shape = (fields: Record<string, Check>): Check => (v) =>
  typeof v === 'object' && v !== null && Object.entries(fields).every(([k, check]) => check((v as Record<string, unknown>)[k]))

const wallet = oneOf(...WALLET_IDS)
const due = { dueDay: within(1, 31), dueMonth: within(1, 12), dueYear: within(2000, 9999) }

const isState = shape({
  balances: shape(Object.fromEntries(WALLET_IDS.map((id) => [id, int]))),
  buckets: list(
    shape({
      ...due,
      id: text,
      name: text,
      category: oneOf('bill', 'event', 'cover', 'emergency'),
      target: amount,
      saved: amount,
      spent: amount,
      walletId: wallet,
      boost: optional(amount),
    }),
  ),
  debts: list(
    shape({ ...due, id: text, name: text, balance: amount, installment: amount, paid: amount, walletId: wallet }),
  ),
  rollovers: list(shape({ id: text, name: text, amount })),
  transfers: list(
    shape({ id: text, from: wallet, to: wallet, done: flag, parts: list(shape({ bucketId: text, amount })) }),
  ),
  entries: list(
    shape({
      id: text,
      date: isoDay,
      kind: oneOf('expense', 'income', 'transfer', 'swipe'),
      amount,
      walletId: wallet,
      toWalletId: optional(wallet),
      label: text,
      category: optional(oneOf(...SPEND)),
      interest: optional(flag),
      adjust: optional(flag),
      undo: optional(
        shape({
          bucket: optional(shape({ id: text, saved: int, spent: int, months: int })),
          wants: optional(amount),
          week: optional((v) => v === null || isoDay(v)),
        }),
      ),
    }),
  ),
  coveredThrough: (v) => v === null || isoDay(v),
  projects: list(
    shape({
      id: text,
      client: text,
      name: text,
      fee: amount,
      walletId: wallet,
      due: isoDay,
      createdAt: text,
      payments: list(shape({ id: text, amount, walletId: wallet, note: text, at: text, credited: flag })),
    }),
  ),
  settings: shape({
    hideAmounts: flag,
    hideOnLaunch: flag,
    lang: oneOf('en', 'bis'),
    theme: oneOf('light', 'dark'),
    efMonths: within(1, 24),
    salaryWallet: wallet,
    pay: shape({
      kind: oneOf('cutoffs', 'days', 'weekly', 'biweekly', 'none'),
      days: (v) => list(within(1, 31))(v) && (v as unknown[]).length > 0,
      anchor: isoDay,
    }),
    incomes: list(shape({ id: text, name: text, amount, day: within(1, 31) })),
  }),
  wants: shape({ cap: amount, left: amount, resetOn: (v) => v === null || isoDay(v) }),
  apy: (v) =>
    typeof v === 'object' &&
    v !== null &&
    Object.entries(v).every(([id, rate]) => wallet(id) && typeof rate === 'number' && rate >= 0 && rate <= 100),
})

export const defaultSettings = (): Settings => ({
  hideAmounts: false,
  hideOnLaunch: false,
  lang: 'bis',
  theme: 'light',
  efMonths: 3,
  salaryWallet: 'gcash',
  pay: DEFAULT_PAY,
  incomes: [
    { id: 'cutoff15', name: '15th cutoff', amount: 0, day: 15 },
    { id: 'cutoff30', name: '30th cutoff', amount: 0, day: 30 },
  ],
})

/** Validates untrusted data, filling in fields that older versions didn't save. */
export function parseState(value: unknown): State | null {
  if (typeof value !== 'object' || value === null) return null
  const filled = {
    debts: [],
    rollovers: [],
    coveredThrough: null,
    wants: { cap: 0, left: 0, resetOn: null },
    apy: {},
    projects: [],
    ...value,
    settings: { ...defaultSettings(), ...(value as { settings?: object }).settings },
  }
  return isState(filled) ? (filled as unknown as State) : null
}

export const toBackup = (state: State, today: string) =>
  JSON.stringify({ app: 'gahin', version: 1, exportedAt: today, data: state }, null, 2)

export function parseBackup(file: string): State | null {
  try {
    const parsed = JSON.parse(file) as { app?: unknown; version?: unknown; data?: unknown }
    return parsed?.app === 'gahin' && parsed.version === 1 ? parseState(parsed.data) : null
  } catch {
    return null
  }
}
