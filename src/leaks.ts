/**
 * Rule-based detection of money leaks and unusual payments. Every finding lists the
 * transactions it came from. Thresholds are named below so they can be tuned.
 */
import { isSpending, monthly, type Entry } from './calc'
import { payeeKey } from './categories'

export type Txn = Entry & { id: number; description: string }

export interface Finding {
  id: string
  kind: 'charges' | 'recurring' | 'increase' | 'duplicate' | 'unusual' | 'frequent' | 'overspent'
  title: string
  detail: string
  amountMinor: number
  evidence: Txn[]
}

const MIN_REPEATS = 3 // payments needed to call something monthly
const MONTHLY_GAP = [25, 35] // days
const STEADY_CHANGE = 0.25 // month to month change still counted as the same bill
const MIN_INCREASE = 0.05
const UNUSUAL_TIMES = 3 // times the usual amount in its category
const UNUSUAL_HISTORY = 5 // payments needed to know what is usual
const FREQUENT_PER_MONTH = 2
const FREQUENT_MIN = 6

const sum = (list: Txn[]) => list.reduce((t, e) => t + e.amountMinor, 0)
const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000

function groupBy(list: Txn[], key: (e: Txn) => string) {
  const map = new Map<string, Txn[]>()
  for (const e of list) {
    const k = key(e)
    if (!k) continue
    const group = map.get(k)
    if (group) group.push(e)
    else map.set(k, [e])
  }
  return [...map.values()]
}

function isMonthly(list: Txn[]) {
  if (list.length < MIN_REPEATS) return false
  const pairs = list.slice(1).map((e, i) => [list[i], e])
  const gap = median(pairs.map(([a, b]) => days(a.date, b.date)))
  const steady = pairs.filter(([a, b]) => Math.abs(b.amountMinor / a.amountMinor - 1) <= STEADY_CHANGE).length
  return gap >= MONTHLY_GAP[0] && gap <= MONTHLY_GAP[1] && steady / pairs.length >= 0.8
}

/** The old and new price if the latest payments settled at a higher amount. */
function priceStep(list: Txn[]) {
  const amounts = list.map((e) => e.amountMinor)
  const now = amounts[amounts.length - 1]
  let start = amounts.length - 1
  while (start > 0 && amounts[start - 1] === now) start--
  const before = amounts[start - 1]
  const settled = amounts.length - start >= 2 && amounts[start - 2] === before
  return start >= 2 && settled && now >= before * (1 + MIN_INCREASE) ? { before, now, since: list[start].date } : null
}

export function findLeaks(entries: Txn[], money: (minor: number) => string): Finding[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  const spending = sorted.filter(isSpending)
  const found: Finding[] = []
  const add = (kind: Finding['kind'], title: string, detail: string, amountMinor: number, evidence: Txn[]) =>
    found.push({ id: `${kind}-${evidence[0].id}`, kind, title, detail, amountMinor, evidence })

  const charges = spending.filter((e) => e.category === 'Bank charges')
  if (charges.length) {
    add('charges', 'Bank charges', `${charges.length} charges totalling ${money(sum(charges))}.`, sum(charges), charges)
  }

  for (const list of groupBy(spending, (e) => `${e.date}|${e.amountMinor}|${payeeKey(e.description)}`)) {
    if (list.length < 2 || list[0].category === 'Bank charges') continue
    add('duplicate', `Possible double charge: ${list[0].description}`,
      `${list.length} payments of ${money(list[0].amountMinor)} on ${list[0].date}. They may be real separate purchases.`,
      sum(list) - list[0].amountMinor, list)
  }

  const recurring = new Set<number>()
  const payees = groupBy(spending.filter((e) => e.category !== 'Bank charges'), (e) => payeeKey(e.description))
  const monthsWithData = new Set(sorted.map((e) => e.date.slice(0, 7))).size
  for (const list of payees) {
    const last = list[list.length - 1]
    if (isMonthly(list)) {
      list.forEach((e) => recurring.add(e.id))
      add('recurring', `Monthly: ${last.description}`,
        `${list.length} payments totalling ${money(sum(list))}. The latest was ${money(last.amountMinor)} on ${last.date}.`,
        sum(list), list)
      const step = priceStep(list)
      if (step) {
        add('increase', `Price went up: ${last.description}`,
          `From ${money(step.before)} to ${money(step.now)} since ${step.since}, ${money(step.now - step.before)} more each time.`,
          step.now - step.before, list)
      }
    } else if (list.length >= FREQUENT_MIN && list.length / monthsWithData >= FREQUENT_PER_MONTH) {
      add('frequent', `Frequent: ${last.description}`,
        `${list.length} payments totalling ${money(sum(list))}, about ${money(Math.round(sum(list) / list.length))} each.`,
        sum(list), list)
    }
  }

  for (const list of groupBy(spending, (e) => e.category)) {
    if (list.length < UNUSUAL_HISTORY) continue
    const usual = median(list.map((e) => e.amountMinor))
    for (const e of list) {
      if (e.amountMinor < usual * UNUSUAL_TIMES || recurring.has(e.id)) continue
      add('unusual', `Unusually large: ${e.description}`,
        `${money(e.amountMinor)} on ${e.date}. A typical ${e.category} payment is ${money(Math.round(usual))}.`,
        e.amountMinor, [e])
    }
  }

  for (const m of monthly(sorted)) {
    if (m.income === 0 || m.surplus >= 0) continue
    const rows = spending.filter((e) => e.date.startsWith(m.month))
    add('overspent', `Spent more than came in: ${m.month}`,
      `Spending was ${money(m.spending)} and money in was ${money(m.income)}, a gap of ${money(-m.surplus)}.`,
      -m.surplus, [...rows].sort((a, b) => b.amountMinor - a.amountMinor))
  }

  // Most actionable kinds first, then by size.
  const order: Finding['kind'][] = ['duplicate', 'increase', 'unusual', 'overspent', 'charges', 'frequent', 'recurring']
  return found.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.amountMinor - a.amountMinor)
}
