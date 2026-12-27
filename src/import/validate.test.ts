import { describe, expect, it } from 'vitest'
import type { ParsedRow } from './parse'
import { fileWarnings, findDuplicates } from './validate'

const row = (over: Partial<ParsedRow> = {}): ParsedRow =>
  ({ date: '2026-01-05', description: 'Uber trip', amountMinor: 500, direction: 'out', ...over })

describe('duplicates', () => {
  it('matches each saved transaction only once', () => {
    expect(findDuplicates([row(), row({ description: 'UBER  TRIP' })], [row()])).toEqual(['saved', 'repeat'])
  })
  it('treats different balances as different transactions', () => {
    expect(findDuplicates([row({ balanceMinor: 100 }), row({ balanceMinor: 50 })], [])).toEqual([undefined, undefined])
  })
})

describe('warnings', () => {
  const a = row({ balanceMinor: 1000 })
  const b = row({ balanceMinor: 500 })
  it('accepts either row order', () => {
    expect(fileWarnings([a, b], '2026-12-31')).toEqual([])
    expect(fileWarnings([b, a], '2026-12-31')).toEqual([])
  })
  it('reports a broken balance and future dates', () => {
    expect(fileWarnings([a, row({ balanceMinor: 7 })], '2025-01-01')).toHaveLength(2)
  })
})
