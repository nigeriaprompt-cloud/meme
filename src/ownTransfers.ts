/**
 * Money moved from one of a person's banks to another would count twice: as spending in one
 * and income in the other. Banks share no reference, so MEME asks instead of guessing.
 */
import type { Activity } from './movements'

const MIN = 1_000_00
const DAY = 86_400_000
// Only lines that would be counted, and that nothing explains better.
const OPEN = new Set(['Transfers', 'Other', 'Other income', 'To confirm'])

type Row = Activity & { id: number; importId: number }

export const accountOf = (r: Row) => r.account ?? r.bank ?? `file ${r.importId}`

export function ownTransferGuesses<T extends Row>(rows: T[]): { out: T; in: T }[] {
  const open = rows.filter((r) => OPEN.has(r.category) && r.amountMinor >= MIN)
  const incoming = new Map<number, T[]>()
  for (const r of open) if (r.direction === 'in') incoming.set(r.amountMinor, [...(incoming.get(r.amountMinor) ?? []), r])
  const pairs: { out: T; in: T }[] = []
  for (const out of open.filter((r) => r.direction === 'out').sort((a, b) => a.date.localeCompare(b.date))) {
    const list = incoming.get(out.amountMinor) ?? []
    const gap = (r: T) => Math.abs(Date.parse(r.date) - Date.parse(out.date))
    const near = list.filter((r) => accountOf(r) !== accountOf(out) && gap(r) <= DAY).sort((a, b) => gap(a) - gap(b))[0]
    if (!near) continue
    list.splice(list.indexOf(near), 1)
    pairs.push({ out, in: near })
  }
  return pairs
}

// Pairs the person said were not their own money. Kept on this device only.
const KEY = 'meme-not-own'
const pairKey = (p: { out: Row; in: Row }) => `${p.out.id}-${p.in.id}`

export function dismissed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

export function dismiss(pair: { out: Row; in: Row }) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...dismissed(), pairKey(pair)]))
  } catch {
    // The question then returns next time.
  }
}

export const unanswered = <T extends Row>(rows: T[]) => {
  const no = new Set(dismissed())
  return ownTransferGuesses(rows).filter((p) => !no.has(pairKey(p)))
}
