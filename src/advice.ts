/** Advice from how money comes in and how it is spent. Every figure comes from the statements. */
import { byCategory, isSpending, monthly } from './calc'
import { formatMonth } from './dates'
import type { Mode } from './db'
import { charges, people, sent, type Activity } from './people'
import { earnings, topCustomers } from './revenue'

export interface Advice {
  id: string
  area: 'Money in' | 'Spending'
  title: string
  insight: string
  action: string
  /** A percentage to draw as a bar, with what it measures. */
  meter?: { value: number; label: string }
}

const SMALL = 2_000_00
const DAY = 86_400_000

const sum = (list: Activity[]) => list.reduce((s, e) => s + e.amountMinor, 0)
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0)
const weekend = (date: string) => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay())

export function advise(mode: Mode, entries: Activity[], money: (minor: number) => string): Advice[] {
  const found: Advice[] = []
  const add = (a: Advice) => found.push(a)
  const business = mode === 'business'
  const inflows = earnings(entries)
  const spending = entries.filter(isSpending)
  const income = sum(inflows)
  const spent = sum(spending)
  const months = monthly(entries).filter((m) => m.count > 0)
  if (!months.length) return found
  const typicalSpend = Math.round(spent / months.length)

  const waiting = entries.filter((e) => e.category === 'To confirm')
  if (waiting.length) {
    add({
      id: 'confirm', area: 'Money in', title: `Answer ${waiting.length} ${waiting.length === 1 ? 'transaction' : 'transactions'} first`,
      insight: `${money(sum(waiting))} is not counted yet, so the advice below may be off.`,
      action: 'Open Transactions and say what they were. One answer covers the same sender next time.',
    })
  }

  // ---------- How money comes in ----------
  const sources = business ? topCustomers(entries) : people(inflows, 'in')
    .sort((a, b) => b.total - a.total).map((p) => ({ name: p.name, total: p.total, times: p.times }))
  const top = sources[0]
  if (top && inflows.length >= 3) {
    const share = percent(top.total, income)
    if (share >= 40) {
      add({
        id: 'concentration', area: 'Money in', title: `You lean heavily on ${top.name}`,
        insight: `${share}% of your money in (${money(top.total)}) came from this one source.`,
        action: business
          ? 'Win or grow two more regular customers, so losing this one would not stop the business.'
          : `Keep savings that cover a few months of spending, about ${money(typicalSpend)} each, in case this stops.`,
        meter: { value: share, label: 'from your biggest source' },
      })
    }
  }
  if (months.length >= 3 && income > 0) {
    const average = income / months.length
    const swing = Math.round((months.reduce((s, m) => s + Math.abs(m.income - average), 0) / months.length / average) * 100)
    const low = months.reduce((a, b) => (b.income < a.income ? b : a))
    add(swing >= 25 ? {
      id: 'steadiness', area: 'Money in', title: 'Your money in goes up and down',
      insight: `A typical month differs from your average by ${swing}%. The lowest was ${formatMonth(low.month)} with ${money(low.income)}.`,
      action: `Plan bills around the low month, not the average, and set aside the extra in good months.`,
      meter: { value: Math.min(swing, 100), label: 'monthly swing' },
    } : {
      id: 'steadiness', area: 'Money in', title: 'Your money in is steady',
      insight: `You receive about ${money(Math.round(average))} a month, varying by only ${swing}%.`,
      action: 'Use that to automate a fixed saving on the day money arrives.',
    })
  }
  if (months.length >= 6) {
    const recent = months.slice(-3).reduce((s, m) => s + m.income, 0)
    const before = months.slice(-6, -3).reduce((s, m) => s + m.income, 0)
    const move = before ? Math.round(((recent - before) / before) * 100) : 0
    if (Math.abs(move) >= 10) {
      add({
        id: 'trend', area: 'Money in', title: move > 0 ? 'Your money in is growing' : 'Your money in is falling',
        insight: `The last 3 months with data brought ${money(recent)}, ${Math.abs(move)}% ${move > 0 ? 'more' : 'less'} than the 3 before. A partly uploaded month lowers this.`,
        action: move > 0
          ? 'Keep spending where it was and save the difference before it becomes a habit.'
          : business ? 'Contact your best past customers this week and check which ones have gone quiet.' : 'Trim flexible spending now, before the gap grows.',
      })
    }
  }
  if (business) {
    const repeat = sources.filter((s) => s.times >= 3).reduce((s, c) => s + c.total, 0)
    if (inflows.length >= 6) {
      const share = percent(repeat, income)
      add({
        id: 'returning', area: 'Money in', title: share >= 60 ? 'Returning customers carry your business' : 'Turn one-time buyers into regulars',
        insight: `${share}% of revenue came from people who paid 3 times or more.`,
        action: share >= 60 ? 'Reward them, and ask each one to refer someone.' : 'Follow up with recent buyers and give them a reason to come back.',
        meter: { value: share, label: 'from returning customers' },
      })
    }
  }

  // ---------- How money is spent ----------
  if (income > 0 && spent > 0) {
    const rate = percent(spent, income)
    add({
      id: 'rate', area: 'Spending',
      title: rate > 100 ? 'You spend more than comes in' : rate >= 80 ? 'Little is left after spending' : 'You keep a healthy share',
      insight: `You spent ${money(spent)} against ${money(income)} in: ${rate} for every 100 received.`,
      action: rate >= 80
        ? `Cutting spending by a tenth would keep about ${money(Math.round(typicalSpend / 10))} a month.`
        : 'Move what you usually keep to savings as soon as money arrives.',
      meter: { value: Math.min(rate, 100), label: 'of money in was spent' },
    })
  }

  // Spending in the 3 days after each month's biggest inflow.
  let soon = 0
  let measured = 0
  for (const m of months) {
    const big = inflows.filter((e) => e.date.startsWith(m.month)).sort((a, b) => b.amountMinor - a.amountMinor)[0]
    if (!big) continue
    measured += m.spending
    soon += sum(spending.filter((e) => {
      const after = (Date.parse(e.date) - Date.parse(big.date)) / DAY
      return e.date.startsWith(m.month) && after >= 0 && after <= 2
    }))
  }
  const rush = percent(soon, measured)
  if (months.length >= 2 && rush >= 35) {
    add({
      id: 'rush', area: 'Spending', title: 'Money leaves soon after it lands',
      insight: `${rush}% of spending happens within 3 days of your biggest money in each month.`,
      action: 'On the day it arrives, move bills and savings aside first, then spend from what remains in weekly parts.',
      meter: { value: rush, label: 'spent in the first 3 days' },
    })
  }

  const category = byCategory(entries, 'out').find((c) => !['Other', 'Transfers'].includes(c.category))
  if (category && percent(category.amount, spent) >= 20) {
    const monthAverage = Math.round(category.amount / months.length)
    add({
      id: 'category', area: 'Spending', title: `${category.category} takes the most`,
      insight: `${money(category.amount)}, about ${money(monthAverage)} a month.`,
      action: `Try a monthly limit of ${money(Math.round(monthAverage * 0.9))}. Holding it would keep about ${money(Math.round(monthAverage * 0.1))} a month.`,
      meter: { value: percent(category.amount, spent), label: 'of all spending' },
    })
  }

  const paid = sent(entries)
  const favourite = people(paid, 'out').sort((a, b) => b.total - a.total)[0]
  if (favourite && favourite.times > 1 && percent(favourite.total, spent) >= 20) {
    add({
      id: 'recipient', area: 'Spending', title: `${favourite.name} gets a big share`,
      insight: `${favourite.times} payments, ${money(favourite.total)} in total.`,
      action: 'Decide a monthly amount for this and agree it in advance, so it does not grow unnoticed.',
      meter: { value: percent(favourite.total, spent), label: 'of all spending' },
    })
  }

  const small = paid.filter((e) => e.amountMinor <= SMALL)
  if (small.length / months.length >= 8) {
    add({
      id: 'small', area: 'Spending', title: 'Small payments add up',
      insight: `${small.length} payments of ${money(SMALL)} or less came to ${money(sum(small))}.`,
      action: `Give small daily spending one weekly amount, about ${money(Math.round(sum(small) / months.length / 4))} based on your habit, and stop when it is used.`,
    })
  }

  const weekends = percent(sum(spending.filter((e) => weekend(e.date))), spent)
  if (spending.length >= 10 && weekends >= 40) {
    add({
      id: 'weekend', area: 'Spending', title: 'Weekends cost you more',
      insight: `${weekends}% of spending falls on Saturday and Sunday, which are 2 days out of 7.`,
      action: 'Set a weekend amount on Friday and leave the rest out of reach.',
      meter: { value: weekends, label: 'spent at weekends' },
    })
  }

  const fees = charges(entries)
  if (fees.total > 0) {
    add({
      id: 'fees', area: 'Spending', title: 'What moving money costs you',
      insight: `${fees.named.length} charges came to ${money(fees.total)}; the largest type was ${fees.kinds[0].name} at ${money(fees.kinds[0].total)}.`,
      action: 'Look at that type first. Turn off paid alerts you do not need and avoid splitting one payment into many.',
    })
  }
  return found
}
