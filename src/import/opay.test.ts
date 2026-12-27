/** Every statement below is SYNTHETIC, made up for these tests. None is a real OPay export. */
import { describe as suite, expect, it } from 'vitest'
import { totals } from '../calc'
import { categorise } from '../categories'
import { movements } from '../movements'
import { readSheetResult, splitSections, type Sheet } from './accounts'
import { applyOpay, describe, guessBank } from './opay'
import type { Cell } from './parse'
import { findDuplicates } from './validate'

const HEAD = ['Trans. Date', 'Value Date', 'Description', 'Debit(₦)', 'Credit(₦)', 'Balance After(₦)', 'Channel', 'Transaction Reference']
const line = (time: string, description: string, debit: string, credit: string, ref: string): Cell[] =>
  [`01 Feb 2026 ${time}`, '01 Feb 2026', description, debit, credit, '', 'Mobile', ref]
const info = (type: string, opening: string, closing: string): Cell[][] => [
  [`${type} Statement`], ['Account Name', 'SAMPLE PERSON', 'Account Type', type],
  ['Opening Balance', opening, 'Closing Balance', closing],
]
const pay = line('09:00:00', 'Transfer from SAMPLE CLIENT | Test Bank', '--', '1,000.00', 'R1')
const buy = line('10:00:00', 'Transfer to SAMPLE TRADER | Test Bank', '400.00', '--', 'R2')
const saveOut = line('11:00:00', 'Auto-save to OWealth Balance', '100.00', '--', 'R3')
const saveIn = line('11:00:01', 'Auto-save to OWealth Balance', '--', '100.00', 'R3')

const wallet = (rows = [pay, buy], closing = '600.00', name = 'Wallet Account Transactions'): Sheet =>
  ({ name, rows: [...info('Wallet Account', '0.00', closing), HEAD, ...rows] })
const savings = (rows = [saveIn], closing = '100.00', name = 'Savings Account Transactions'): Sheet =>
  ({ name, rows: [...info('Savings Account', '0.00', closing), HEAD, ...rows] })

function load(...sheets: Sheet[]) {
  const parts = sheets.flatMap(splitSections)
  const read = parts.map((s) => applyOpay(readSheetResult(s)))
  const accounts = read.flatMap((r) => (r.account ? [r.account] : []))
  const list = categorise('personal', read.flatMap((r) => r.rows), [])
  return { parts, read, accounts, list, t: totals(list), m: movements(list, list, accounts), found: describe(read) }
}

suite('OPay statements (synthetic)', () => {
  it('1 and 4: wallet only, without AutoSave, expects no savings account', () => {
    const x = load(wallet())
    expect(x.found).toMatchObject({ wallet: true, savings: false, autoSave: 0 })
    expect(x.t).toMatchObject({ income: 100_000, spending: 40_000, unmatchedOut: 0 })
    expect(x.accounts[0].check.status).toBe('reconciled')
    expect(guessBank(x.parts)).toBe(true)
  })

  it('2 and 3: wallet and OWealth with AutoSave', () => {
    const x = load(wallet([pay, buy, saveOut], '500.00'), savings())
    expect(x.found).toMatchObject({ wallet: true, savings: true, autoSave: 2 })
    expect(x.t).toMatchObject({ income: 100_000, spending: 40_000 })
    expect(x.m).toMatchObject({ internal: { count: 1, amount: 10_000 }, deposits: 10_000, unmatched: [] })
    expect(x.accounts.map((a) => a.check.status)).toEqual(['reconciled', 'reconciled'])
  })

  it('savings only: says nothing is matched and leaves the move unconfirmed', () => {
    const x = load(savings())
    expect(x.found).toMatchObject({ wallet: false, savings: true })
    expect(x.t).toMatchObject({ income: 0, unmatchedIn: 10_000 })
  })

  it('5: different worksheet names', () => {
    const x = load(wallet([pay, saveOut], '900.00', 'Sheet1'), savings([saveIn], '100.00', 'Sheet2'))
    expect(x.found.accounts.map((a) => a.kind)).toEqual(['wallet', 'savings'])
    expect(x.m.internal.count).toBe(1)
  })

  it('6 and 7: changed column order, and no balance, channel or reference columns', () => {
    const heading = ['Details', 'Money In', 'Money Out', 'Date']
    const sheet = (name: string, ...rows: Cell[][]): Sheet => ({ name, rows: [['OPay'], heading, ...rows] })
    const x = load(
      sheet('Wallet', ['Transfer from SAMPLE CLIENT', '1000.00', '', '01 Feb 2026 09:00:00'], ['Auto-save to OWealth Balance', '', '100.00', '01 Feb 2026 11:00:00']),
      sheet('OWealth', ['Auto-save to OWealth Balance', '100.00', '', '01 Feb 2026 11:00:01']),
    )
    expect(x.t).toMatchObject({ income: 100_000, spending: 0, unmatchedIn: 0, unmatchedOut: 0 })
    expect(x.m.matches.map((p) => p.kind)).toEqual(['wording'])
    expect(x.accounts.map((a) => a.check.status)).toEqual(['unchecked', 'unchecked'])
  })

  it('8: an unmatched transfer is flagged, and amount alone never matches', () => {
    const x = load(wallet([pay, saveOut], '900.00'), savings([line('11:00:01', 'OWealth Interest Earned', '--', '100.00', 'R9')]))
    expect(x.m.matches).toEqual([])
    expect(x.t).toMatchObject({ spending: 0, unmatchedOut: 10_000 })
    // A mention of savings is not enough to call something your own money.
    expect(load(wallet([line('12:00:00', 'Transfer to SAVINGS CLUB ADA', '50.00', '--', 'R8')])).t.unmatchedOut).toBe(0)
  })

  it('9: repeated lines are flagged', () => {
    const rows = load(wallet([pay, pay])).read.flatMap((r) => r.rows)
    expect(findDuplicates(rows, [])).toEqual([undefined, 'repeat'])
  })

  it('10: missing balances are not shown as reconciled, and summary lines are not transactions', () => {
    const x = load({ name: 'Wallet', rows: [['OPay'], HEAD, line('00:00:00', 'Opening Balance', '--', '5.00', ''), pay] })
    expect(x.accounts[0].check.status).toBe('unchecked')
    expect(x.list).toHaveLength(1)
  })

  it('reads two account sections on one sheet', () => {
    const x = load({ name: 'Statement', rows: [...wallet([pay, saveOut], '900.00').rows, [], ...savings().rows] })
    expect(x.parts).toHaveLength(2)
    expect(x.accounts.map((a) => [a.kind, a.check.status])).toEqual([['wallet', 'reconciled'], ['savings', 'reconciled']])
    expect(x.m.internal.count).toBe(1)
  })

  it('does not match accounts that belong to different people', () => {
    const other = savings()
    other.rows[1] = ['Account Name', 'ANOTHER PERSON', 'Account Type', 'Savings Account']
    expect(load(wallet([saveOut], '-100.00'), other).m.matches).toEqual([])
  })

  it('leaves other banks alone', () => {
    expect(guessBank([{ rows: [['Date', 'Narration', 'Debit', 'Credit'], ['01/02/2026', 'POS SHOP', '5', '']] }])).toBe(false)
  })
})
