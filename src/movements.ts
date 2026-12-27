/** Figures about money moving between a person's own accounts, and account balances. */
import type { Account } from './import/accounts'
import type { ParsedRow } from './import/parse'
import { matchInternal } from './reconcile'

export type Activity = ParsedRow & { category: string }

const sum = (list: Activity[]) => list.reduce((s, r) => s + r.amountMinor, 0)
const isSavings = (r: Activity) => /saving/i.test(r.account ?? '')
const words = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter(Boolean)

/** The most recent details of each account, by statement date. */
export function latestAccounts(imports: { accounts?: Account[] }[]): Account[] {
  const latest = new Map<string, Account>()
  for (const account of imports.flatMap((i) => i.accounts ?? [])) {
    const old = latest.get(account.name)
    if (!old || (account.asOf ?? '') >= (old.asOf ?? '')) latest.set(account.name, account)
  }
  return [...latest.values()]
}

export function movements(rows: Activity[], all: Activity[], accounts: Account[]) {
  const inPeriod = new Set(rows)
  const matches = matchInternal(all)
    .filter((p) => inPeriod.has(p.out) && p.out.category === 'Own transfer')
    .sort((a, b) => a.out.date.localeCompare(b.out.date))
  const across = matches.filter((p) => p.kind === 'accounts')
  const paired = new Set(matches.flatMap((p) => [p.out, p.in]))
  // Money sent to a savings pot that has no sheet of its own, e.g. Spend & Save.
  const unlisted = rows.filter((r) => !paired.has(r) && r.category === 'Own transfer' && r.account && !isSavings(r) &&
    r.direction === 'out' && /spend\s*(&|and)?\s*save|safebox|cashbox|o ?wealth|auto.?save/i.test(r.description))
  const holders = accounts.map((a) => words(a.holder ?? '')).filter((w) => w.length > 1)
  const ownName = rows.filter((r) => {
    if (r.category === 'Own transfer' || !/^transfer (to|from) /i.test(r.description)) return false
    const name = words(r.description.split('|')[0])
    // Banks often drop or reorder a middle name, so two matching names are enough.
    return holders.some((h) => h.filter((w) => name.includes(w)).length >= 2)
  })
  return {
    matches,
    internal: { count: matches.length, amount: sum(matches.map((p) => p.out)) },
    deposits: sum(across.filter((p) => isSavings(p.in)).map((p) => p.in)) + sum(unlisted),
    withdrawals: sum(across.filter((p) => isSavings(p.out)).map((p) => p.out)),
    interest: sum(rows.filter((r) => r.direction === 'in' && r.category !== 'Own transfer' && /\binterest\b/i.test(r.description))),
    unmatched: rows.filter((r) => r.category === 'Unmatched'),
    ownName,
  }
}

/** A combined balance is given only when every account is verified as of the same day. */
export function consolidated(accounts: Account[]): { amount?: number; asOf?: string; reason?: string } {
  if (!accounts.length) return { reason: 'no account balances are known.' }
  if (accounts.some((a) => a.closingMinor === undefined || !a.asOf)) return { reason: 'a balance or its date is missing.' }
  if (accounts.some((a) => a.check.status === 'mismatch' || a.check.status === 'unchecked')) return { reason: 'an account could not be verified.' }
  if (new Set(accounts.map((a) => a.asOf)).size > 1) return { reason: 'the balances are for different dates.' }
  return { amount: accounts.reduce((s, a) => s + a.closingMinor!, 0), asOf: accounts[0].asOf }
}
