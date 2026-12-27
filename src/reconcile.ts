/**
 * Matches money moving between a person's own accounts. A match needs evidence: the same
 * transaction reference, the same amount, opposite directions, two different accounts.
 */
import { potMoves } from './import/accounts'
import type { ParsedRow } from './import/parse'

/** Wording that only says money moved between pots, so it needs its other side to be understood. */
const NEEDS_PARTNER = /^withdrawal and payment$/i

export interface Match<T> {
  kind: 'accounts' | 'pots'
  out: T
  in: T
}

const days = (a: ParsedRow, b: ParsedRow) => Math.abs(Date.parse(a.date) - Date.parse(b.date)) / 86_400_000

export function matchInternal<T extends ParsedRow>(rows: T[]): Match<T>[] {
  const open = new Map<string, T[]>()
  const key = (r: T) => `${r.ref}|${r.amountMinor}`
  for (const r of rows) {
    if (r.direction !== 'in' || !r.account || !r.ref) continue
    open.set(key(r), [...(open.get(key(r)) ?? []), r])
  }
  const matches: Match<T>[] = []
  for (const out of rows) {
    if (out.direction !== 'out' || !out.account || !out.ref) continue
    const list = open.get(key(out))
    const i = list?.findIndex((r) => r.account !== out.account && days(r, out) <= 1) ?? -1
    if (i >= 0) matches.push({ kind: 'accounts', out, in: list!.splice(i, 1)[0] })
  }
  const matched = new Set(matches.flatMap((m) => [m.out, m.in]))
  const rest = rows.filter((r) => r.account && !matched.has(r))
  for (const [o, i] of potMoves(rest)) matches.push({ kind: 'pots', out: rest[o] as T, in: rest[i] as T })
  return matches
}

/**
 * Sets the category of matched rows to "Own transfer", and of pot wording with no partner to
 * "Unmatched". `chosen` holds the rows the user categorised themselves, which are kept.
 */
export function reconcile<T extends ParsedRow & { category: string }>(rows: T[], chosen: boolean[]): T[] {
  const matched = new Set(matchInternal(rows).flatMap((m) => [m.out, m.in]))
  return rows.map((r, i) => {
    if (chosen[i]) return r
    if (matched.has(r)) return { ...r, category: 'Own transfer' }
    return NEEDS_PARTNER.test(r.description.trim()) ? { ...r, category: 'Unmatched' } : r
  })
}
