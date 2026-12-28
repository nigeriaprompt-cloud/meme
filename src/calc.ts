/**
 * Every money figure in the app comes from here. Amounts are integer minor units.
 * Input rows must already have categories (see categorise()).
 */
export interface Entry {
  date: string // YYYY-MM-DD
  amountMinor: number
  direction: 'in' | 'out'
  category: string
}

export interface Totals {
  count: number
  income: number
  spending: number
  /** income - spending */
  surplus: number
  saved: number
  savingsWithdrawn: number
  borrowed: number
  repaid: number
  /** surplus + borrowed - repaid - saved + savingsWithdrawn. Own transfers are ignored. */
  cashFlow: number
  ownTransferIn: number
  ownTransferOut: number
  reversedIn: number
  reversedOut: number
  /** Pot moves with no partner found: neither income nor spending. */
  unmatchedIn: number
  unmatchedOut: number
}

// Categories that move money without being income or spending.
const notEarnedOrSpent: Record<string, { in: keyof Totals; out: keyof Totals }> = {
  'Own transfer': { in: 'ownTransferIn', out: 'ownTransferOut' },
  'Savings & investment': { in: 'savingsWithdrawn', out: 'saved' },
  Loans: { in: 'borrowed', out: 'repaid' },
  Reversed: { in: 'reversedIn', out: 'reversedOut' },
  Unmatched: { in: 'unmatchedIn', out: 'unmatchedOut' },
  'To confirm': { in: 'unmatchedIn', out: 'unmatchedOut' },
}

export function totals(entries: Entry[]): Totals {
  const t: Totals = {
    count: entries.length, income: 0, spending: 0, surplus: 0, saved: 0, savingsWithdrawn: 0,
    borrowed: 0, repaid: 0, cashFlow: 0, ownTransferIn: 0, ownTransferOut: 0, reversedIn: 0, reversedOut: 0, unmatchedIn: 0, unmatchedOut: 0,
  }
  for (const e of entries) {
    const field = notEarnedOrSpent[e.category]?.[e.direction] ?? (e.direction === 'in' ? 'income' : 'spending')
    t[field] += e.amountMinor
  }
  t.surplus = t.income - t.spending
  t.cashFlow = t.surplus + t.borrowed - t.repaid - t.saved + t.savingsWithdrawn
  return t
}

export const years = (entries: Entry[]) => [...new Set(entries.map((e) => +e.date.slice(0, 4)))].sort((a, b) => b - a)

export const inYear = <T extends Entry>(entries: T[], year: number) => entries.filter((e) => e.date.startsWith(`${year}-`))

/** One item per month from the first to the last month with data; empty months have count 0. */
export function monthly(entries: Entry[]): ({ month: string } & Totals)[] {
  if (!entries.length) return []
  const groups = new Map<string, Entry[]>()
  for (const e of entries) {
    const month = e.date.slice(0, 7)
    const group = groups.get(month)
    if (group) group.push(e)
    else groups.set(month, [e])
  }
  const keys = [...groups.keys()].sort()
  const result: ({ month: string } & Totals)[] = []
  let [y, m] = keys[0].split('-').map(Number)
  for (let month = keys[0]; month <= keys[keys.length - 1]; ) {
    result.push({ month, ...totals(groups.get(month) ?? []) })
    if (++m > 12) [y, m] = [y + 1, 1]
    month = `${y}-${String(m).padStart(2, '0')}`
  }
  return result
}

/** Income or spending by category, largest first. Matches totals().income / .spending. */
export function byCategory(entries: Entry[], direction: Entry['direction']) {
  const groups = new Map<string, { amount: number; count: number }>()
  for (const e of entries) {
    if (e.direction !== direction || notEarnedOrSpent[e.category]) continue
    const g = groups.get(e.category) ?? { amount: 0, count: 0 }
    groups.set(e.category, { amount: g.amount + e.amountMinor, count: g.count + 1 })
  }
  return [...groups].map(([category, g]) => ({ category, ...g })).sort((a, b) => b.amount - a.amount)
}

/** The biggest single items that count as income or spending. */
export const largest = <T extends Entry>(entries: T[], direction: Entry['direction'], n: number) =>
  entries
    .filter((e) => e.direction === direction && !notEarnedOrSpent[e.category])
    .sort((a, b) => b.amountMinor - a.amountMinor || a.date.localeCompare(b.date))
    .slice(0, n)

export const isSpending = (e: Entry) => e.direction === 'out' && !notEarnedOrSpent[e.category]

/**
 * Ties the app's figures to the statement: every line in and out, the part that only moved
 * between the person's own pots, and what is left to count as income and spending.
 */
export function statementCheck(entries: Entry[]) {
  const t = totals(entries)
  const all = (direction: Entry['direction']) =>
    entries.filter((e) => e.direction === direction).reduce((sum, e) => sum + e.amountMinor, 0)
  const allIn = all('in')
  const allOut = all('out')
  return {
    allIn, allOut, difference: allIn - allOut,
    movedIn: allIn - t.income, movedOut: allOut - t.spending,
    income: t.income, spending: t.spending, surplus: t.surplus,
  }
}
