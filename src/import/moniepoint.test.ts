import { readFileSync } from 'node:fs'
import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { totals } from '../calc'
import { categorise } from '../categories'
import { readSheetResult } from './accounts'
import { applyMoniepoint, looksLikeMoniepoint, reportType, sameReference } from './moniepoint'

const sheet = (file: string) => ({ name: file, rows: Papa.parse<string[]>(readFileSync(`public/samples/${file}`, 'utf8')).data })
const read = (kind: 'standard' | 'extended' | 'summary' | 'terminal') =>
  applyMoniepoint(readSheetResult(sheet(`moniepoint-${kind}.csv`)), kind)

describe('Moniepoint reports', () => {
  it('detects each report type before reading it', () => {
    for (const kind of ['standard', 'extended', 'summary', 'terminal'] as const) {
      const file = [sheet(`moniepoint-${kind}.csv`)]
      expect(looksLikeMoniepoint(file, 'export.csv')).toBe(true)
      expect(reportType(file, 'export.csv')).toEqual({ report: kind, sure: true })
    }
    expect(looksLikeMoniepoint([sheet('personal-2026.csv')], 'personal-2026.csv')).toBe(false)
    const untitled = [{ name: 'Sheet1', rows: [['Date', 'Narration', 'Debit', 'Credit']] }]
    expect(reportType(untitled, 'export.csv')).toEqual({ report: 'standard', sure: false })
  })

  it('never imports summary totals as transactions', () => {
    expect(read('summary').rows).toEqual([])
  })

  it('reconciles a standard statement and keeps settlement, customer and charge apart', () => {
    const got = read('standard')
    expect(got.account).toMatchObject({ report: 'standard', openingMinor: 10_000_00, closingMinor: 32_980_00, check: { status: 'reconciled' } })
    const rows = categorise('business', got.rows, [])
    expect(rows.map((r) => r.category)).toEqual(['Sales', 'To confirm', 'Bank charges', 'Stock & supplies'])
    expect(rows[0].ref).toBe('MPSTL1')
  })

  it('cancels a reversal, skips a failed line and keeps the stated balances', () => {
    const got = read('extended')
    expect(got.rows).toHaveLength(2)
    expect(got.skipped.map((s) => s.reason)).toEqual(['Failed or pending transaction'])
    expect(got.account?.check.status).toBe('reconciled')
    expect(categorise('business', got.rows, []).map((r) => r.category)).toEqual(['Reversed', 'Reversed'])
  })

  it('reads terminal sales, fees and reversals', () => {
    const rows = categorise('business', read('terminal').rows, [])
    expect(rows.map((r) => r.category)).toEqual(['Sales', 'Bank charges', 'Sales', 'Bank charges', 'Reversed', 'Reversed'])
    expect(totals(rows)).toMatchObject({ income: 30_500_00, spending: 152_50 })
  })

  it('does not count a settlement again when its sales are imported', () => {
    const rows = categorise('business', [...read('terminal').rows, ...read('standard').rows], [])
    expect(rows.find((r) => r.ref === 'MPSTL1')!.category).toBe('Own transfer')
    expect(totals(rows)).toMatchObject({ income: 30_500_00, spending: 12_172_50, ownTransferIn: 30_000_00 })
  })

  it('leaves a partly covered settlement for the person to confirm', () => {
    const oneSale = read('terminal').rows.filter((r) => r.ref === 'RRN002')
    const rows = categorise('business', [...oneSale, ...read('standard').rows], [])
    expect(rows.find((r) => r.ref === 'MPSTL1')!.category).toBe('To confirm')
  })

  it('knows the same settlement in another file, whatever its wording', () => {
    const [first] = read('standard').rows
    expect(sameReference([{ ...first, description: 'SETTLEMENT/SAMPLE' }, { ...first, ref: 'OTHER' }], [first])).toEqual([true, false])
  })

  it('treats a move to the owner’s other account as their own transfer', () => {
    const [a, b] = categorise('business', [
      { date: '2026-04-01', description: 'Transfer to Sample', amountMinor: 500_00, direction: 'out', ref: 'OWN1', account: 'Moniepoint', bank: 'moniepoint' },
      { date: '2026-04-01', description: 'Transfer from Sample', amountMinor: 500_00, direction: 'in', ref: 'OWN1', account: 'Wallet Account' },
    ], [])
    expect([a.category, b.category]).toEqual(['Own transfer', 'Own transfer'])
  })
})
