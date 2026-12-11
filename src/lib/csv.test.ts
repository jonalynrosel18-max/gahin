import { describe, expect, it } from 'vitest'
import { toCsv } from './csv'
import type { Entry } from './types'

const entry = (over: Partial<Entry>): Entry => ({
  id: 'e', date: '2026-12-11', kind: 'expense', amount: 145050, walletId: 'gcash', label: 'Meralco', ...over,
})

describe('toCsv', () => {
  it('writes oldest first with plain numbers and the effect on cash', () => {
    const csv = toCsv([
      entry({ kind: 'swipe', amount: 100, label: 'Shoes' }),
      entry({ kind: 'transfer', amount: 200000, toWalletId: 'gotyme', label: 'Transfer' }),
      entry({ kind: 'income', amount: 2500000, label: 'Sweldo' }),
      entry({}),
    ])
    expect(csv.replace('﻿', '').split('\r\n')).toEqual([
      'Date,Type,Description,Wallet,To wallet,Amount (PHP),Cash change (PHP)',
      '2026-12-11,Expense,"Meralco",GCash,,1450.50,-1450.50',
      '2026-12-11,Income,"Sweldo",GCash,,25000,25000',
      '2026-12-11,Transfer,"Transfer",GCash,GoTyme,2000,0',
      '2026-12-11,Card swipe,"Shoes",,,1,0',
    ])
  })
  it('escapes quotes and stops text being run as a formula', () => {
    expect(toCsv([entry({ label: 'Say "hi", ok' })])).toContain('"Say ""hi"", ok"')
    expect(toCsv([entry({ label: '=HYPERLINK("x")' })])).toContain(`"'=HYPERLINK(""x"")"`)
  })
})
