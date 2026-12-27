/**
 * Matches money moving between a person's own accounts. A match needs evidence: the same
 * transaction reference, the same amount, opposite directions, two different accounts.
 */
import { needsPartner, potMoves } from './import/opay'
import type { ParsedRow } from './import/parse'

export interface Match<T> {
  kind: 'accounts' | 'wording' | 'pots'
  out: T
  in: T
}

const days = (a: ParsedRow, b: ParsedRow) => Math.abs(Date.parse(a.date) - Date.parse(b.date)) / 86_400_000

const minutes = (r: ParsedRow) => Date.parse(`${r.date}T${r.time}:00Z`) / 60_000
const differentOwners = (a: ParsedRow, b: ParsedRow) => !!a.owner && !!b.owner && a.owner !== b.owner
const wording = (r: ParsedRow) => r.description.toLowerCase().replace(/\s+/g, ' ').trim()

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
    const i = list?.findIndex((r) => r.account !== out.account && !differentOwners(r, out) && days(r, out) <= 1) ?? -1
    if (i >= 0) matches.push({ kind: 'accounts', out, in: list!.splice(i, 1)[0] })
  }
  // Without a reference on one side, the same pot wording, amount and time are needed together.
  const used = new Set(matches.flatMap((m) => [m.out, m.in]))
  const waiting = new Map<string, T[]>()
  const same = (r: T) => `${r.amountMinor}|${wording(r)}`
  for (const r of rows) {
    if (r.direction === 'in' && !used.has(r) && r.account && r.time && needsPartner(r)) {
      waiting.set(same(r), [...(waiting.get(same(r)) ?? []), r])
    }
  }
  for (const out of rows) {
    if (out.direction !== 'out' || used.has(out) || !out.account || !out.time || !needsPartner(out)) continue
    const list = waiting.get(same(out))
    const i = list?.findIndex((r) => r.account !== out.account && !differentOwners(r, out) &&
      !(r.ref && out.ref) && Math.abs(minutes(r) - minutes(out)) <= 2) ?? -1
    if (i >= 0) matches.push({ kind: 'wording', out, in: list!.splice(i, 1)[0] })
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
    return needsPartner(r) ? { ...r, category: 'Unmatched' } : r
  })
}
