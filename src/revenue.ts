/** Business revenue (money counted as income): growth by month and who pays the most. */
import { monthly, totals } from './calc'
import { people, type Activity } from './people'

export const earnings = <T extends Activity>(entries: T[]) => entries.filter((e) => totals([e]).income > 0)

// "Sales - Customer A" names the customer after the dash.
export const customerText = (description: string) => description.replace(/^\s*(sales?|payment|invoice)\s*[-:]\s*/i, '')

export function revenueByMonth(entries: Activity[]) {
  const months = monthly(earnings(entries))
  return months.map((m, i) => {
    const before = months[i - 1]?.income
    return { month: m.month, amount: m.income, change: before ? ((m.income - before) / before) * 100 : undefined }
  })
}

export function topCustomers(entries: Activity[]) {
  const rows = earnings(entries).map((e) => ({ ...e, description: customerText(e.description) }))
  const list = people(rows, 'in').sort((a, b) => b.total - a.total)
  const all = list.reduce((s, p) => s + p.total, 0)
  return list.map((p) => ({ name: p.name, total: p.total, times: p.times, share: all ? (p.total / all) * 100 : 0 }))
}
