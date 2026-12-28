import { readSheet } from 'read-excel-file/node'
import { describe, expect, it } from 'vitest'
import { totals } from '../calc'
import { categorise } from '../categories'
import { copiedSheets, readSheetResult } from './accounts'
import { bankName } from './banks'
import { applyOpay } from './opay'
import { detectMapping, parseAmount, parseDate, parseRows, type Cell, type ParsedRow } from './parse'

describe('reading amounts and dates as banks write them', () => {
  it.each([['+5,000.00', 500000], ['+₦5,000.00', 500000], ['N5,000.00', 500000], ['-N5.00', -500], ['NGN 1,000', 100000]])('amount %s', (text, minor) => {
    expect(parseAmount(text)).toBe(minor)
  })
  it.each(['May 1, 2026', 'May 01 2026 10:00', '1st May 2026', '01 May 2026', 46143])('date %s', (value) => {
    expect(parseDate(value, 'dmy')).toBe('2026-05-01')
  })
  it('does not read an ordinary small number as a date', () => expect(parseDate(12, 'dmy')).toBeNull())

  it('never counts balance or total lines as money', () => {
    const rows: Cell[][] = [
      ['Date', 'Narration', 'Debit', 'Credit', 'Balance'],
      ['01/05/2026', 'Opening Balance', '', '50,000.00', '50,000.00'],
      ['02/05/2026', 'Total Energies filling station', '1,000.00', '—', '49,000.00'],
      ['31/05/2026', 'Closing Balance', '', '49,000.00', '49,000.00'],
      ['31/05/2026', 'TOTAL', '1,000.00', '50,000.00', ''],
    ]
    const got = parseRows(rows, detectMapping(rows))
    expect(got.valid.map((r) => r.description)).toEqual(['Total Energies filling station'])
  })
})

describe('OPay, however the accounts arrive', () => {
  const file = 'public/samples/opay-two-accounts-2026.xlsx'
  const sheet = async (n: number) => {
    const s = { name: `Sheet ${n}`, rows: (await readSheet(file, n)) as Cell[][] }
    return applyOpay(readSheetResult(s)).rows
  }
  it('gives the same totals together, in either order, or one sheet at a time', async () => {
    const [a, b] = [await sheet(1), await sheet(2)]
    const figures = (rows: ParsedRow[]) => {
      const t = totals(categorise('personal', rows, []))
      return [t.income, t.spending, t.ownTransferIn, t.ownTransferOut]
    }
    const together = figures([...a, ...b])
    expect(figures([...b, ...a])).toEqual(together)
    // One sheet alone never turns the unseen side into income or spending.
    const alone = [figures(a), figures(b)]
    expect(alone[0][0] + alone[1][0]).toBeLessThanOrEqual(together[0])
    expect(alone[0][1] + alone[1][1]).toBeLessThanOrEqual(together[1])
  })

  it('leaves out a sheet that only repeats another', async () => {
    const [a, b] = [await sheet(1), await sheet(2)]
    const part = (name: string, rows: ParsedRow[]) => ({ name, rows })
    expect(copiedSheets([part('Wallet', a), part('Savings', b)])).toEqual([])
    expect(copiedSheets([part('All', a), part('Copy', a)])).toEqual([1])
    expect(copiedSheets([part('Part', a.slice(0, 3)), part('All', a)])).toEqual([0])
  })
})

describe('bank names', () => {
  it('names a bank from titles and file names, never from transactions', () => {
    const rows: Cell[][] = [['Date', 'Narration', 'Debit', 'Credit'], ['01/05/2026', 'Transfer to GTBank', '1', '']]
    expect(bankName([{ name: 'Sheet1', rows }], 'export.csv')).toBeUndefined()
    expect(bankName([{ name: 'Sheet1', rows: [['Guaranty Trust Bank'], ...rows] }], 'export.csv')).toBe('GTBank')
    expect(bankName([{ name: 'Sheet1', rows }], 'UBA_statement.xlsx')).toBe('UBA')
  })
})

describe('no loan heading', () => {
  it('counts money described as a loan like any other money, even if it was saved as one', () => {
    const rows = categorise('personal', [
      { date: '2026-05-01', description: 'Student loan from Sample University', amountMinor: 50_000_00, direction: 'in' as const },
      { date: '2026-05-02', description: 'Money from Sample', amountMinor: 1_000_00, direction: 'in' as const, category: 'Loans' },
    ], [])
    expect(rows.map((r) => r.category)).not.toContain('Loans')
    expect(totals(rows).income).toBe(51_000_00)
  })
})
