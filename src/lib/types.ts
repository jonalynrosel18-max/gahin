/** All money is whole centavos (integer). Format only at the edges. */
export type Centavos = number

export const WALLET_IDS = ['gcash', 'maya', 'gotyme', 'seabank', 'cash'] as const
export type WalletId = (typeof WALLET_IDS)[number]

export const WALLET_NAMES: Record<WalletId, string> = {
  gcash: 'GCash',
  maya: 'Maya',
  gotyme: 'GoTyme',
  seabank: 'SeaBank',
  cash: 'Cash',
}

/** `cover` holds money for card/BNPL statements; `emergency` has no deadline. */
export type Lang = 'en' | 'bis'

/** What an expense was for, used by the analytics bars. */
export const SPEND = ['needs', 'goals', 'tithe', 'wants', 'other'] as const
export type Spend = (typeof SPEND)[number]

/** A recurring monthly income. Days 15 and 30 are the two payday cutoffs. */
export interface Income {
  id: string
  name: string
  amount: Centavos
  day: number
}

/** How money usually arrives. */
export interface PaySchedule {
  /** `cutoffs` is the 15th and 30th; `none` means no fixed date, paced by the week. */
  kind: 'cutoffs' | 'days' | 'weekly' | 'biweekly' | 'none'
  /** Days of the month, for `days`. */
  days: number[]
  /** Any one payday, for `weekly` and `biweekly`. */
  anchor: string
}

export interface Settings {
  pay: PaySchedule
  hideAmounts: boolean
  /** Start every launch with balances masked. */
  hideOnLaunch: boolean
  lang: Lang
  theme: 'light' | 'dark'
  /** Emergency fund target, in months of essential bills. */
  efMonths: number
  salaryWallet: WalletId
  incomes: Income[]
}

export interface Payment {
  id: string
  amount: Centavos
  walletId: WalletId
  note: string
  /** ISO date and time it was recorded. */
  at: string
  /** Whether it was added to the wallet balance, so undo knows what to take back. */
  credited: boolean
}

/** Commissioned work a client pays for, possibly in parts. */
export interface Project {
  id: string
  client: string
  name: string
  fee: Centavos
  walletId: WalletId
  due: string
  createdAt: string
  payments: Payment[]
}

export type Category = 'bill' | 'event' | 'cover' | 'emergency'

export interface Bucket {
  id: string
  name: string
  category: Category
  target: Centavos
  /** Reserved for this bucket right now. */
  saved: Centavos
  /** Already paid toward the current cycle. */
  spent: Centavos
  walletId: WalletId
  /** Preferred day of month; clamped to the month's length (31 → Feb 28). */
  dueDay: number
  dueMonth: number
  dueYear: number
  /** Extra per month, redirected from a paid-off debt. */
  boost?: Centavos
}

export interface Debt {
  id: string
  name: string
  /** Still owed. */
  balance: Centavos
  /** Monthly installment. */
  installment: Centavos
  /** Paid toward the current installment. */
  paid: Centavos
  walletId: WalletId
  dueDay: number
  dueMonth: number
  dueYear: number
}

/** A paid-off debt whose installment still needs a new home. `id` is the debt's id. */
export interface Rollover {
  id: string
  name: string
  amount: Centavos
}

export interface TransferPart {
  bucketId: string
  amount: Centavos
}

/** One real-world wallet-to-wallet move created by a payday split. */
export interface Transfer {
  id: string
  from: WalletId
  to: WalletId
  parts: TransferPart[]
  done: boolean
}

/** What a hand-logged entry changed besides wallet balances, so it can be taken back. */
export interface EntryUndo {
  /** Taken from the bucket's saved and spent money, and months its due date moved on. */
  bucket?: { id: string; saved: Centavos; spent: Centavos; months: number }
  /** Taken from the weekly wants envelope, and which week that was. */
  wants?: Centavos
  week?: string | null
}

export interface Entry {
  id: string
  date: string
  kind: 'expense' | 'income' | 'transfer' | 'swipe'
  amount: Centavos
  walletId: WalletId
  toWalletId?: WalletId
  label: string
  category?: Spend
  /** Marks a balance correction, which is neither earning nor spending. */
  adjust?: boolean
  /** Marks income that is savings interest. */
  interest?: boolean
  /** Only on entries the user logged by hand; those can be edited and deleted. */
  undo?: EntryUndo
}

export interface State {
  balances: Record<WalletId, Centavos>
  buckets: Bucket[]
  debts: Debt[]
  rollovers: Rollover[]
  transfers: Transfer[]
  entries: Entry[]
  /** ISO date of the last payday already split, so it isn't counted twice. */
  coveredThrough: string | null
  settings: Settings
  projects: Project[]
  /** Weekly "guilt-free wants" envelope. A cap of 0 means it is off. */
  wants: { cap: Centavos; left: Centavos; resetOn: string | null }
  /** Yearly interest rate per wallet, in percent. */
  apy: Partial<Record<WalletId, number>>
}
