import { readFileSync } from 'node:fs'
import Papa from 'papaparse'
import { readSheet } from 'read-excel-file/node'
import { describe, expect, it } from 'vitest'
import { detectMapping, parseAmount, parseDate, parseRows, type Cell } from './parse'

const run = (rows: Cell[][]) => parseRows(rows, detectMapping(rows))
const sum = (rows: ReturnType<typeof run>['valid'], direction: string) =>
  rows.filter((r) => r.direction === direction).reduce((t, r) => t + r.amountMinor, 0)

describe('values', () => {
  it('reads amounts in minor units', () => {
    expect(parseAmount('₦1,234.50')).toBe(123450)
    expect(parseAmount('(500)')).toBe(-50000)
    expect(parseAmount('200.00 DR')).toBe(-20000)
    expect(parseAmount(0.1 + 0.2)).toBe(30)
    expect(parseAmount('abc')).toBeNull()
  })
  it('reads dates and rejects impossible ones', () => {
    expect(parseDate('05/03/2026', 'dmy')).toBe('2026-03-05')
    expect(parseDate('05/03/2026', 'mdy')).toBe('2026-05-03')
    expect(parseDate('5-Mar-26', 'dmy')).toBe('2026-03-05')
    expect(parseDate('31/02/2026', 'dmy')).toBeNull()
  })
  it('explains skipped rows', () => {
    const out = run([['Date', 'Narration', 'Amount'], ['01/01/2026', 'a', '-10'], ['', 'Total', '5'], ['02/01/2026', 'b', 'x']])
    expect(out.valid).toHaveLength(1)
    expect(out.skipped.map((s) => s.line)).toEqual([3, 4])
  })
})

// Totals match public/samples/TOTALS.md
describe('sample files', () => {
  it('personal CSV', () => {
    const rows = Papa.parse<string[]>(readFileSync('public/samples/personal-2026.csv', 'utf8')).data
    const { valid, skipped } = run(rows)
    expect([valid.length, skipped.length]).toEqual([132, 0])
    expect(sum(valid, 'in')).toBe(420000000)
    expect(sum(valid, 'out')).toBe(261303000)
  })
  it('business Excel', async () => {
    const { valid, skipped } = run((await readSheet('public/samples/business-2026.xlsx')) as Cell[][])
    expect([valid.length, skipped.length]).toEqual([84, 0])
    expect(sum(valid, 'in')).toBe(738000000)
    expect(sum(valid, 'out')).toBe(571500000)
  })
})
