/**
 * Everything that is specific to OPay statements. The shared engine only sees ordinary rows
 * with an account name, and asks needsPartner() whether a line means nothing on its own.
 */
import type { SheetResult } from './accounts'
import { detectMapping, type Cell, type ParsedRow } from './parse'

export type Kind = 'wallet' | 'savings' | 'unknown'

/** Exact wording OPay uses for money moving between a person's own pots. Not any mention of savings. */
const POT_LINE = /^(withdrawal and payment|withdrawal payout returned|auto[- ]?save to owealth( balance)?|owealth withdrawal|owealth deposit\b.*|(spend (&|and) save|safebox|cashbox|fixed)( savings)? (deposit|withdrawal))$/i
const POT_DEPOSIT = /^owealth deposit\s*\(from (.+?)\)/i
const AUTO_SAVE = /auto[- ]?save/i
const SUMMARY_LINE = /^(opening balance|closing balance|total( (debit|credit)s?)?|balance (brought|carried) forward)\b/i

export const isPotLine = (description: string) => POT_LINE.test(description.trim())

/** True when this line is only one side of a move, so without the other side it stays unconfirmed. */
export const needsPartner = (r: ParsedRow) =>
  r.bank === 'opay' ? isPotLine(r.description) : /^withdrawal and payment$/i.test(r.description.trim())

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

/** Signs that a file came from OPay: its name, its savings wording, or its column headings. */
export function looksLikeOpay(sections: { rows: Cell[][] }[], read: SheetResult[]) {
  const head = sections.flatMap((s, i) => s.rows.slice(0, read[i].mapping.headerRow + 1))
    .flat().map((c) => String(c ?? '').toLowerCase())
  if (head.some((c) => /\bopay\b|owealth/.test(c))) return true
  if (read.some((r) => r.rows.some((t) => /owealth|\|\s*opay\s*\|/i.test(t.description)))) return true
  const has = (name: string) => head.some((c) => c.replace(/[^a-z]+/g, ' ').trim() === name)
  return ['trans date', 'value date', 'balance after', 'channel', 'transaction reference'].every(has)
}

function kindOf(result: SheetResult): Kind {
  for (const name of [result.account?.name, result.name]) {
    if (/saving|owealth/i.test(name ?? '')) return 'savings'
    if (/wallet/i.test(name ?? '')) return 'wallet'
  }
  if (result.rows.some((r) => (r.direction === 'in' && (AUTO_SAVE.test(r.description) || /owealth interest/i.test(r.description))))) return 'savings'
  if (result.rows.some((r) => r.direction === 'out' && (AUTO_SAVE.test(r.description) || /^transfer to /i.test(r.description)))) return 'wallet'
  return 'unknown'
}

const sectionName = (kind: Kind, fallback: string) =>
  kind === 'wallet' ? 'Wallet Account' : kind === 'savings' ? 'Savings Account' : fallback

/** Marks rows as OPay, names each account by what it holds and drops balance summary lines. */
export function applyOpay(result: SheetResult): SheetResult {
  if (result.problem) return result
  const kind = kindOf(result)
  const name = result.account?.name ?? sectionName(kind, result.name)
  const holder = result.account?.holder?.toLowerCase().replace(/\s+/g, ' ').trim()
  const summary = result.rows.filter((r) => SUMMARY_LINE.test(r.description))
  const rows = result.rows.filter((r) => !SUMMARY_LINE.test(r.description))
    .map((r) => ({ ...r, account: name, bank: 'opay' as const, ...(holder ? { owner: holder } : {}) }))
  const account = result.account ?? {
    name,
    check: {
      debitMinor: rows.filter((r) => r.direction === 'out').reduce((s, r) => s + r.amountMinor, 0),
      creditMinor: rows.filter((r) => r.direction === 'in').reduce((s, r) => s + r.amountMinor, 0),
      debitCount: rows.filter((r) => r.direction === 'out').length,
      creditCount: rows.filter((r) => r.direction === 'in').length,
      status: 'unchecked' as const,
      note: 'The sheet does not state an opening and closing balance.',
    },
  }
  const skipped = [...result.skipped, ...summary.map(() => ({ line: 0, reason: 'Balance summary, not a transaction' }))]
  return { ...result, rows, skipped, account: { ...account, kind } }
}

export interface Structure {
  accounts: { name: string; kind: Kind }[]
  savings: boolean
  wallet: boolean
  autoSave: number
}

export function describe(read: SheetResult[]): Structure {
  const accounts = read.flatMap((r) => (r.account ? [{ name: r.account.name, kind: r.account.kind ?? 'unknown' }] : []))
  return {
    accounts,
    wallet: accounts.some((a) => a.kind === 'wallet'),
    savings: accounts.some((a) => a.kind === 'savings'),
    autoSave: read.flatMap((r) => r.rows).filter((r) => AUTO_SAVE.test(r.description)).length,
  }
}

export const guessBank = (sections: { rows: Cell[][] }[]) =>
  looksLikeOpay(sections, sections.map((s) => {
    const mapping = detectMapping(s.rows)
    return { name: '', mapping, problem: null, rows: s.rows.slice(mapping.headerRow + 1).map((r) => ({ date: '', description: String(r[mapping.description] ?? ''), amountMinor: 0, direction: 'out' as const })), skipped: [] }
  }))
