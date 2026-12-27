import type { ParsedRow } from './parse'

export type Duplicate = 'saved' | 'repeat'

const key = (r: ParsedRow) =>
  [r.date, r.direction, r.amountMinor, r.description.toLowerCase().replace(/\s+/g, ' ').trim()].join('|')

// Different times or balances mean two real transactions, even if everything else matches.
const differ = (a?: string, b?: string) => !!a && !!b && a !== b
const sameBalance = (a: ParsedRow, b: ParsedRow) =>
  !differ(a.account, b.account) && !differ(a.ref, b.ref) && (!a.time || !b.time || a.time === b.time) && (a.balanceMinor === undefined || b.balanceMinor === undefined || a.balanceMinor === b.balanceMinor)

/**
 * Marks each row: 'saved' if it matches an already imported transaction (each saved one
 * is matched once), 'repeat' if it matches an earlier row in the same file.
 */
export function findDuplicates(rows: ParsedRow[], saved: ParsedRow[]): (Duplicate | undefined)[] {
  const group = (list: ParsedRow[]) => {
    const map = new Map<string, ParsedRow[]>()
    for (const r of list) {
      const found = map.get(key(r))
      if (found) found.push(r)
      else map.set(key(r), [r])
    }
    return map
  }
  const unmatched = group(saved)
  const seen = new Map<string, ParsedRow[]>()
  return rows.map((row) => {
    const k = key(row)
    const earlier = seen.get(k) ?? []
    seen.set(k, [...earlier, row])
    const old = unmatched.get(k)
    const i = old?.findIndex((s) => sameBalance(s, row)) ?? -1
    if (i >= 0) {
      old!.splice(i, 1)
      return 'saved'
    }
    return earlier.some((e) => sameBalance(e, row)) ? 'repeat' : undefined
  })
}

const signed = (r: ParsedRow) => (r.direction === 'in' ? r.amountMinor : -r.amountMinor)

/** Rows whose running balance does not follow from the row beside them. */
function balanceBreaks(rows: ParsedRow[]) {
  let oldestFirst = 0
  let newestFirst = 0
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1]
    const b = rows[i]
    if (a.balanceMinor === undefined || b.balanceMinor === undefined) continue
    if (a.balanceMinor + signed(b) !== b.balanceMinor) oldestFirst++
    if (b.balanceMinor + signed(a) !== a.balanceMinor) newestFirst++
  }
  return Math.min(oldestFirst, newestFirst)
}

export function fileWarnings(rows: ParsedRow[], today: string) {
  const warnings: string[] = []
  const future = rows.filter((r) => r.date > today).length
  if (future) warnings.push(`${future} ${future === 1 ? 'row is' : 'rows are'} dated in the future. Check the date style.`)
  const breaks = balanceBreaks(rows)
  if (breaks) warnings.push(`The running balance does not add up in ${breaks} places. Rows may be missing, or a column may be wrong.`)
  return warnings
}
