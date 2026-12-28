/** Achievements worked out from one year's transactions. */
import { monthly, totals } from './calc'
import { formatMonth } from './dates'
import type { Mode } from './db'
import type { Activity } from './people'
import { revenueByMonth, topCustomers } from './revenue'

export interface Milestone {
  id: string
  title: string
  /** Safe to share: says nothing about amounts. */
  headline: string
  /** Shown only when the person chooses to show amounts. */
  amount?: string
}

const STEPS = [100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000, 500_000_000, 1_000_000_000]
const reached = (value: number, steps: number[]) => steps.filter((s) => value >= s).pop()

export function milestones(mode: Mode, entries: Activity[], money: (minor: number) => string): Milestone[] {
  if (!entries.length) return []
  const found: Milestone[] = []
  const add = (id: string, title: string, headline: string, amount?: string) => found.push({ id, title, headline, amount })
  const business = mode === 'business'
  const t = totals(entries)
  const months = monthly(entries).filter((m) => m.count > 0)

  const step = reached(t.income / 100, STEPS)
  if (step) {
    add('total', business ? 'Revenue milestone' : 'Money-in milestone',
      business ? 'My business reached a new revenue mark' : 'I reached a new money-in mark',
      `Passed ${money(step * 100)}, with ${money(t.income)} in total`)
  }
  const best = [...months].sort((a, b) => b.income - a.income)[0]
  if (best.income > 0 && months.length > 1) {
    add('best', business ? 'Best sales month' : 'Best money-in month', formatMonth(best.month), money(best.income))
  }
  if (business) {
    const rise = revenueByMonth(entries).filter((m) => (m.change ?? 0) > 0).sort((a, b) => b.change! - a.change!)[0]
    if (rise) {
      add('growth', 'Revenue growth', `Up ${Math.round(rise.change!)}% in ${formatMonth(rise.month)}`, money(rise.amount))
    }
    const customers = topCustomers(entries)
    const many = reached(customers.length, [5, 10, 25, 50, 100, 500, 1000])
    if (many) add('customers', 'Customers', `${many}+ different payers this year`)
    const loyal = customers.filter((c) => c.times >= 3).length
    if (loyal) add('loyal', 'Returning customers', `${loyal} paid 3 times or more`)
  } else {
    const ahead = months.filter((m) => m.income > 0 && m.surplus > 0).length
    if (ahead) add('ahead', 'Months ahead', `${ahead} ${ahead === 1 ? 'month' : 'months'} with more in than spent`)
    if (t.saved > t.savingsWithdrawn) add('saved', 'Saver', 'I put money away this year', money(t.saved - t.savingsWithdrawn))
  }
  const span = reached(months.length, [3, 6, 12])
  if (span) add('records', 'Consistent records', `${span} months of ${business ? 'business ' : ''}money tracked`)
  return found
}
