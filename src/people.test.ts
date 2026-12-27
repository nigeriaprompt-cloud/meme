import { readFileSync } from 'node:fs'
import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { monthly, statementCheck, totals } from './calc'
import { autoCategory, categorise } from './categories'
import { detectMapping, parseRows, parseTime } from './import/parse'
import { findDuplicates } from './import/validate'
import { charges, counterparty, habits, monthlyTop, people, walletMoves } from './people'

const rows = Papa.parse<string[]>(readFileSync('public/samples/opay-style-2026.csv', 'utf8')).data
const parsed = parseRows(rows, detectMapping(rows))
const list = categorise('personal', parsed.valid.map((r, id) => ({ ...r, id })), [])

describe('names and times', () => {
  it('pulls the name out of a description', () => {
    expect(counterparty('Transfer to CHIOMA OKEKE | Access Bank | 0123456789')).toBe('Chioma Okeke')
    expect(counterparty('Transfer from EMEKA OBI')).toBe('Emeka Obi')
    expect(counterparty('123456')).toBe('No name in description')
  })
  it('reads times', () => {
    expect(parseTime('19 Feb 2026 14:32:10')).toBe('14:32')
    expect(parseTime('2026-02-19 2:05 PM')).toBe('14:05')
    expect(parseTime('19/02/2026')).toBeUndefined()
    expect(parseTime(new Date('2026-02-19T08:15:00Z'))).toBe('08:15')
  })
})

// Invented OPay-style file: 3 months, see its generator notes in public/samples/TOTALS.md.
describe('OPay-style sample', () => {
  it('reads every row with a time', () => {
    expect([parsed.valid.length, parsed.skipped.length]).toEqual([51, 0])
    expect(parsed.valid.every((r) => r.time)).toBe(true)
    expect(findDuplicates(parsed.valid, []).filter(Boolean)).toEqual([])
  })
  it('does not count wallet moves', () => {
    expect(walletMoves(list)).toHaveLength(18)
    expect(totals(list)).toMatchObject({ income: 300_000_00, spending: 82_530_00 })
  })
  it('ties back to every line of the statement', () => {
    expect(statementCheck(list)).toMatchObject({ allIn: 379_500_00, allOut: 382_530_00, difference: -3_030_00, surplus: 217_470_00 })
  })
  it('cancels a reversed payment in both directions', () => {
    const row = (date: string, description: string, direction: 'in' | 'out') => ({ date, description, direction, amountMinor: 500_00 })
    const out = categorise('personal', [
      row('2026-01-01', 'Transfer to ADA', 'out'), row('2026-01-02', 'Reversal of transfer to ADA', 'in'),
      row('2026-01-10', 'Reversal', 'in'), row('2026-01-20', 'PalmPay Cashbox deposit', 'out'),
    ], [])
    expect(out.map((r) => r.category)).toEqual(['Reversed', 'Reversed', 'Other income', 'Own transfer'])
    expect(totals(out)).toMatchObject({ income: 500_00, spending: 0 })
  })
  it('keeps wallet moves out of every month', () => {
    expect(monthly(list).map((m) => [m.income, m.spending])).toEqual([
      [100_000_00, 27_410_00], [100_000_00, 27_510_00], [100_000_00, 27_610_00]])
  })
  it('recognises other wallet wordings but keeps interest as income', () => {
    for (const d of ['OWealth Withdraw(Transaction Payment)', 'O-wealth top up', 'Autosave']) {
      expect(autoCategory('personal', d, 'in')).toBe('Own transfer')
    }
    expect(autoCategory('personal', 'OWealth Interest Earned', 'in')).toBe('Other income')
  })
  it('ranks people', () => {
    const [first, second] = people(list, 'out')
    expect(first).toMatchObject({ name: 'Mama Nkechi Foods', times: 9, total: 13_500_00, usual: 1_500_00, mostInADay: 2 })
    expect(second).toMatchObject({ name: 'Chioma Okeke', times: 3, total: 60_000_00 })
    expect(monthlyTop(list)[0]).toMatchObject({ month: '2026-03', most: { name: 'Chioma Okeke' } })
  })
  it('adds up charges and times', () => {
    expect(charges(list)).toMatchObject({ total: 150_00, possibleTotal: 180_00 })
    expect(habits(list)).toMatchObject({ peakHour: 13 })
  })
})
