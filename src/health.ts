/**
 * Health score and financial personality. Every factor, weight and target is listed here
 * and shown to the user. All figures come from calc.ts.
 */
import { byCategory, monthly, totals, type Entry } from './calc'
import type { Mode } from './db'

export type HealthEntry = Entry & { description: string }

export interface Factor {
  name: string
  points: number
  weight: number
  detail: string
}

export interface Health {
  score: number
  factors: Factor[]
  personality: { name: string; reason: string }
}

export const MIN_MONTHS = 3
const LEFT_OVER_TARGET = 0.2 // share of money in left after spending, for full points
const SAVING_TARGET = 0.1 // share of money in moved to savings
const DEBT_LIMIT = 0.3 // loan repayments at this share of money in score nothing
const CHARGES_LIMIT = 0.02 // bank charges at this share of spending score nothing
const LIFESTYLE_SHARE = 0.3
const LIFESTYLE = ['Eating out', 'Shopping', 'Subscriptions']

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const percent = (n: number) => `${Math.round(n * 100)}%`

// Transfers to the user's own savings are categorised "Own transfer", so look at the narration too.
export const isSaving = (e: HealthEntry) =>
  e.category === 'Savings & investment' ||
  (e.category === 'Own transfer' && /saving|piggyvest|cowrywise/i.test(e.description))

/** Null when there are fewer than MIN_MONTHS months of data or no money came in. */
export function health(mode: Mode, entries: HealthEntry[]): Health | null {
  const months = monthly(entries).filter((m) => m.count > 0)
  const t = totals(entries)
  if (months.length < MIN_MONTHS || t.income === 0) return null

  const margin = t.surplus / t.income
  const green = months.filter((m) => m.surplus >= 0).length
  const saved = entries.filter(isSaving).reduce((s, e) => s + (e.direction === 'out' ? e.amountMinor : -e.amountMinor), 0)
  const savingRate = saved / t.income
  const debt = t.repaid / t.income
  const charges = byCategory(entries, 'out').find((c) => c.category === 'Bank charges')?.amount ?? 0
  const chargeShare = t.spending ? charges / t.spending : 0

  const factors: Factor[] = []
  const add = (name: string, weight: number, share: number, detail: string) =>
    factors.push({ name, weight, points: Math.round(weight * clamp(share)), detail })
  const business = mode === 'business'

  add('Income above spending', business ? 40 : 35, margin / LEFT_OVER_TARGET,
    `${percent(margin)} of money in was left after spending. Full points at ${percent(LEFT_OVER_TARGET)}.`)
  add('Months in the green', business ? 30 : 25, green / months.length,
    `${green} of ${months.length} months brought in at least what was spent.`)
  if (business) {
    const incomes = months.map((m) => m.income).sort((a, b) => a - b)
    const middle = incomes[incomes.length >> 1]
    add('Steady income', 20, middle ? incomes[0] / middle : 0,
      `The weakest month brought in ${percent(middle ? incomes[0] / middle : 0)} of a typical month.`)
  } else {
    add('Saving', 20, savingRate / SAVING_TARGET,
      `${percent(Math.max(0, savingRate))} of money in went to savings. Full points at ${percent(SAVING_TARGET)}.`)
  }
  add('Loan repayments', 10, 1 - debt / DEBT_LIMIT,
    `${percent(debt)} of money in repaid loans. No points at ${percent(DEBT_LIMIT)} or more.`)
  add('Bank charges', business ? 0 : 10, 1 - chargeShare / CHARGES_LIMIT,
    `Charges were ${(chargeShare * 100).toFixed(2)}% of spending. No points at ${percent(CHARGES_LIMIT)} or more.`)

  const lifestyle = t.spending
    ? byCategory(entries, 'out').filter((c) => LIFESTYLE.includes(c.category)).reduce((s, c) => s + c.amount, 0) / t.spending
    : 0
  const is = (name: string, reason: string) => ({ name, reason })
  const personality =
    t.surplus < 0 ? is('The Stretcher', 'More went out in spending than came in.')
    : business
      ? margin >= LEFT_OVER_TARGET
        ? is('The Profit Keeper', `The business kept ${percent(margin)} of money in.`)
        : is('The Tight Runner', `The business kept ${percent(margin)} of money in, a thin cushion.`)
    : savingRate >= SAVING_TARGET ? is('The Builder', `You moved ${percent(savingRate)} of money in to savings.`)
    : lifestyle >= LIFESTYLE_SHARE ? is('The Experience Lover', `${percent(lifestyle)} of spending went on eating out, shopping and subscriptions.`)
    : margin >= LEFT_OVER_TARGET ? is('The Cushion Keeper', `You kept ${percent(margin)} of money in after spending.`)
    : is('The Balancer', 'Your spending stayed close to, but within, what came in.')

  const used = factors.filter((f) => f.weight > 0)
  return { score: used.reduce((s, f) => s + f.points, 0), factors: used, personality }
}
