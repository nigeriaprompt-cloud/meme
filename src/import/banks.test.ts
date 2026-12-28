import { readFileSync } from 'node:fs'
import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { totals } from '../calc'
import { categorise } from '../categories'
import { counterparty } from '../people'
import { readSheetResult } from './accounts'
import { applyKuda, looksLikeKuda } from './kuda'
import { looksLikePalmpay } from './palmpay'
import { fileWarnings } from './validate'

const sheet = (file: string) => ({ name: file, rows: Papa.parse<string[]>(readFileSync(`public/samples/${file}`, 'utf8')).data })
const read = (file: string) => readSheetResult(sheet(file))

describe('Kuda', () => {
  it('is recognised by its columns only', () => {
    expect(looksLikeKuda([sheet('kuda-style.csv')], 'export.csv')).toBe(true)
    for (const other of ['personal-2026.csv', 'palmpay-consumer.csv', 'gtbank-style.csv']) {
      expect(looksLikeKuda([sheet(other)], other)).toBe(false)
    }
    expect(looksLikePalmpay([sheet('kuda-style.csv')])).toBe(false)
  })

  it('names recipients, keeps savings apart and reconciles', () => {
    const got = applyKuda(read('kuda-style.csv'))
    expect(got.account?.check.status).toBe('reconciled')
    const rows = categorise('personal', got.rows, [])
    expect(rows.map((r) => r.category)).toEqual(['To confirm', 'Transfers', 'Bank charges', 'Own transfer', 'Other income', 'Airtime & data'])
    expect(totals(rows)).toMatchObject({ income: 25_00, spending: 6_010_00, unmatchedIn: 40_000_00, ownTransferOut: 2_000_00 })
    expect(counterparty(rows[1].description)).toBe('Bola Sample')
    expect(rows[1].time).toBe('10:00')
  })
})

describe('other Nigerian bank layouts', () => {
  it.each([
    ['gtbank-style.csv', 3, 100_000_00, 25_026_88],
    ['access-style.csv', 2, 50_000_00, 7_500_00],
    ['uba-style.csv', 2, 30_000_00, 4_000_00],
  ])('reads %s with no column changes', (file, count, income, spending) => {
    const got = read(file)
    expect(got.problem).toBeNull()
    expect(got.rows).toHaveLength(count)
    expect(fileWarnings(got.rows, '2026-12-31')).toEqual([])
    expect(totals(categorise('personal', got.rows, []))).toMatchObject({ income, spending })
  })
})
