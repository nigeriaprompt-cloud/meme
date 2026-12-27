import readWorkbook from 'read-excel-file/node'
import { describe, expect, it } from 'vitest'
import { totals } from './calc'
import { categorise } from './categories'
import { readSheetResult } from './import/accounts'
import { findDuplicates } from './import/validate'
import { consolidated, movements } from './movements'

// Invented statement with known totals (public/samples/TOTALS.md).
async function load() {
  const sheets = await readWorkbook('public/samples/opay-two-accounts-2026.xlsx')
  const read = sheets.map((s) => readSheetResult({ name: s.sheet, rows: s.data as never }))
  const accounts = read.map((r) => r.account!)
  return { read, accounts, rows: read.flatMap((r) => r.rows) }
}
const sum = (list: { amountMinor: number }[]) => list.reduce((s, r) => s + r.amountMinor, 0)

describe('wallet and savings statement', () => {
  it('reads and reconciles both sheets', async () => {
    const { read, accounts, rows } = await load()
    expect(read.map((r) => [r.name, r.rows.length, r.skipped.length])).toEqual([
      ['Wallet Account Transactions', 836, 0], ['Savings Account Transactions', 433, 0],
    ])
    expect(accounts.map((a) => a.check.status)).toEqual(['reconciled', 'reconciled-pots'])
    expect(findDuplicates(rows, []).filter(Boolean)).toEqual([])
  })

  it('matches all 317 auto-saves without counting them as income or spending', async () => {
    const { accounts, rows } = await load()
    const list = categorise('personal', rows, [])
    const m = movements(list, list, accounts)
    const autoSaves = m.matches.filter((p) => p.out.description === 'Auto-save to OWealth Balance')
    expect(autoSaves).toHaveLength(317)
    expect(autoSaves.every((p) => p.kind === 'accounts' && p.out.ref === p.in.ref)).toBe(true)
    expect(m.internal.count).toBe(317 + 100 + 2)
    expect(totals(list)).toMatchObject({ income: 32_262_860, spending: 25_495_000, unmatchedIn: 0, unmatchedOut: 0 })
    expect(m).toMatchObject({ deposits: 32_200_860, interest: 12_000 })
    expect(m.withdrawals).toBe(25_495_000)
    expect(consolidated(accounts).amount).toBe(accounts[0].closingMinor! + accounts[1].closingMinor!)
  })

  it('leaves pot money unmatched when the other sheet is missing', async () => {
    const { read } = await load()
    const list = categorise('personal', read[0].rows, [])
    const unmatched = list.filter((r) => r.category === 'Unmatched')
    expect(unmatched).toHaveLength(100)
    expect(totals(list).unmatchedIn).toBe(sum(unmatched))
    expect(totals(list).income).toBe(32_250_860)
  })

  it('does not match on amount alone', async () => {
    const { rows } = await load()
    const list = categorise('personal', rows.map((r) => ({ ...r, ref: undefined, time: undefined })), [])
    expect(list.filter((r) => r.category === 'Unmatched')).toHaveLength(200)
  })
})
