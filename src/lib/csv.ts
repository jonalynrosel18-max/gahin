import { dueDate } from './budget'
import { toPlain } from './money'
import { WALLET_IDS, WALLET_NAMES } from './types'
import type { Entry, State } from './types'

const TYPES: Record<Entry['kind'], string> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
  swipe: 'Card swipe',
}

/** Quoted, and defused so a spreadsheet never treats typed text as a formula. */
const text = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`

/** The activity log, oldest first. "Cash change" can be summed: transfers and card swipes move no cash out. */
export function toCsv(entries: Entry[]): string {
  const rows = [...entries].reverse().map((e) => {
    const change = e.kind === 'expense' ? -e.amount : e.kind === 'income' ? e.amount : 0
    return [
      e.date,
      TYPES[e.kind],
      text(e.label),
      e.kind === 'swipe' ? '' : WALLET_NAMES[e.walletId],
      e.toWalletId ? WALLET_NAMES[e.toWalletId] : '',
      toPlain(e.amount),
      toPlain(change),
    ].join(',')
  })
  // The byte-order mark makes Excel read accented text correctly too.
  return '﻿' + ['Date,Type,Description,Wallet,To wallet,Amount (PHP),Cash change (PHP)', ...rows].join('\r\n')
}

/** Where things stand now: wallet balances, buckets and debts, with due dates. */
export function toSnapshotCsv(s: State): string {
  const rows = [
    ...WALLET_IDS.map((id) => ['Wallet', text(WALLET_NAMES[id]), '', WALLET_NAMES[id], '', toPlain(s.balances[id]), '', '', '', '']),
    ...s.buckets.map((b) => [
      'Bucket',
      text(b.name),
      b.category,
      WALLET_NAMES[b.walletId],
      b.category === 'emergency' ? '' : dueDate(b),
      '',
      toPlain(b.target),
      toPlain(b.saved),
      '',
      '',
    ]),
    ...s.debts.map((d) => [
      'Debt',
      text(d.name),
      '',
      WALLET_NAMES[d.walletId],
      dueDate(d),
      '',
      '',
      '',
      toPlain(d.balance),
      toPlain(d.installment),
    ]),
  ]
  const header = 'Section,Name,Category,Wallet,Due date,Balance,Target,Saved,Owed,Installment'
  return '\uFEFF' + [header, ...rows.map((cells) => cells.join(','))].join('\r\n')
}
