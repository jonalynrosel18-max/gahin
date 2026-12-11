import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseState } from './backup'
import { reducer, total } from './budget'
import { toCsv } from './csv'
import { emptyState, seedState } from './seed'
import { backupOfRaw, fromStorageEvent, loadState } from './storage'
import { spending } from './tools'

const TODAY = '2026-12-11'
const seed = seedState(TODAY)

const stubStorage = (values: Record<string, string>) =>
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => values[k] ?? null,
    setItem: (k: string, v: string) => void (values[k] = v),
  })
afterEach(() => vi.unstubAllGlobals())

describe('first run', () => {
  it('starts with no money and no sample records', () => {
    const empty = emptyState()
    expect(total(empty)).toBe(0)
    expect([empty.buckets, empty.debts, empty.projects, empty.entries].every((l) => l.length === 0)).toBe(true)
    expect(parseState(empty)).toEqual(empty)
  })
  it('reports nothing saved instead of inventing sample data', () => {
    stubStorage({})
    expect(loadState()).toBeNull()
  })
  it('keeps a copy of data it cannot read', () => {
    const values: Record<string, string> = { 'sobre:v1': '{broken' }
    stubStorage(values)
    expect(loadState()).toBeNull()
    expect(values['sobre:v1:unreadable']).toBe('{broken')
  })
})

describe('setting a wallet balance', () => {
  const set = (amount: number) => reducer(seed, { type: 'setBalance', walletId: 'gcash', amount, today: TODAY })
  it('logs the difference without counting it as spending', () => {
    const down = set(seed.balances.gcash - 500)
    expect(down.balances.gcash).toBe(seed.balances.gcash - 500)
    expect(down.entries[0]).toMatchObject({ kind: 'expense', amount: 500, walletId: 'gcash', adjust: true })
    expect(Object.values(spending(down.entries)).every((v) => v === 0)).toBe(true)
    expect(set(seed.balances.gcash + 700).entries[0]).toMatchObject({ kind: 'income', amount: 700, adjust: true })
    expect(parseState(JSON.parse(JSON.stringify(down)))).toEqual(down)
    expect(toCsv(down.entries)).toContain('-5')
  })
  it('ignores no change and impossible amounts', () => {
    expect(set(seed.balances.gcash)).toBe(seed)
    expect(set(-1)).toBe(seed)
    expect(set(1.5)).toBe(seed)
  })
})

describe('another open tab', () => {
  it('adopts what that tab saved', () => {
    expect(fromStorageEvent('sobre:v1', JSON.stringify(seed))).toEqual(seed)
  })
  it('ignores other keys, removals and junk', () => {
    expect(fromStorageEvent('other', JSON.stringify(seed))).toBeNull()
    expect(fromStorageEvent('sobre:v1', null)).toBeNull()
    expect(fromStorageEvent('sobre:v1', '{x')).toBeNull()
  })
})

describe('recovery download', () => {
  it('can be restored, and keeps unreadable text as it is', () => {
    const file = backupOfRaw(JSON.stringify(seed))
    expect(JSON.parse(file)).toMatchObject({ app: 'gahin', version: 1 })
    expect(parseState(JSON.parse(file).data)).toEqual(seed)
    expect(backupOfRaw('{broken')).toBe('{broken')
  })
})
