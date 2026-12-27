/** Business revenue over time, and milestones worth sharing. All from the shared calculations. */
import { largest, monthly, totals } from './calc'
import { formatMonth } from './dates'
import { people, type Activity } from './people'

/** Money that counts as income: no loans, own transfers, savings or reversals. */
export const revenue = <T extends Activity>(entries: T[]) => largest(entries, 'in', entries.length)

export interface Month {
  month: string
  amount: number
  /** Percentage change from the month before; missing if it cannot be compared fairly. */
  change?: number
  partial: boolean
}

/** The latest month is partial when the data stops before the 25th, so it is not compared. */
export function revenueByMonth(entries: Activity[]): Month[] {
  const last = entries.map((e) => e.date).sort().pop() ?? ''
  const months = monthly(entries)
  return months.map((m, i) => {
    const partial = i === months.length - 1 && Number(last.slice(8)) < 25
    const before = months[i - 1]?.income ?? 0
    return {
      month: m.month,
      amount: m.income,
      partial,
      ...(before > 0 && !partial ? { change: Math.round(((m.income - before) / before) * 100) } : {}),
    }
  })
}

export interface Milestone {
  id: string
  title: string
  detail: string
  /** The same news without any money amounts, for sharing. */
  safeTitle: string
  safeDetail: string
}

const STEPS = [1_000, 10_000, 100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000]

/** entries are one year's transactions. Only things the data shows are claimed. */
export function milestones(entries: Activity[], business: boolean, year: number, money: (minor: number) => string): Milestone[] {
  const found: Milestone[] = []
  const add = (id: string, title: string, detail: string, safeTitle = title, safeDetail = detail) =>
    found.push({ id, title, detail, safeTitle, safeDetail })
  if (!entries.length) return found
  const t = totals(entries)
  const months = revenueByMonth(entries)

  if (business) {
    const step = STEPS.filter((s) => t.income >= s * 100).pop()
    if (step) {
      add('revenue', `Revenue passed ${money(step * 100)}`, `${money(t.income)} received in ${year}.`,
        'Revenue milestone reached', `A new revenue level in ${year}.`)
    }
    const full = months.filter((m) => !m.partial && m.amount > 0)
    if (full.length > 1) {
      const best = full.reduce((a, b) => (b.amount > a.amount ? b : a))
      add('best', `Best month: ${formatMonth(best.month)}`, `${money(best.amount)} received, the highest month of ${year}.`,
        undefined, `Our highest revenue month of ${year}.`)
    }
    const latest = [...months].reverse().find((m) => m.change !== undefined)
    if (latest && latest.change! > 0) {
      add('growth', `Revenue up ${latest.change}%`, `${formatMonth(latest.month)} compared with the month before.`)
    }
    const customers = people(revenue(entries), 'in')
    const count = [1000, 500, 100, 50, 25, 10].find((n) => customers.length >= n)
    if (count) add('customers', `${count}+ paying customers`, `${customers.length} different names paid in ${year}.`)
    const repeat = customers.filter((c) => c.times >= 3).length
    if (repeat) add('repeat', `${repeat} repeat ${repeat === 1 ? 'customer' : 'customers'}`, `Paid three times or more in ${year}.`)
  } else {
    const all = monthly(entries)
    let run = 0
    let longest = 0
    for (const m of all) {
      run = m.count && m.income >= m.spending && m.income > 0 ? run + 1 : 0
      longest = Math.max(longest, run)
    }
    if (longest >= 2) add('streak', `${longest} months in a row`, 'Spending stayed within income.')
    const step = STEPS.filter((s) => t.saved >= s * 100).pop()
    if (step) {
      add('saved', `Saved over ${money(step * 100)}`, `${money(t.saved)} put into savings or investments in ${year}.`,
        'Savings milestone reached', `A new savings level in ${year}.`)
    }
    const tracked = all.filter((m) => m.count).length
    if (tracked >= 3) add('tracked', `${tracked} months tracked`, `I looked at ${tracked} months of my money in ${year}.`)
  }
  return found
}
