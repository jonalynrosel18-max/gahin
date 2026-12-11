import { describe, expect, it } from 'vitest'
import { parseSms } from './sms'

describe('parseSms', () => {
  it('reads a GCash bill payment', () => {
    expect(parseSms('You have paid PHP 1,450.00 to MERALCO via GCash')).toEqual({
      kind: 'expense', amount: 145000, walletId: 'gcash', merchant: 'MERALCO',
    })
  })
  it('reads money received', () => {
    expect(parseSms('You have received ₱500 in your Maya wallet. New balance: PHP 900.00')).toMatchObject({
      kind: 'income', amount: 50000, walletId: 'maya',
    })
  })
  it('reads a wallet-to-wallet transfer', () => {
    expect(parseSms('You sent PHP 2,000.00 from GCash to GoTyme.')).toMatchObject({
      kind: 'transfer', amount: 200000, walletId: 'gcash', toWalletId: 'gotyme',
    })
  })
  it('does not mistake GCash for Cash', () => {
    expect(parseSms('PHP 10 paid via GCash')?.walletId).toBe('gcash')
    expect(parseSms('PHP 10 paid in cash')?.walletId).toBe('cash')
  })
  it('returns null without an amount', () => {
    expect(parseSms('Your OTP is 123456')).toBeNull()
  })
})
