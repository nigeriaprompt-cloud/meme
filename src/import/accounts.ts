/**
 * Reads every sheet of a statement, identifies each account from its own header and checks it:
 * opening balance + credits − debits = closing balance.
 */
import { potMoves, type Kind } from './opay'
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
  kind?: Kind
  holder?: string
  openingMinor?: number
  closingMinor?: number
  declaredDebitMinor?: number
  declaredCreditMinor?: number
  declaredDebitCount?: number
  declaredCreditCount?: number
  /** Last day of the statement period; the closing balance is as of this date. */
  asOf?: string
  report?: string // which kind of export this came from
  details?: string[] // the report's own header lines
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

const isHeading = (row: Cell[]) => !mappingError(detectMapping([row], 0))
const startsBlock = (row: Cell[]) => row.some((c) => /^(account (type|name)|opening balance|period)$|\bstatement$/i.test(text(c)))

/** Splits a sheet that lists several accounts one under another into one part per heading row. */
export function splitSections(sheet: Sheet): Sheet[] {
  const headings = sheet.rows.flatMap((row, i) => (isHeading(row) ? [i] : []))
  if (headings.length < 2) return [sheet]
  const starts = headings.map((heading, n) => {
    if (n === 0) return 0
    // The account details above a heading belong to it.
    for (let i = headings[n - 1] + 1; i < heading; i++) if (startsBlock(sheet.rows[i])) return i
    return heading
  })
  return starts.map((start, n) => ({ name: `${sheet.name} (part ${n + 1})`, rows: sheet.rows.slice(start, starts[n + 1]) }))
}

/**
 * Sheets whose every line also appears in another sheet, such as an "All transactions" copy.
 * Reading both would count the money twice.
 */
export function copiedSheets(read: { rows: ParsedRow[] }[]): number[] {
  const key = (r: ParsedRow) => [r.date, r.time, r.direction, r.amountMinor, r.ref, r.description, r.balanceMinor].join('|')
  const sets = read.map((r) => new Set(r.rows.map(key)))
  const dropped: number[] = []
  read.forEach((r, i) => {
    if (r.rows.length < 2) return
    const copy = read.some((other, j) => j !== i && !dropped.includes(j) &&
      (other.rows.length > r.rows.length || (other.rows.length === r.rows.length && j < i)) &&
      r.rows.every((x) => sets[j].has(key(x))))
    if (copy) dropped.push(i)
  })
  return dropped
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
