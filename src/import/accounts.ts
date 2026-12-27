/**
 * Reads every sheet of a statement, identifies each account from its own header and checks it:
 * opening balance + credits − debits = closing balance.
 */
import { detectMapping, mappingError, parseAmount, parseDate, parseRows, type Cell, type Mapping, type ParsedRow } from './parse'

export interface Sheet {
  name: string
  rows: Cell[][]
}

export interface AccountCheck {
  /** Totals of the transaction lines read from the sheet. */
  debitMinor: number
  creditMinor: number
  debitCount: number
  creditCount: number
  status: 'reconciled' | 'reconciled-pots' | 'mismatch' | 'unchecked'
  note: string
}

export interface Account {
  name: string
  holder?: string
  openingMinor?: number
  closingMinor?: number
  declaredDebitMinor?: number
  declaredCreditMinor?: number
  declaredDebitCount?: number
  declaredCreditCount?: number
  /** Last day of the statement period; the closing balance is as of this date. */
  asOf?: string
  check: AccountCheck
}

export interface SheetResult {
  name: string
  mapping: Mapping
  problem: string | null
  rows: ParsedRow[]
  skipped: { line: number; reason: string }[]
  account?: Account
}

const text = (c: Cell) => (c == null ? '' : String(c)).trim()

/** The value written next to a label in the lines above the column headings. */
function labelled(head: Cell[][], label: string): Cell {
  for (const row of head) {
    const i = row.findIndex((c) => text(c).toLowerCase() === label)
    if (i >= 0) return row.slice(i + 1).find((c) => text(c) !== '')
  }
  return undefined
}

const amount = (c: Cell) => parseAmount(c) ?? undefined
const count = (c: Cell) => (text(c) && Number.isFinite(Number(c)) ? Number(c) : undefined)

const POT_DEPOSIT = /^owealth deposit\s*\(from (.+?)\)/i

/**
 * Moves between pots listed on one sheet, e.g. "Spend & Save Withdrawal" and
 * "OWealth Deposit(from Spend & Save)": same amount, within two minutes.
 * Returns pairs of row numbers [out, in].
 */
export function potMoves(rows: ParsedRow[]): [number, number][] {
  const used = new Set<number>()
  const minutes = (r: ParsedRow) => Date.parse(`${r.date}T${r.time ?? '00:00'}:00Z`) / 60_000
  const pairs: [number, number][] = []
  rows.forEach((into, i) => {
    const pot = into.direction === 'in' ? into.description.match(POT_DEPOSIT)?.[1].toLowerCase() : undefined
    if (!pot) return
    const j = rows.findIndex((out, k) => !used.has(k) && out.direction === 'out' && out.account === into.account &&
      out.amountMinor === into.amountMinor && out.description.toLowerCase().startsWith(`${pot} withdrawal`) &&
      Math.abs(minutes(out) - minutes(into)) <= 2)
    if (j < 0) return
    used.add(j)
    pairs.push([j, i])
  })
  return pairs
}

export function checkAccount(account: Omit<Account, 'check'>, rows: ParsedRow[]): AccountCheck {
  const side = (d: ParsedRow['direction']) => rows.filter((r) => r.direction === d)
  const sum = (list: ParsedRow[]) => list.reduce((s, r) => s + r.amountMinor, 0)
  const out = side('out')
  const into = side('in')
  const totals = { debitMinor: sum(out), creditMinor: sum(into), debitCount: out.length, creditCount: into.length }
  const result = (status: AccountCheck['status'], note: string) => ({ ...totals, status, note })
  const naira = (minor: number) => (minor / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })

  const stated: [number | undefined, number, string][] = [
    [account.declaredDebitMinor, totals.debitMinor, 'total debit'],
    [account.declaredCreditMinor, totals.creditMinor, 'total credit'],
    [account.declaredDebitCount, totals.debitCount, 'debit count'],
    [account.declaredCreditCount, totals.creditCount, 'credit count'],
  ]
  const wrong = stated.filter(([said, got]) => said !== undefined && said !== got).map(([, , what]) => what)
  if (wrong.length) return result('mismatch', `The lines read do not match the statement's ${wrong.join(', ')}.`)
  const { openingMinor, closingMinor } = account
  if (openingMinor === undefined || closingMinor === undefined) {
    return result('unchecked', 'The sheet does not state an opening and closing balance.')
  }
  const gap = closingMinor - (openingMinor + totals.creditMinor - totals.debitMinor)
  if (gap === 0) return result('reconciled', 'Opening balance + credits − debits = closing balance.')
  // A savings sheet can list several pots, while its balances cover only the main one.
  const pots = potMoves(rows)
  const fromPots = sum(pots.map(([j]) => rows[j]))
  if (pots.length && gap === -fromPots) {
    return result('reconciled', 'Opening balance + credits − debits = closing balance.')
  }
  if (pots.length && gap === fromPots) {
    return result('reconciled-pots',
      `Balances agree once ${pots.length} withdrawals from other savings pots (${naira(fromPots)}) are set aside: that money did not leave this balance.`)
  }
  return result('mismatch', `Opening + credits − debits differs from the closing balance by ${naira(Math.abs(gap))}.`)
}

export function readSheetResult(sheet: Sheet, mapping = detectMapping(sheet.rows)): SheetResult {
  const problem = mappingError(mapping)
  if (problem) return { name: sheet.name, mapping, problem, rows: [], skipped: [] }
  const head = sheet.rows.slice(0, mapping.headerRow)
  const type = text(labelled(head, 'account type'))
  const parsed = parseRows(sheet.rows, mapping)
  const statement = type !== '' || labelled(head, 'opening balance') !== undefined
  if (!statement) return { name: sheet.name, mapping, problem: null, rows: parsed.valid, skipped: parsed.skipped }

  const name = type || sheet.name
  const rows = parsed.valid.map((r) => ({ ...r, account: name }))
  const period = text(labelled(head, 'period')).split(/\s*(?:-|to)\s*(?=\d{1,2} )/)
  const details = {
    name,
    holder: text(labelled(head, 'account name')) || undefined,
    openingMinor: amount(labelled(head, 'opening balance')),
    closingMinor: amount(labelled(head, 'closing balance')),
    declaredDebitMinor: amount(labelled(head, 'total debit')),
    declaredCreditMinor: amount(labelled(head, 'total credit')),
    declaredDebitCount: count(labelled(head, 'debit count')),
    declaredCreditCount: count(labelled(head, 'credit count')),
    asOf: parseDate(period[period.length - 1], 'dmy') ?? undefined,
  }
  return { name: sheet.name, mapping, problem: null, rows, skipped: parsed.skipped, account: { ...details, check: checkAccount(details, rows) } }
}
