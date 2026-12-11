import { defaultSettings } from './backup'
import { nextDueFor, isoDate, addMonth, todayISO } from './dates'
import type { Bucket, Debt, State, WalletId } from './types'

type Seed = [id: string, name: string, target: number, saved: number, walletId: WalletId, month: number, day: number]

const bills: Seed[] = [
  ['rent', 'Rent', 8000, 4000, 'gotyme', 0, 30],
  ['meralco', 'Meralco', 2800, 1400, 'gcash', 0, 22],
  ['internet', 'Home Internet', 1699, 1699, 'maya', 0, 18],
]

const events: Seed[] = [
  ['christmas', 'Christmas & Noche Buena', 15000, 11000, 'gotyme', 12, 24],
  ['mom', "Mom's Birthday", 5000, 1500, 'maya', 5, 12],
  ['school', 'School Enrollment', 8000, 2000, 'seabank', 6, 5],
  ['siargao', 'Siargao Trip', 18000, 4000, 'seabank', 8, 14],
]

/** A blank start for real use: no money, no records. */
export const emptyState = (): State => ({
  balances: { gcash: 0, maya: 0, gotyme: 0, seabank: 0, cash: 0 },
  buckets: [],
  debts: [],
  projects: [],
  rollovers: [],
  transfers: [],
  entries: [],
  coveredThrough: null,
  settings: defaultSettings(),
  wants: { cap: 0, left: 0, resetOn: null },
  apy: {},
})

/** Realistic sample data, dated relative to today so the demo never goes stale. */
export function seedState(today: string): State {
  const [year, month] = today.split('-').map(Number)

  const toBucket = (category: Bucket['category']) => ([id, name, target, saved, walletId, m, day]: Seed): Bucket => {
    let due = nextDueFor(m || month, day, today)
    // A monthly bill whose day has passed is next due this coming month, not next year.
    if (category !== 'event' && isoDate(year, month, day) < today) due = addMonth(month, year)
    return { id, name, category, target: target * 100, saved: saved * 100, spent: 0, walletId, dueDay: day, ...due }
  }

  const toDebt = (id: string, name: string, balance: number, installment: number, walletId: WalletId, day: number): Debt => {
    const due = isoDate(year, month, day) < today ? addMonth(month, year) : { dueMonth: month, dueYear: year }
    return { id, name, balance: balance * 100, installment: installment * 100, paid: 0, walletId, dueDay: day, ...due }
  }

  // Sample payments are already part of the sample balances, so none is credited.
  const stamp = new Date(`${today}T09:00:00`).toISOString()
  const inDays = (days: number) => todayISO(new Date(year, month - 1, Number(today.slice(8)) + days))
  const toProject = (id: string, client: string, name: string, fee: number, paid: number, walletId: WalletId, days: number) => ({
    id,
    client,
    name,
    fee: fee * 100,
    walletId,
    due: inDays(days),
    createdAt: stamp,
    payments: [{ id: `${id}-down`, amount: paid * 100, walletId, note: 'Downpayment', at: stamp, credited: false }],
  })

  return {
    projects: [
      toProject('bakery', 'Aling Nena', 'Bakery website', 18000, 8000, 'gcash', 9),
      toProject('pos', 'Kuya Jun', 'Sari-sari POS app', 35000, 15000, 'maya', 30),
    ],
    debts: [
      toDebt('ate', 'Loan from Ate', 1000, 1000, 'gcash', 20),
      toDebt('phone', 'Phone installment', 7500, 1250, 'maya', 28),
    ],
    rollovers: [],
    balances: { gcash: 1845000, maya: 1230000, gotyme: 2100000, seabank: 4550000, cash: 250000 },
    buckets: [
      ...bills.map(toBucket('bill')),
      ...events.map(toBucket('event')),
      ...([['ef', 'Emergency Fund', 50000, 30000, 'seabank', 0, 30]] as Seed[]).map(toBucket('emergency')),
    ],
    settings: {
      ...defaultSettings(),
      incomes: [
        { id: 'cutoff15', name: '15th cutoff', amount: 2200000, day: 15 },
        { id: 'cutoff30', name: '30th cutoff', amount: 2200000, day: 30 },
        { id: 'side', name: 'Side Hustle', amount: 500000, day: 5 },
      ],
    },
    wants: { cap: 150000, left: 150000, resetOn: today },
    // Example rates only; banks change them.
    apy: { seabank: 4.5, gotyme: 4, maya: 6 },
    transfers: [],
    entries: [],
    coveredThrough: null,
  }
}
