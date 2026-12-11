import { addMonth, cutoffsLeft, isoDate, nextDayOfMonth, nextDueFor, nextPayday, perMonth } from './dates'
import { owedOn, paidOn } from './clients'
import { formatPeso } from './money'
import { WALLET_IDS, WALLET_NAMES } from './types'
import { bonusPlan, monthPlan } from './tools'
import { t as tr } from './i18n'
import type {
  Bucket,
  Category,
  Centavos,
  Debt,
  Entry,
  EntryUndo,
  Payment,
  Project,
  Settings,
  Spend,
  State,
  Transfer,
  WalletId,
} from './types'

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

// ---------- selectors ----------

export const dueDate = (b: { dueYear: number; dueMonth: number; dueDay: number }) => isoDate(b.dueYear, b.dueMonth, b.dueDay)
export const byDue = (a: Bucket, b: Bucket) => dueDate(a).localeCompare(dueDate(b))

export const transferAmount = (t: Transfer) => sum(t.parts.map((p) => p.amount))

export const pendingFor = (s: State, bucketId: string) =>
  sum(s.transfers.filter((t) => !t.done).flatMap((t) => t.parts).filter((p) => p.bucketId === bucketId).map((p) => p.amount))

export const total = (s: State) => sum(WALLET_IDS.map((id) => s.balances[id]))

/** Money locked for buckets, including split pay that hasn't been moved yet. */
export const committed = (s: State) =>
  sum(s.buckets.map((b) => b.saved)) + sum(s.transfers.filter((t) => !t.done).map(transferAmount)) + s.wants.left

export const safeToSpend = (s: State) => total(s) - committed(s)

/** Reserved money that is expected to sit in this wallet right now. */
export const earmarked = (s: State, wallet: WalletId) =>
  sum(s.buckets.filter((b) => b.walletId === wallet).map((b) => b.saved)) +
  sum(s.transfers.filter((t) => !t.done && t.from === wallet).map(transferAmount))

/** Money in a wallet that nothing has been set aside from. */
export const available = (s: State, wallet: WalletId) => Math.max(0, s.balances[wallet] - earmarked(s, wallet))

/** Still to be set aside this cycle. */
export const remaining = (s: State, b: Bucket) => Math.max(0, b.target - b.saved - b.spent - pendingFor(s, b.id))

/** Rounded up to a whole peso so transfers are easy to type. */
export function perCutoff(s: State, b: Bucket, today: string): Centavos {
  // No deadline, so nothing to pace unless a freed installment was pointed here.
  if (b.category === 'emergency') return Math.min(remaining(s, b), Math.ceil((b.boost ?? 0) / perMonth(s.settings.pay) / 100) * 100)
  const left = remaining(s, b)
  // A monthly boost is spread over the month's paydays.
  const { pay } = s.settings
  const share = left / cutoffsLeft(today, dueDate(b), s.coveredThrough, pay) + (b.boost ?? 0) / perMonth(pay)
  return Math.min(left, Math.ceil(share / 100) * 100)
}

/** Recommended allocation per bucket; the soonest due date is funded first. */
export function recommendSplit(s: State, amount: Centavos, today: string): Record<string, Centavos> {
  let left = amount
  const split: Record<string, Centavos> = {}
  for (const b of [...s.buckets].sort(byDue)) {
    const share = Math.min(perCutoff(s, b, today), left)
    if (share > 0) split[b.id] = share
    left -= share
  }
  return split
}

// ---------- actions ----------

export interface BucketInput {
  id?: string
  name: string
  category: Category
  target: Centavos
  walletId: WalletId
  dueMonth: number
  dueDay: number
}

export interface DebtInput {
  id?: string
  name: string
  balance: Centavos
  installment: Centavos
  walletId: WalletId
  dueDay: number
}

export interface ProjectInput {
  id?: string
  client: string
  name: string
  fee: Centavos
  walletId: WalletId
  due: string
}

export type Action =
  | {
      type: 'saveProject'
      input: ProjectInput
      /** Only read when the project is new. */
      downpayment?: { amount: Centavos; credit: boolean }
      now: string
      today: string
    }
  | { type: 'deleteProject'; id: string }
  | { type: 'logPayment'; id: string; amount: Centavos; walletId: WalletId; note: string; now: string; today: string }
  | { type: 'undoPayment'; id: string; paymentId: string }
  | { type: 'saveBucket'; input: BucketInput; today: string }
  | { type: 'fund'; id: string; from: WalletId; amount: Centavos; today: string }
  | { type: 'deleteBucket'; id: string }
  | { type: 'split'; amount: Centavos; source: WalletId; allocations: Record<string, Centavos>; today: string }
  | { type: 'toggleTransfer'; id: string; today: string }
  | {
      type: 'expense'
      amount: Centavos
      walletId: WalletId
      bucketId?: string
      label: string
      today: string
      wants?: boolean
      tithe?: boolean
    }
  | { type: 'income'; amount: Centavos; walletId: WalletId; label: string; today: string; interest?: boolean }
  | { type: 'setWantsCap'; cap: Centavos }
  | { type: 'resetWants'; today: string }
  | { type: 'setApy'; walletId: WalletId; rate: number }
  | { type: 'transfer'; amount: Centavos; from: WalletId; to: WalletId; today: string }
  | { type: 'saveDebt'; input: DebtInput; today: string }
  | { type: 'deleteDebt'; id: string }
  | { type: 'payDebt'; id: string; amount: Centavos; walletId: WalletId; today: string }
  | { type: 'rollover'; id: string; to: { kind: 'debt' | 'bucket'; id: string } | { kind: 'free' } }
  | { type: 'bonus'; amount: Centavos; walletId: WalletId; tithe: boolean; plan: 'debts' | 'goals'; today: string }
  | { type: 'swipe'; amount: Centavos; label: string; today: string; date?: string }
  | { type: 'deleteEntry'; id: string }
  | {
      type: 'editEntry'
      id: string
      amount: Centavos
      walletId: WalletId
      toWalletId?: WalletId
      label: string
      date: string
    }
  | { type: 'startMonth'; month: number; year: number }
  | { type: 'setSettings'; patch: Partial<Settings> }
  | { type: 'setBalance'; walletId: WalletId; amount: Centavos; today: string }
  | { type: 'replace'; state: State }

const validAmount = (n: number) => Number.isSafeInteger(n) && n > 0

const adjust = (balances: State['balances'], wallet: WalletId, delta: Centavos) => ({
  ...balances,
  [wallet]: balances[wallet] + delta,
})

const log = (s: State, entry: Omit<Entry, 'id'>, id = newId()) => [{ id, ...entry }, ...s.entries].slice(0, 2000)

/** The ledger line for a payment shares its id, so undo can find it. */
const entryFor = (paymentId: string) => `pay-${paymentId}`

/** Records a client payment and, unless the money is already counted, credits the wallet. */
function receive(s: State, project: Project, payment: Payment, today: string): State {
  const next = {
    ...s,
    projects: s.projects.map((p) => (p.id === project.id ? { ...p, payments: [...p.payments, payment] } : p)),
  }
  if (!payment.credited) return next
  const { amount, walletId } = payment
  const label = `${project.client} · ${project.name}`
  return {
    ...next,
    balances: adjust(s.balances, walletId, amount),
    entries: log(s, { date: today, kind: 'income', amount, walletId, label }, entryFor(payment.id)),
  }
}

/** Removes a bucket's unmoved reservations, dropping transfers that end up empty. */
const dropPending = (transfers: Transfer[], bucketId: string, includeDone = false) =>
  transfers
    .map((t) => (t.done && !includeDone ? t : { ...t, parts: t.parts.filter((p) => p.bucketId !== bucketId) }))
    .filter((t) => t.parts.length > 0)

/** Sets money aside for buckets: at once where it already sits, otherwise as pending transfers. */
function reserve(s: State, source: WalletId, shares: [string, Centavos][]): State {
  const moves = new Map<WalletId, Transfer>()
  const alreadyThere = new Map<string, Centavos>()
  for (const [bucketId, amount] of shares) {
    const to = s.buckets.find((b) => b.id === bucketId)!.walletId
    if (to === source) {
      alreadyThere.set(bucketId, amount)
      continue
    }
    const move = moves.get(to) ?? { id: newId(), from: source, to, parts: [], done: false }
    move.parts.push({ bucketId, amount })
    moves.set(to, move)
  }
  return {
    ...s,
    buckets: s.buckets.map((b) => ({ ...b, saved: b.saved + (alreadyThere.get(b.id) ?? 0) })),
    transfers: [...s.transfers, ...moves.values()],
  }
}

function payDebt(s: State, id: string, amount: Centavos, walletId: WalletId, today: string): State {
  const debt = s.debts.find((d) => d.id === id)
  if (!debt || !validAmount(amount) || amount > debt.balance || amount > s.balances[walletId]) return s
  const paid = debt.paid + amount
  const next: Debt =
    paid >= debt.installment
      ? { ...debt, balance: debt.balance - amount, paid: 0, ...addMonth(debt.dueMonth, debt.dueYear) }
      : { ...debt, balance: debt.balance - amount, paid }
  return {
    ...s,
    debts: s.debts.map((d) => (d.id === id ? next : d)),
    rollovers: next.balance === 0 ? [...s.rollovers, { id, name: debt.name, amount: debt.installment }] : s.rollovers,
    balances: adjust(s.balances, walletId, -amount),
    entries: log(s, { date: today, kind: 'expense', amount, walletId, label: `${tr('Debt')}: ${debt.name}`, category: 'needs' }),
  }
}

const SPENT_ON: Record<Category, Spend> = {
  bill: 'needs',
  emergency: 'needs',
  event: 'goals',
  cover: 'other',
}

/** Invalid actions return the same state object; the UI validates first to explain why. */
export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'replace':
      return a.state

    case 'setBalance': {
      const change = a.amount - s.balances[a.walletId]
      if (!Number.isSafeInteger(a.amount) || a.amount < 0 || change === 0) return s
      const entry = { date: a.today, walletId: a.walletId, amount: Math.abs(change), label: tr('Balance correction') }
      return {
        ...s,
        balances: adjust(s.balances, a.walletId, change),
        entries: log(s, { ...entry, kind: change > 0 ? 'income' : 'expense', adjust: true }),
      }
    }

    case 'saveProject': {
      const { id, fee, walletId } = a.input
      const client = a.input.client.trim()
      const name = a.input.name.trim()
      const old = s.projects.find((p) => p.id === id)
      const down = old ? 0 : (a.downpayment?.amount ?? 0)
      const valid =
        client && name && validAmount(fee) && /^\d{4}-\d{2}-\d{2}$/.test(a.input.due) && (down === 0 || validAmount(down))
      if (!valid || fee < (old ? paidOn(old) : down)) return s
      const fields = { client, name, fee, walletId, due: a.input.due }
      if (old) return { ...s, projects: s.projects.map((p) => (p.id === old.id ? { ...old, ...fields } : p)) }
      const project: Project = { id: newId(), createdAt: a.now, payments: [], ...fields }
      const next = { ...s, projects: [...s.projects, project] }
      if (down === 0) return next
      const credited = a.downpayment!.credit
      return receive(next, project, { id: newId(), amount: down, walletId, note: 'Downpayment', at: a.now, credited }, a.today)
    }

    case 'deleteProject':
      return { ...s, projects: s.projects.filter((p) => p.id !== a.id) }

    case 'logPayment': {
      const project = s.projects.find((p) => p.id === a.id)
      if (!project || !validAmount(a.amount) || a.amount > owedOn(project)) return s
      const { amount, walletId, now } = a
      const payment: Payment = { id: newId(), amount, walletId, note: a.note.trim(), at: now, credited: true }
      return receive(s, project, payment, a.today)
    }

    case 'undoPayment': {
      const project = s.projects.find((p) => p.id === a.id)
      const payment = project?.payments.find((x) => x.id === a.paymentId)
      if (!project || !payment || (payment.credited && s.balances[payment.walletId] < payment.amount)) return s
      return {
        ...s,
        projects: s.projects.map((p) =>
          p.id === project.id ? { ...p, payments: p.payments.filter((x) => x.id !== payment.id) } : p,
        ),
        balances: payment.credited ? adjust(s.balances, payment.walletId, -payment.amount) : s.balances,
        entries: s.entries.filter((e) => e.id !== entryFor(payment.id)),
      }
    }

    case 'saveDebt': {
      const { id, name, balance, installment, dueDay } = a.input
      if (!name.trim() || !validAmount(balance) || !validAmount(installment)) return s
      const old = s.debts.find((d) => d.id === id)
      const due =
        old && old.dueDay === dueDay ? { dueMonth: old.dueMonth, dueYear: old.dueYear } : nextDayOfMonth(dueDay, a.today)
      const next: Debt = { paid: 0, ...old, ...a.input, ...due, name: name.trim(), id: old?.id ?? newId() }
      return { ...s, debts: old ? s.debts.map((d) => (d.id === old.id ? next : d)) : [...s.debts, next] }
    }

    case 'deleteDebt':
      return {
        ...s,
        debts: s.debts.filter((d) => d.id !== a.id),
        rollovers: s.rollovers.filter((r) => r.id !== a.id),
      }

    case 'payDebt':
      return payDebt(s, a.id, a.amount, a.walletId, a.today)

    case 'rollover': {
      const freed = s.rollovers.find((r) => r.id === a.id)
      if (!freed) return s
      const to = a.to
      if (to.kind === 'debt' && !s.debts.some((d) => d.id === to.id && d.balance > 0)) return s
      if (to.kind === 'bucket' && !s.buckets.some((b) => b.id === to.id)) return s
      return {
        ...s,
        rollovers: s.rollovers.filter((r) => r.id !== a.id),
        debts: s.debts.map((d) =>
          to.kind === 'debt' && d.id === to.id ? { ...d, installment: d.installment + freed.amount } : d,
        ),
        buckets: s.buckets.map((b) =>
          to.kind === 'bucket' && b.id === to.id ? { ...b, boost: (b.boost ?? 0) + freed.amount } : b,
        ),
      }
    }

    case 'bonus': {
      if (!validAmount(a.amount)) return s
      const plan = bonusPlan(s, a.amount, a.tithe, a.plan)
      let next: State = {
        ...s,
        balances: adjust(s.balances, a.walletId, a.amount),
        entries: log(s, { date: a.today, kind: 'income', amount: a.amount, walletId: a.walletId, label: tr('13th month / bonus') }),
      }
      if (plan.tithe > 0) {
        next = {
          ...next,
          balances: adjust(next.balances, a.walletId, -plan.tithe),
          entries: log(next, { date: a.today, kind: 'expense', amount: plan.tithe, walletId: a.walletId, label: `${tr('Tithe')} (10%)`, category: 'tithe' }),
        }
      }
      const shares = Object.entries(plan.shares)
      if (a.plan === 'goals') return reserve(next, a.walletId, shares)
      return shares.reduce((acc, [id, amount]) => payDebt(acc, id, amount, a.walletId, a.today), next)
    }

    case 'setSettings': {
      const next = { ...s, settings: { ...s.settings, ...a.patch } }
      // What was covered under the old schedule says nothing about the new one.
      return a.patch.pay ? { ...next, coveredThrough: null } : next
    }

    case 'setWantsCap': {
      if (!Number.isSafeInteger(a.cap) || a.cap < 0) return s
      const spent = Math.max(0, s.wants.cap - s.wants.left)
      return { ...s, wants: { ...s.wants, cap: a.cap, left: Math.max(0, a.cap - spent) } }
    }

    case 'resetWants':
      return { ...s, wants: { ...s.wants, left: s.wants.cap, resetOn: a.today } }

    case 'setApy':
      if (!(a.rate >= 0 && a.rate <= 100)) return s
      return { ...s, apy: { ...s.apy, [a.walletId]: a.rate } }

    case 'swipe': {
      if (!validAmount(a.amount)) return s
      const old = s.buckets.find((b) => b.category === 'cover')
      const base: Bucket = old ?? {
        id: 'cover',
        name: 'Credit Card / BNPL Cover',
        category: 'cover',
        target: 0,
        saved: 0,
        spent: 0,
        walletId: 'gcash',
        dueDay: 25,
        ...nextDayOfMonth(25, a.today),
      }
      // An empty cover bucket starts a new statement cycle; an unpaid one keeps its date.
      const due = base.saved === 0 ? nextDayOfMonth(base.dueDay, a.today) : {}
      const saved = base.saved + a.amount
      const cover: Bucket = { ...base, ...due, saved, target: saved }
      return {
        ...s,
        buckets: old ? s.buckets.map((b) => (b.id === old.id ? cover : b)) : [...s.buckets, cover],
        entries: log(s, { date: a.date ?? a.today, kind: 'swipe', amount: a.amount, walletId: cover.walletId, label: a.label, undo: {} }),
      }
    }

    case 'startMonth': {
      const ids = new Set(monthPlan(s, a).items.map((i) => i.id))
      if (ids.size === 0) return s
      const due = { dueMonth: a.month, dueYear: a.year }
      return {
        ...s,
        buckets: s.buckets.map((b) => (b.category === 'bill' && ids.has(b.id) ? { ...b, ...due, saved: 0, spent: 0 } : b)),
        debts: s.debts.map((d) => (ids.has(d.id) ? { ...d, ...due, paid: 0 } : d)),
        transfers: s.buckets
          .filter((b) => b.category === 'bill' && ids.has(b.id))
          .reduce((transfers, b) => dropPending(transfers, b.id), s.transfers),
      }
    }

    case 'saveBucket': {
      const { id, name, target, dueMonth, dueDay } = a.input
      const old = s.buckets.find((b) => b.id === id)
      // The cover bucket's target is whatever has been swiped, which may be nothing.
      const isCover = a.input.category === 'cover'
      if (!name.trim() || !(validAmount(target) || (isCover && old && target === 0))) return s
      // Keep the year when the date is untouched, so an overdue bucket isn't silently pushed out.
      const due =
        old && old.dueMonth === dueMonth && old.dueDay === dueDay
          ? { dueMonth, dueYear: old.dueYear }
          : isCover || a.input.category === 'emergency'
            ? nextDayOfMonth(dueDay, a.today)
            : nextDueFor(dueMonth, dueDay, a.today)
      const next: Bucket = {
        saved: 0,
        spent: 0,
        ...old,
        ...a.input,
        ...due,
        name: name.trim(),
        id: old?.id ?? newId(),
      }
      return {
        ...s,
        buckets: old ? s.buckets.map((b) => (b.id === old.id ? next : b)) : [...s.buckets, next],
        transfers: old && old.walletId !== next.walletId ? dropPending(s.transfers, old.id) : s.transfers,
      }
    }

    case 'fund': {
      const bucket = s.buckets.find((b) => b.id === a.id)
      if (!bucket || !validAmount(a.amount) || a.amount > remaining(s, bucket) || a.amount > available(s, a.from)) return s
      const buckets = s.buckets.map((b) => (b.id === bucket.id ? { ...b, saved: b.saved + a.amount } : b))
      // Money already in the bucket's wallet only changes what it is meant for.
      if (a.from === bucket.walletId) return { ...s, buckets }
      return {
        ...s,
        buckets,
        balances: adjust(adjust(s.balances, a.from, -a.amount), bucket.walletId, a.amount),
        entries: log(s, {
          date: a.today,
          kind: 'transfer',
          amount: a.amount,
          walletId: a.from,
          toWalletId: bucket.walletId,
          label: `${tr('Set aside')}: ${bucket.name}`,
        }),
      }
    }

    case 'deleteBucket':
      return {
        ...s,
        buckets: s.buckets.filter((b) => b.id !== a.id),
        transfers: dropPending(s.transfers, a.id, true),
      }

    case 'split': {
      const shares = Object.entries(a.allocations).filter(([, v]) => v !== 0)
      const targets = new Map(s.buckets.map((b) => [b.id, b]))
      const valid =
        validAmount(a.amount) &&
        sum(shares.map(([, v]) => v)) <= a.amount &&
        shares.every(([id, v]) => validAmount(v) && targets.has(id) && v <= remaining(s, targets.get(id)!))
      if (!valid) return s

      const reserved = reserve(s, a.source, shares)
      return {
        ...reserved,
        balances: adjust(s.balances, a.source, a.amount),
        transfers: reserved.transfers.filter((t) => !t.done),
        entries: log(s, { date: a.today, kind: 'income', amount: a.amount, walletId: a.source, label: tr('Payday') }),
        // With no fixed date, nothing is counted as already received.
        coveredThrough:
          s.settings.pay.kind === 'none' ? null : nextPayday(a.today, s.coveredThrough, s.settings.pay),
      }
    }

    case 'toggleTransfer': {
      const t = s.transfers.find((x) => x.id === a.id)
      if (!t || transferError(s, t)) return s
      const amount = transferAmount(t)
      const sign = t.done ? -1 : 1
      const entryId = `move-${t.id}`
      return {
        ...s,
        balances: adjust(adjust(s.balances, t.from, -sign * amount), t.to, sign * amount),
        buckets: s.buckets.map((b) => ({
          ...b,
          saved: b.saved + sign * sum(t.parts.filter((p) => p.bucketId === b.id).map((p) => p.amount)),
        })),
        transfers: s.transfers.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)),
        entries: t.done
          ? s.entries.filter((e) => e.id !== entryId)
          : log(
              s,
              { date: a.today, kind: 'transfer', amount, walletId: t.from, toWalletId: t.to, label: tr('Payday transfer') },
              entryId,
            ),
      }
    }

    case 'expense': {
      if (!validAmount(a.amount) || a.amount > s.balances[a.walletId]) return s
      const bucket = s.buckets.find((b) => b.id === a.bucketId)
      let buckets = s.buckets
      const undo: EntryUndo = {}
      if (bucket) {
        const saved = bucket.saved - Math.min(a.amount, bucket.saved)
        const spent = bucket.spent + a.amount
        // A bill counts as paid whatever the amount; an event stays open until the target is spent.
        // Card cover and the emergency fund are balances, so they never roll forward.
        const next: Bucket =
          bucket.category === 'cover'
            ? { ...bucket, saved, target: saved, spent: 0 }
            : bucket.category === 'emergency'
              ? { ...bucket, saved, spent: 0 }
              : bucket.category === 'bill'
            ? { ...bucket, saved, spent: 0, ...addMonth(bucket.dueMonth, bucket.dueYear) }
            : spent >= bucket.target
              ? { ...bucket, saved, spent: 0, dueYear: bucket.dueYear + 1 }
              : { ...bucket, saved, spent }
        buckets = s.buckets.map((b) => (b.id === bucket.id ? next : b))
        undo.bucket = {
          id: bucket.id,
          saved: bucket.saved - next.saved,
          spent: bucket.spent - next.spent,
          months: (next.dueYear - bucket.dueYear) * 12 + next.dueMonth - bucket.dueMonth,
        }
      }
      // A want from before this week began was never part of this week's envelope.
      const taken = a.wants && a.today >= (s.wants.resetOn ?? '') ? Math.min(a.amount, s.wants.left) : 0
      if (a.wants) Object.assign(undo, { wants: taken, week: s.wants.resetOn })
      const category: Spend = a.tithe ? 'tithe' : a.wants ? 'wants' : bucket ? SPENT_ON[bucket.category] : 'other'
      return {
        ...s,
        buckets,
        wants: taken ? { ...s.wants, left: s.wants.left - taken } : s.wants,
        balances: adjust(s.balances, a.walletId, -a.amount),
        entries: log(s, { date: a.today, kind: 'expense', amount: a.amount, walletId: a.walletId, label: a.label, category, undo }),
      }
    }

    case 'income':
      if (!validAmount(a.amount)) return s
      return {
        ...s,
        balances: adjust(s.balances, a.walletId, a.amount),
        entries: log(s, {
          date: a.today,
          kind: 'income',
          amount: a.amount,
          walletId: a.walletId,
          label: a.label,
          ...(a.interest && { interest: true }),
          undo: {},
        }),
      }

    case 'transfer':
      if (!validAmount(a.amount) || a.from === a.to || a.amount > s.balances[a.from]) return s
      return {
        ...s,
        balances: adjust(adjust(s.balances, a.from, -a.amount), a.to, a.amount),
        entries: log(s, {
          date: a.today,
          kind: 'transfer',
          amount: a.amount,
          walletId: a.from,
          toWalletId: a.to,
          label: tr('Transfer'),
          undo: {},
        }),
      }

    case 'deleteEntry':
      return removeEntry(s, a.id)

    case 'editEntry':
      return editEntry(s, a)
  }
}

/** Takes a hand-logged entry back out, or changes nothing if its money has already moved on. */
function removeEntry(s: State, id: string): State {
  const entry = s.entries.find((e) => e.id === id)
  if (!entry?.undo) return s
  const { kind, amount, walletId, toWalletId, undo } = entry
  const next = { ...s, entries: s.entries.filter((e) => e.id !== id) }

  if (kind === 'income') {
    if (s.balances[walletId] < amount) return s
    return { ...next, balances: adjust(s.balances, walletId, -amount) }
  }
  if (kind === 'transfer') {
    if (!toWalletId || s.balances[toWalletId] < amount) return s
    return { ...next, balances: adjust(adjust(s.balances, toWalletId, -amount), walletId, amount) }
  }
  if (kind === 'swipe') {
    const cover = s.buckets.find((b) => b.category === 'cover')
    if (!cover || cover.saved < amount) return s
    const saved = cover.saved - amount
    return { ...next, buckets: s.buckets.map((b) => (b.id === cover.id ? { ...b, saved, target: saved } : b)) }
  }

  const back = undo.bucket
  const wants = undo.wants && undo.week === s.wants.resetOn ? undo.wants : 0
  return {
    ...next,
    balances: adjust(s.balances, walletId, amount),
    // Only this week's envelope can be refilled.
    wants: wants ? { ...s.wants, left: Math.min(s.wants.cap, s.wants.left + wants) } : s.wants,
    buckets: s.buckets.map((b) => {
      if (b.id !== back?.id) return b
      const saved = b.saved + back.saved
      const months = b.dueYear * 12 + b.dueMonth - 1 - back.months
      return {
        ...b,
        saved,
        spent: Math.max(0, b.spent + back.spent),
        dueYear: Math.floor(months / 12),
        dueMonth: (months % 12) + 1,
        ...(b.category === 'cover' && { target: saved }),
      }
    }),
  }
}

/** Undoes the old entry and logs the corrected one in its place, or changes nothing. */
function editEntry(s: State, a: Extract<Action, { type: 'editEntry' }>): State {
  const old = s.entries.find((e) => e.id === a.id)
  const base = removeEntry(s, a.id)
  if (!old?.undo || base === s || !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) return s
  const { amount, walletId, label, date } = a
  const redo: Action =
    old.kind === 'income'
      ? { type: 'income', amount, walletId, label, today: date, interest: old.interest }
      : old.kind === 'transfer'
        ? { type: 'transfer', amount, from: walletId, to: a.toWalletId ?? old.toWalletId!, today: date }
        : old.kind === 'swipe'
          ? { type: 'swipe', amount, label, today: date }
          : {
              type: 'expense',
              amount,
              walletId,
              label,
              today: date,
              bucketId: old.undo.bucket?.id,
              wants: old.undo.wants !== undefined,
              tithe: old.category === 'tithe',
            }
  const result = reducer(base, redo)
  if (result === base) return s
  const logged = result.entries[0]
  const entry: Entry = { ...logged, id: old.id, label, ...(old.category && { category: old.category }) }
  // A correction must not charge a newer week's wants, or restart the card's billing cycle.
  const wants = old.undo.wants !== undefined && old.undo.week !== s.wants.resetOn ? base.wants : result.wants
  const cover = s.buckets.find((b) => b.category === 'cover')
  const buckets =
    old.kind === 'swipe' && cover
      ? result.buckets.map((b) => (b.id === cover.id ? { ...b, dueMonth: cover.dueMonth, dueYear: cover.dueYear } : b))
      : result.buckets
  if (wants !== result.wants) entry.undo = { ...logged.undo, wants: old.undo.wants, week: old.undo.week }
  return { ...result, wants, buckets, entries: s.entries.map((e) => (e.id === old.id ? entry : e)) }
}

/** Why a payday transfer can't be ticked or unticked right now, or null if it can. */
export function transferError(s: State, t: Transfer): string | null {
  const amount = transferAmount(t)
  const [wallet, needed] = t.done ? [t.to, amount] : [t.from, amount]
  if (s.balances[wallet] < needed)
    return tr('{wallet} only has {amount}', { wallet: WALLET_NAMES[wallet], amount: formatPeso(s.balances[wallet]) })
  if (t.done && t.parts.some((p) => (s.buckets.find((b) => b.id === p.bucketId)?.saved ?? 0) < p.amount))
    return tr('Some of this money has already been spent')
  return null
}
