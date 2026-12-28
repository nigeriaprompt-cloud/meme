/**
 * PalmPay personal wallet statements. Built from the column names PalmPay statements use:
 * Transaction Date, Transaction Detail, Money In (NGN), Money Out (NGN), Transaction ID.
 * Other layouts still work through the column choices on the Upload screen.
 * All totals come from the shared engine; this file only labels rows.
 */
import { checkAccount, type SheetResult } from './accounts'
import type { Cell, ParsedRow } from './parse'

export const normalHeading = (c: Cell) => String(c ?? '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z]+/g, ' ').trim()

export function hasHeadings(rows: Cell[][], wanted: string[]) {
  return rows.slice(0, 30).some((row) => {
    const cells = row.map(normalHeading)
    return wanted.every((w) => cells.includes(w))
  })
}

export const looksLikePalmpay = (sections: { rows: Cell[][] }[]) =>
  sections.some((s) => hasHeadings(s.rows, ['transaction detail', 'money in', 'money out', 'transaction id']) ||
    s.rows.slice(0, 8).some((row) => row.some((c) => /\bpalm ?pay\b/i.test(String(c ?? '')))))

/**
 * Names the account and, where the statement has running balances, checks that they add up.
 * Used by both PalmPay adapters.
 */
export function asAccount(result: SheetResult, name: string, bank: NonNullable<ParsedRow['bank']>): SheetResult {
  if (result.problem) return result
  const rows = result.rows.map((r) => ({ ...r, account: name, bank }))
  if (!rows.length || rows.some((r) => r.balanceMinor === undefined)) return { ...result, rows, account: undefined }
  const signed = (r: ParsedRow) => (r.direction === 'in' ? r.amountMinor : -r.amountMinor)
  const breaks = (list: ParsedRow[]) =>
    list.filter((r, i) => i > 0 && list[i - 1].balanceMinor! + signed(r) !== r.balanceMinor).length
  // Statements may list the newest line first.
  const reversed = [...rows].reverse()
  const ordered = breaks(reversed) < breaks(rows) ? reversed : rows
  const details = {
    name,
    openingMinor: ordered[0].balanceMinor! - signed(ordered[0]),
    closingMinor: ordered[ordered.length - 1].balanceMinor!,
    asOf: ordered[ordered.length - 1].date,
  }
  let check = checkAccount(details, rows)
  const gaps = breaks(ordered)
  if (gaps) check = { ...check, status: 'mismatch', note: `The running balance does not follow on in ${gaps} places.` }
  return { ...result, rows, account: { ...details, check } }
}

export const applyPalmpay = (result: SheetResult) => asAccount(result, 'PalmPay', 'palmpay')

/** `guess` is the shared engine's category for the same line. */
export function palmpayCategory(description: string, direction: ParsedRow['direction'], guess: string) {
  const d = description.toLowerCase()
  const into = direction === 'in'
  if (into && /cash ?box.*interest|interest.*cash ?box/.test(d)) return 'Other income'
  if (/disbursement.*loan|loan.*disbursement/.test(d)) return 'Loans'
  if (!into && /transfer levy|stamp duty|\bemtl\b/.test(d)) return 'Bank charges'
  if (!into && /\bairtime\b/.test(d)) return 'Airtime & data'
  // Money coming back is only cancelled when the matching payment is found (see categories.ts).
  if (into && /refund|revers/.test(d)) return 'To confirm'
  // A transfer received may be a gift, a repayment or the person's own money, so it is not assumed to be income.
  if (into && /^received from\b/.test(d) && ['Other', 'Transfers'].includes(guess)) return 'To confirm'
  if (!into && /^sen[dt] to\b/.test(d) && guess === 'Other') return 'Transfers'
  return guess
}

/** Lines that share a transaction ID, direction and amount with another line. */
export function repeatedIds(rows: ParsedRow[]) {
  const seen = new Map<string, number>()
  for (const r of rows) {
    if (!r.ref) continue
    const key = `${r.ref}|${r.direction}|${r.amountMinor}`
    seen.set(key, (seen.get(key) ?? 0) + 1)
  }
  return [...seen.values()].filter((n) => n > 1).reduce((s, n) => s + n - 1, 0)
}
