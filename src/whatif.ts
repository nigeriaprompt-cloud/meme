/** "What if" savings: cut a share of spending categories and see the difference. No predictions. */
import { byCategory, monthly, totals, type Entry } from './calc'

export interface Simulation {
  months: number
  categories: { category: string; monthly: number; cut: number; saving: number }[]
  monthlySaving: number
  yearlySaving: number
  /** Average left over per month, as it was and with the cuts. */
  leftNow: number
  leftThen: number
}

/** cuts maps category to a percentage from 0 to 100. Averages use the months that have data. */
export function simulate(entries: Entry[], cuts: Record<string, number>): Simulation {
  const months = monthly(entries).filter((m) => m.count > 0).length
  const average = (minor: number) => (months ? Math.round(minor / months) : 0)
  const categories = byCategory(entries, 'out').map((c) => {
    const cut = Math.min(100, Math.max(0, cuts[c.category] ?? 0))
    const perMonth = average(c.amount)
    return { category: c.category, monthly: perMonth, cut, saving: Math.round((perMonth * cut) / 100) }
  })
  const monthlySaving = categories.reduce((s, c) => s + c.saving, 0)
  const leftNow = average(totals(entries).surplus)
  return { months, categories, monthlySaving, yearlySaving: monthlySaving * 12, leftNow, leftThen: leftNow + monthlySaving }
}
