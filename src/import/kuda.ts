/**
 * Kuda statements: Date/Time, Money In, Money out, Description, To / From, Balance.
 * This file only labels rows; every total comes from the shared engine.
 */
import type { SheetResult } from './accounts'
import { asAccount, hasHeadings } from './palmpay'
import { findHeaderRow, type Cell, type ParsedRow } from './parse'

export const looksLikeKuda = (sections: { name: string; rows: Cell[][] }[], fileName: string) =>
  sections.some((s) => hasHeadings(s.rows, ['money in', 'money out', 'to from']) ||
    (hasHeadings(s.rows, ['money in', 'money out']) &&
      /\bkuda\b/i.test([fileName, s.name, ...s.rows.slice(0, findHeaderRow(s.rows)).flat()].join(' '))))

export function applyKuda(result: SheetResult): SheetResult {
  if (result.problem) return result
  // The other person's name is in its own column; put it first so recipients can be listed.
  const rows = result.rows.map((r) => ({
    ...r,
    bank: 'kuda' as const,
    description: r.party && !r.description.toLowerCase().includes(r.party.toLowerCase()) ? `${r.party} | ${r.description}` : r.description,
  }))
  if (result.account) return { ...result, rows: rows.map((r) => ({ ...r, account: 'Kuda' })), account: { ...result.account, name: 'Kuda' } }
  return asAccount({ ...result, rows }, 'Kuda', 'kuda')
}

export function kudaCategory(description: string, direction: ParsedRow['direction'], guess: string) {
  const d = description.toLowerCase()
  const into = direction === 'in'
  // Kuda's own savings pots.
  if (/spend ?(\+|and) ?save|fixed savings|\b(to|from) pocket\b|savings pocket/.test(d) && !/interest/.test(d)) return 'Own transfer'
  if (into && /interest/.test(d)) return 'Other income'
  if (into && /refund|revers/.test(d)) return 'To confirm'
  if (into && ['Other', 'Transfers'].includes(guess)) return 'To confirm'
  return guess
}
