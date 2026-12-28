import { readFileSync } from 'node:fs'
import Papa from 'papaparse'
import { readSheet } from 'read-excel-file/node'
import { describe, expect, it } from 'vitest'
import { autoCategory, categorise, payeeKey } from './categories'
import type { Mode } from './db'
import { detectMapping, parseRows, type Cell, type ParsedRow } from './import/parse'

const load = (mode: Mode, rows: Cell[][]) => categorise(mode, parseRows(rows, detectMapping(rows)).valid, [])
const count = (list: { category: string }[], c: string) => list.filter((r) => r.category === c).length

describe('categories', () => {
  it('reads Nigerian narrations', () => {
    expect(autoCategory('personal', 'SMS ALERT CHARGE', 'out')).toBe('Bank charges')
    expect(autoCategory('personal', 'NIP/TRF/00123/JOHN DOE', 'out')).toBe('Transfers')
    expect(autoCategory('personal', 'TRF TO OWN SAVINGS', 'out')).toBe('Own transfer')
    expect(autoCategory('personal', 'XYZ 99', 'out')).toBe('Other')
  })
  it('remembers corrections for the same payee and direction only', () => {
    const base = { date: '2026-01-01', amountMinor: 1 }
    const rows: (ParsedRow & { category?: string })[] = [
      { ...base, description: 'TRF JANE 0012 MAR', direction: 'out' },
      { ...base, description: 'TRF JANE 0990 APR', direction: 'in' },
      { ...base, description: 'TRF JANE', direction: 'out', category: 'Health' },
    ]
    const rules = [{ match: payeeKey('TRF JANE'), direction: 'out' as const, category: 'Family & giving' }]
    expect(categorise('personal', rows, rules).map((r) => r.category)).toEqual(['Family & giving', 'Transfers', 'Health'])
  })
  it('categorises every personal sample row', () => {
    const list = load('personal', Papa.parse<string[]>(readFileSync('public/samples/personal-2026.csv', 'utf8')).data)
    expect(count(list, 'Other')).toBe(0)
    expect(count(list, 'Salary')).toBe(12)
    expect(count(list, 'Own transfer')).toBe(12)
    expect(count(list, 'Transport')).toBe(24)
    expect(count(list, 'Bank charges')).toBe(12)
  })
  it('categorises every business sample row', async () => {
    const list = load('business', (await readSheet('public/samples/business-2026.xlsx')) as Cell[][])
    expect(count(list, 'Other')).toBe(0)
    expect(count(list, 'Sales')).toBe(24)
    expect(count(list, 'Stock & supplies')).toBe(12)
  })
})
