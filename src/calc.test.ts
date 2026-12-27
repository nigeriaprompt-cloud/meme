import { readFileSync } from 'node:fs'
import Papa from 'papaparse'
import { readSheet } from 'read-excel-file/node'
import { describe, expect, it } from 'vitest'
import { byCategory, inYear, largest, monthly, totals, years, type Entry } from './calc'
import { categorise } from './categories'
import type { Mode } from './db'
import { detectMapping, parseRows, type Cell } from './import/parse'

const load = (mode: Mode, rows: Cell[][]) => categorise(mode, parseRows(rows, detectMapping(rows)).valid, [])
const personal = () =>
  load('personal', Papa.parse<string[]>(readFileSync('public/samples/personal-2026.csv', 'utf8')).data)
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
const e = (date: string, direction: 'in' | 'out', amountMinor: number, category = 'Other'): Entry =>
  ({ date, direction, amountMinor, category })

// Expected figures are in kobo; see public/samples/TOTALS.md.
describe('sample totals', () => {
  it('personal year, excluding own transfers', () => {
    expect(totals(personal())).toMatchObject({
      count: 132, income: 420_000_000, spending: 201_303_000, surplus: 218_697_000,
      ownTransferOut: 60_000_000, ownTransferIn: 0, cashFlow: 218_697_000,
    })
  })
  it('personal January', () => {
    expect(monthly(personal())[0]).toMatchObject({ month: '2026-01', income: 35_000_000, spending: 16_445_250 })
  })
  it('business year', async () => {
    const list = load('business', (await readSheet('public/samples/business-2026.xlsx')) as Cell[][])
    expect(totals(list)).toMatchObject({ income: 738_000_000, spending: 571_500_000, surplus: 166_500_000 })
  })
  it('months and categories add up to the year', () => {
    const list = personal()
    const all = totals(list)
    expect(monthly(list)).toHaveLength(12)
    expect(sum(monthly(list).map((m) => m.spending))).toBe(all.spending)
    expect(sum(byCategory(list, 'out').map((c) => c.amount))).toBe(all.spending)
    expect(byCategory(list, 'out')[0]).toEqual({ category: 'Rent & housing', amount: 96_000_000, count: 12 })
  })
})

describe('rules', () => {
  it('keeps savings and loans out of income and spending', () => {
    const t = totals([
      e('2026-01-01', 'in', 1000), e('2026-01-02', 'in', 500, 'Loans'), e('2026-01-03', 'out', 100, 'Loans'),
      e('2026-01-04', 'out', 200, 'Savings & investment'), e('2026-01-05', 'in', 50, 'Savings & investment'),
      e('2026-01-06', 'out', 300),
    ])
    expect(t).toMatchObject({ income: 1000, spending: 300, surplus: 700, borrowed: 500, repaid: 100, saved: 200, cashFlow: 950 })
  })
  it('fills empty months across years', () => {
    const list = [e('2025-11-30', 'out', 1), e('2026-02-01', 'out', 2)]
    expect(monthly(list).map((m) => [m.month, m.count])).toEqual([['2025-11', 1], ['2025-12', 0], ['2026-01', 0], ['2026-02', 1]])
    expect(years(list)).toEqual([2026, 2025])
    expect(inYear(list, 2025)).toHaveLength(1)
  })
  it('lists the largest spending, leaving out own transfers', () => {
    expect(largest(personal(), 'out', 3).map((e) => e.amountMinor)).toEqual([8_000_000, 8_000_000, 8_000_000])
  })
  it('handles no data', () => {
    expect(monthly([])).toEqual([])
    expect(totals([]).cashFlow).toBe(0)
  })
})
