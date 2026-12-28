import type { Mode } from './db'
import { kudaCategory } from './import/kuda'
import { moniepointCategory, settlements } from './import/moniepoint'
import { palmpayCategory } from './import/palmpay'
import { palmpayBusinessCategory } from './import/palmpayBusiness'
import type { ParsedRow } from './import/parse'
import { reconcile } from './reconcile'

const shared = ['Bank charges', 'Cash withdrawal', 'Airtime & data', 'Own transfer', 'Reversed', 'Unmatched', 'To confirm', 'Transfers', 'Other']

export const categories: Record<Mode, string[]> = {
  personal: [
    'Salary', 'Business & freelance', 'Other income', 'Rent & housing', 'Food & groceries', 'Eating out',
    'Transport', 'Bills & utilities', 'Subscriptions', 'Shopping', 'Health', 'Education', 'Family & giving',
    'Savings & investment', ...shared,
  ],
  business: [
    'Sales', 'Other income', 'Stock & supplies', 'Salaries & wages', 'Rent', 'Power & fuel',
    'Transport & logistics', 'Marketing', 'Software & subscriptions', 'Taxes', ...shared,
  ],
}

type Rule = [category: string, pattern: RegExp, only?: 'in' | 'out']

// First match wins, so specific rules come before general ones.
const common: Rule[] = [
  ['Bank charges', /\b(sms (alert|charge)\w*|stamp duty|emtl|electronic money transfer|sms fee|service (charge|fee)|transfer levy|vat on|(bank|nip|transfer|card|atm|account) (charge|fee)s?|maintenance (fee|charge)|card maint\w*|commission on turnover)\b/, 'out'],
  // OPay and similar apps move money between wallet and savings around each payment.
  // Any wording that names the wallet counts, except interest it earns, which is real income.
  ['Own transfer', /^(?!.*\b(interest|bonus|reward|earn\w*)\b).*(\bo ?wealth|\bowallet|\bauto ?save|\bspend (and )?save\b|\bcashbox\b|\bsafebox\b)/],
  ['Own transfer', /\b(own (account|savings|wallet)|to self|self transfer)\b/],
  ['Cash withdrawal', /\b(atm|cash withdrawal|cash wdl)\b/, 'out'],
  ['Airtime & data', /\b(airtime|data (bundle|sub\w*|plan)|vtu|mtn|glo|airtel|9mobile|spectranet)\b/, 'out'],
]

const byMode: Record<Mode, Rule[]> = {
  personal: [
    ['Salary', /\b(salary|salaries|payroll|wages|allowee)\b/, 'in'],
    ['Business & freelance', /\b(invoice|freelance|upwork|fiverr|sales)\b/, 'in'],
    ['Other income', /\b(interest|dividend|refund|reversal|cashback)\b/, 'in'],
    ['Savings & investment', /\b(piggyvest|cowrywise|risevest|bamboo|investment|savings|treasury|mutual fund)\b/],
    ['Rent & housing', /\b(rent|landlord|caution fee|estate dues)\b/, 'out'],
    ['Subscriptions', /\b(netflix|spotify|showmax|dstv|gotv|startimes|prime video|youtube|apple com|icloud|google one|subscription)\b/, 'out'],
    ['Bills & utilities', /\b(ikedc|ekedc|aedc|phed|eedc|ibedc|phcn|electricity|prepaid meter|water bill|lawma|waste)\b/, 'out'],
    ['Transport', /\b(uber|bolt|indrive|fuel|petrol|filling station|total ?energies|nnpc|transport|flight|air peace)\b/, 'out'],
    ['Food & groceries', /\b(shoprite|spar|supermarket|grocer\w*|market|foodstuff|ebeano|justrite)\b/, 'out'],
    ['Eating out', /\b(chicken republic|kfc|domino\w*|pizza|restaurant|eatery|cafe|chowdeck|glovo|kilimanjaro)\b/, 'out'],
    ['Health', /\b(pharmacy|pharm|hospital|clinic|medical|lab|hmo)\b/, 'out'],
    ['Education', /\b(school|tuition|university|course|udemy|coursera|waec|jamb)\b/, 'out'],
    ['Shopping', /\b(jumia|konga|amazon|temu|shein|boutique|store|mall)\b/, 'out'],
    ['Family & giving', /\b(mum|mom|dad|family|gift|tithe|offering|church|mosque|donation)\b/, 'out'],
  ],
  business: [
    ['Sales', /\b(sales?|customer|invoice|pos settlement|paystack|flutterwave|moniepoint settlement)\b/, 'in'],
    ['Other income', /\b(interest|refund|reversal|grant)\b/, 'in'],
    ['Salaries & wages', /\b(salary|salaries|payroll|wages|staff)\b/, 'out'],
    ['Stock & supplies', /\b(supplier|stock|inventory|purchase|wholesale|raw materials?)\b/, 'out'],
    ['Rent', /\b(rent|landlord)\b/, 'out'],
    ['Power & fuel', /\b(diesel|petrol|fuel|generator|ikedc|ekedc|aedc|phed|eedc|ibedc|phcn|electricity)\b/, 'out'],
    ['Transport & logistics', /\b(logistics|delivery|dispatch|haulage|transport|uber|bolt|gig logistics)\b/, 'out'],
    ['Marketing', /\b(advert\w*|facebook|meta ads|instagram|google ads|marketing|flyers?|printing)\b/, 'out'],
    ['Software & subscriptions', /\b(software|subscription|hosting|domain|zoom|google workspace|microsoft)\b/, 'out'],
    ['Taxes', /\b(tax|firs|lirs|vat remit\w*|paye|levy)\b/, 'out'],
  ],
}

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function autoCategory(mode: Mode, description: string, direction: ParsedRow['direction']): string {
  const d = words(description)
  const hit = [...common, ...byMode[mode]].find(([, re, only]) => (!only || only === direction) && re.test(d))
  if (hit) return hit[0]
  return /\b(trf|transfer|nip|trsf)\b/.test(d) ? 'Transfers' : 'Other'
}

const months = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*$/

/** Identifies "the same payee" by dropping reference numbers and month names. Empty if nothing is left. */
export const payeeKey = (description: string) =>
  // A line named only by an ID keeps it, or every such line would count as the same payee.
  /^(pay id|order) /i.test(description) ? words(description)
    : words(description).split(' ').filter((w) => !/\d/.test(w) && !months.test(w)).join(' ')

export interface UserRule {
  match: string
  direction: ParsedRow['direction']
  category: string
}

/** The shared guess, refined by the bank the line came from. */
function bankCategory(mode: Mode, r: ParsedRow) {
  const guess = autoCategory(mode, r.description, r.direction)
  if (r.bank === 'palmpay') return palmpayCategory(r.description, r.direction, guess)
  if (r.bank === 'kuda') return kudaCategory(r.description, r.direction, guess)
  if (r.bank === 'moniepoint') return moniepointCategory(mode, r, guess)
  return r.bank === 'palmpay-business' ? palmpayBusinessCategory(r.description, r.direction, guess) : guess
}

const RETIRED = ['Loans']

/** A choice on one transaction beats a remembered rule, which beats the automatic guess. */
export function categorise<T extends ParsedRow & { category?: string }>(mode: Mode, entries: T[], saved: UserRule[]) {
  const gone = (category?: string) => category !== undefined && RETIRED.includes(category)
  const rows = entries.map((r) => (gone(r.category) ? { ...r, category: undefined } : r))
  const rules = saved.filter((r) => !gone(r.category))
  const remembered = new Map(rules.map((r) => [`${r.direction}|${r.match}`, r.category]))
  const chosen = rows.map((r) => r.category !== undefined || remembered.has(`${r.direction}|${payeeKey(r.description)}`))
  const guessed = rows.map((r) => ({
    ...r,
    category: r.category ?? remembered.get(`${r.direction}|${payeeKey(r.description)}`)
      ?? bankCategory(mode, r),
  }))
  return reconcile(settlements(cancelReversals(rows, guessed), chosen), chosen)
}

const REVERSAL = /\b(reversal|reversed|rvsl)\b/i
const REVERSAL_DAYS = 3

/**
 * A failed payment shows as money out and then the same money back. When a line says it is a
 * reversal and an equal debit came shortly before, neither is income or spending.
 * Choices the user made are kept.
 */
function cancelReversals<T extends ParsedRow & { category: string }>(original: { category?: string }[], rows: T[]) {
  const used = new Set<number>()
  const at = (r: ParsedRow) => `${r.date} ${r.time ?? ''}`
  rows.forEach((back, i) => {
    if (original[i].category) return
    const refund = (back.bank === 'palmpay' || back.bank === 'kuda') && /refund/i.test(back.description)
    // Moniepoint names the type separately, and a terminal reversal is money going back out.
    const returned = back.bank === 'moniepoint' && /refund|revers/i.test(`${back.kind ?? ''} ${back.description}`)
    if (!back.relatedRef && !returned && !(back.direction === 'in' && (REVERSAL.test(back.description) || refund))) return
    let match = -1
    rows.forEach((paid, j) => {
      if (j === i || used.has(j) || original[j].category || paid.direction === back.direction || paid.amountMinor !== back.amountMinor) return
      // A refund that names its order needs no other evidence.
      if (back.relatedRef) {
        if (paid.ref === back.relatedRef) match = j
        return
      }
      const age = (Date.parse(back.date) - Date.parse(paid.date)) / 86_400_000
      if (age < 0 || age > REVERSAL_DAYS || (back.time && paid.time && at(paid) > at(back))) return
      if (match < 0 || at(paid) > at(rows[match])) match = j
    })
    if (match < 0) return
    used.add(i)
    used.add(match)
    rows[match] = { ...rows[match], category: 'Reversed' }
    rows[i] = { ...back, category: 'Reversed' }
  })
  return rows
}
