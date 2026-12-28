/**
 * Moniepoint statements and business reports. Moniepoint offers Standard, Extended, Business
 * Summary and Terminal exports, but their columns are not published, so columns are detected
 * (and can be corrected on the Upload screen) and nothing here depends on their order.
 * This file only labels rows; every total comes from the shared engine.
 */
import type { SheetResult } from './accounts'
import { asAccount, hasHeadings, normalHeading } from './palmpay'
import { findHeaderRow, type Cell, type Mapping, type ParsedRow } from './parse'

export type Report = 'standard' | 'extended' | 'summary' | 'terminal'

export const REPORTS: Record<Report, string> = {
  standard: 'Standard statement', extended: 'Extended statement',
  summary: 'Business Summary', terminal: 'Terminal report',
}

interface Section { name: string; rows: Cell[][] }

/** The file name, sheet names and the lines above the column headings. Never the transactions. */
export const titles = (sections: Section[], fileName: string) =>
  [fileName, ...sections.flatMap((s) => [s.name, ...s.rows.slice(0, findHeaderRow(s.rows) || 1).flat()])]
    .map((c) => String(c ?? '')).join(' ').toLowerCase().replace(/[_-]+/g, ' ')

export const looksLikeMoniepoint = (sections: Section[], fileName: string) => /moni ?epoint/.test(titles(sections, fileName))

/** `sure` is false when nothing in the file names the report, so the person should confirm. */
export function reportType(sections: Section[], fileName: string): { report: Report; sure: boolean } {
  const title = titles(sections, fileName)
  const is = (report: Report, sure = true) => ({ report, sure })
  const any = (heading: string) => sections.some((s) => hasHeadings(s.rows, [heading]))
  if (/business summary|summary report/.test(title)) return is('summary')
  if (/terminal (report|statement|transactions|export)/.test(title) || any('terminal id') || any('terminal serial number')) return is('terminal')
  if (/\bextended\b/.test(title)) return is('extended')
  if (/\bstandard\b/.test(title)) return is('standard')
  // Counts and totals with no narration are aggregated figures.
  if (['number of transactions', 'transaction count', 'total amount', 'total volume', 'total value'].some(any)) return is('summary', false)
  return is('standard', false)
}

const TOTAL_LINE = /^(grand )?(sub ?)?total\b|^(opening|closing) balance\b|^balance (brought|carried) forward\b/i

export function applyMoniepoint(result: SheetResult, report: Report): SheetResult {
  // Summary figures are never transactions, whatever columns they appear to have.
  if (report === 'summary') return { ...result, problem: null, rows: [], skipped: [], account: undefined }
  if (result.problem) return result
  const terminal = report === 'terminal'
  const name = terminal ? 'Moniepoint Terminal' : 'Moniepoint'
  const rows: ParsedRow[] = []
  const skipped = [...result.skipped]
  for (const r of result.rows) {
    if (TOTAL_LINE.test(r.description)) {
      skipped.push({ line: 0, reason: 'Total or balance line, not a transaction' })
      continue
    }
    const { feeMinor, ...line } = r
    // A terminal report may show a reversal or refund as a positive amount.
    const returned = terminal && /revers|refund/i.test(`${r.kind ?? ''} ${r.description}`)
    rows.push({ ...line, report, ...(returned ? { direction: 'out' as const } : {}) })
    if (terminal && feeMinor && !returned) {
      rows.push({
        date: r.date, ...(r.time ? { time: r.time } : {}), ...(r.ref ? { ref: r.ref } : {}),
        description: `Fee: ${r.description}`, amountMinor: feeMinor, direction: 'out', report,
      })
    }
  }
  // A stated opening and closing balance is kept; otherwise the running balances are checked.
  const named = rows.map((r) => ({ ...r, account: name, bank: 'moniepoint' as const }))
  const checked = result.account ? { ...result, rows: named } : asAccount({ ...result, rows }, name, 'moniepoint')
  const account = checked.account ?? {
    name,
    check: {
      debitMinor: 0, creditMinor: 0, debitCount: 0, creditCount: 0, status: 'unchecked' as const,
      note: 'No balances are supplied, so nothing to reconcile.',
    },
  }
  return { ...checked, skipped, account: { ...account, name, report } }
}

/** Lines of the file above the headings, kept with the import as the report's own details. */
export const reportDetails = (sheet: Section, mapping: Mapping) =>
  sheet.rows.slice(0, mapping.headerRow).map((row) => row.map((c) => String(c ?? '').trim()).filter(Boolean).join(': '))
    .filter(Boolean).slice(0, 20)

const SETTLEMENT = /\bsettle(ment|d)?\b/i
const words = (r: ParsedRow) => `${r.kind ?? ''} ${r.description}`

export function moniepointCategory(mode: 'personal' | 'business', r: ParsedRow, guess: string) {
  const d = words(r).toLowerCase()
  const into = r.direction === 'in'
  const unexplained = ['Other', 'Transfers'].includes(guess)
  if (!into && /\b(fee|charges?|commission|emtl|stamp duty|levy)\b/.test(d)) return 'Bank charges'
  if (!into && /\bairtime\b/.test(d)) return 'Airtime & data'
  // Cancelled in categories.ts when the original line is found.
  if (/revers|refund/.test(d)) return 'To confirm'
  if (r.report === 'terminal') {
    if (SETTLEMENT.test(d)) return 'Own transfer'
    if (into && /purchase|card|\bpos\b|payment|collection|transfer/.test(d)) return mode === 'business' ? 'Sales' : 'Business & freelance'
    return into || unexplained ? 'To confirm' : guess
  }
  if (into && SETTLEMENT.test(d)) return mode === 'business' ? 'Sales' : 'To confirm'
  if (into && unexplained) return 'To confirm'
  return guess
}

const DAY = 86_400_000
const SETTLE_DAYS = 2

/**
 * A settlement pays the account for terminal sales. When those sales are imported, counting the
 * settlement too would count the money twice. Partly covered settlements are left to the person.
 */
export function settlements<T extends ParsedRow & { category: string }>(rows: T[], chosen: boolean[]): T[] {
  const sales = rows.filter((r) => r.report === 'terminal' && r.direction === 'in' && !['To confirm', 'Reversed', 'Own transfer'].includes(r.category))
    .map((r) => ({ day: Date.parse(r.date), left: r.amountMinor }))
    .sort((a, b) => a.day - b.day)
  if (!sales.length) return rows
  const out = [...rows]
  const order = out.map((_, i) => i).sort((a, b) => out[a].date.localeCompare(out[b].date))
  for (const i of order) {
    const r = out[i]
    const ours = r.bank === 'moniepoint' ? r.report !== 'terminal' : /moni ?epoint/i.test(r.description)
    if (chosen[i] || !ours || r.direction !== 'in' || !SETTLEMENT.test(words(r))) continue
    const day = Date.parse(r.date)
    const covered = sales.filter((s) => s.left > 0 && day - s.day >= 0 && day - s.day <= SETTLE_DAYS * DAY)
    const available = covered.reduce((s, c) => s + c.left, 0)
    if (!available) continue
    out[i] = { ...r, category: available >= r.amountMinor ? 'Own transfer' : 'To confirm' }
    let used = Math.min(available, r.amountMinor)
    for (const c of covered) {
      const take = Math.min(c.left, used)
      c.left -= take
      used -= take
    }
  }
  return out
}

/** The same Moniepoint reference, direction and amount in an earlier file is the same movement. */
export function sameReference(rows: ParsedRow[], saved: ParsedRow[]) {
  const key = (r: ParsedRow) => `${r.ref}|${r.direction}|${r.amountMinor}`
  const known = new Set(saved.filter((r) => r.bank === 'moniepoint' && r.ref).map(key))
  return rows.map((r) => r.bank === 'moniepoint' && !!r.ref && known.has(key(r)))
}

export const hasTerminalColumns = (header: Cell[]) =>
  header.map(normalHeading).some((h) => ['terminal id', 'terminal serial number', 'rrn'].includes(h))
