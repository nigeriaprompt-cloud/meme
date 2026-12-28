import { readFileSync } from 'node:fs'
import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { totals } from '../calc'
import { categorise, payeeKey } from '../categories'
import { counterparty } from '../people'
import { readSheetResult } from './accounts'
import { guessBank } from './opay'
import { applyPalmpay, looksLikePalmpay, repeatedIds } from './palmpay'
import { applyPalmpayBusiness, looksLikePalmpayBusiness } from './palmpayBusiness'
import type { ParsedRow } from './parse'

const sheet = (file: string) => ({ name: file, rows: Papa.parse<string[]>(readFileSync(`public/samples/${file}`, 'utf8')).data })
const consumer = () => applyPalmpay(readSheetResult(sheet('palmpay-consumer.csv')))
const business = () => applyPalmpayBusiness(readSheetResult(sheet('palmpay-business.csv')))

describe('PalmPay personal statement', () => {
  it('is recognised and not mistaken for other layouts', () => {
    const s = [sheet('palmpay-consumer.csv')]
    expect(looksLikePalmpay(s)).toBe(true)
    expect(looksLikePalmpayBusiness(s)).toBe(false)
    expect(guessBank(s)).toBe(false)
    expect(looksLikePalmpay([sheet('personal-2026.csv')])).toBe(false)
  })

  it('keeps loans, interest, levies, reversals and unexplained money apart', () => {
    const rows = categorise('personal', consumer().rows, [])
    expect(rows.map((r) => r.category)).toEqual([
      'To confirm', 'Transfers', 'Bank charges', 'Other income', 'Loans', 'Airtime & data',
      'Reversed', 'Reversed', 'Bank charges', 'To confirm', 'Loans',
    ])
    expect(totals(rows)).toMatchObject({
      income: 120_50, spending: 11_060_00, borrowed: 20_000_00, repaid: 5_000_00,
      unmatchedIn: 50_500_00, reversedIn: 3_000_00, reversedOut: 3_000_00,
    })
    expect(rows[0]).toMatchObject({ description: 'Received from Ada Sample', ref: 'PPSAMPLE001', account: 'PalmPay' })
    expect(counterparty(rows[1].description)).toBe('Bola Sample')
  })

  it('lets the person say what a received transfer was', () => {
    const rows = categorise('personal', consumer().rows, [{ match: 'received from ada sample', direction: 'in', category: 'Salary' }])
    expect(totals(rows).income).toBe(50_120_50)
  })

  it('counts repeated transaction IDs but not a levy sharing one', () => {
    const rows = consumer().rows
    expect(repeatedIds(rows)).toBe(0)
    expect(repeatedIds([...rows, rows[1]])).toBe(1)
  })
})

describe('PalmPay Business report', () => {
  it('reads its own layout, skips failed lines and reconciles the balance', () => {
    expect(looksLikePalmpayBusiness([sheet('palmpay-business.csv')])).toBe(true)
    const read = business()
    expect(read.problem).toBeNull()
    expect(read.rows).toHaveLength(4)
    expect(read.skipped.map((s) => s.reason)).toEqual(['Failed or pending transaction'])
    expect(read.account).toMatchObject({ openingMinor: 100_000_00, closingMinor: 123_000_00, check: { status: 'reconciled' } })
    expect(read.rows[2]).toMatchObject({ ref: 'ORDSAMPLE3', relatedRef: 'ORDSAMPLE2', sessionId: 'SESSAMPLE3', payId: 'SAMPLEPAY2', currency: 'NGN' })
  })

  it('cancels a refund against its order and leaves the rest to confirm', () => {
    const rows = categorise('business', business().rows, [])
    expect(rows.map((r) => r.category)).toEqual(['To confirm', 'Reversed', 'Reversed', 'To confirm'])
    expect(totals(rows)).toMatchObject({ income: 0, spending: 0, unmatchedIn: 25_000_00, unmatchedOut: 2_000_00 })
  })

  it('applies a choice for one Pay ID to that Pay ID only', () => {
    const rows = categorise('business', business().rows, [{ match: 'pay id samplepay1', direction: 'in', category: 'Sales' }])
    expect(rows.map((r) => r.category)).toEqual(['Sales', 'Reversed', 'Reversed', 'To confirm'])
    expect(payeeKey('Pay ID SAMPLEPAY1')).not.toBe(payeeKey('Pay ID SAMPLEPAY2'))
  })

  it('flags a running balance that does not follow on', () => {
    const s = sheet('palmpay-business.csv')
    s.rows[2][5] = '999.00'
    expect(applyPalmpayBusiness(readSheetResult(s)).account?.check.status).toBe('mismatch')
  })
})

describe('transfers between own accounts', () => {
  const row = (account: string, direction: 'in' | 'out', ref: string, amountMinor = 1_000_00): ParsedRow =>
    ({ date: '2026-03-01', description: direction === 'in' ? 'Received from Sample' : 'Send to Sample', amountMinor, direction, ref, account, bank: 'palmpay' })

  it('needs the same reference and amount on two different accounts', () => {
    const own = categorise('personal', [row('PalmPay', 'out', 'X'), row('PalmPay Business', 'in', 'X')], [])
    expect(own.map((r) => r.category)).toEqual(['Own transfer', 'Own transfer'])
    for (const pair of [[row('PalmPay', 'out', 'X'), row('PalmPay', 'in', 'X')], [row('PalmPay', 'out', 'X'), row('PalmPay Business', 'in', 'Y')]]) {
      expect(categorise('personal', pair, []).map((r) => r.category)).toEqual(['Transfers', 'To confirm'])
    }
  })
})
