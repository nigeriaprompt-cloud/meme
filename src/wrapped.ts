/** The story slides for one year, worked out from calc.ts and health.ts. */
import { byCategory, largest, monthly, totals } from './calc'
import { payeeKey } from './categories'
import type { Mode } from './db'
import { health, isSaving } from './health'
import type { Txn } from './leaks'

export interface Slide {
  id: 'intro' | 'in' | 'out' | 'category' | 'payee' | 'month' | 'saved' | 'health' | 'end'
  label: string
  big: string
  note: string
  emoji: string
  /** What goes on a shared picture while amounts are hidden: no money and no names. */
  safe: { big: string; note: string }
}

const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })

const EMOJI: Record<Slide['id'], string> = {
  intro: '✨', in: '💰', out: '🛍️', category: '🏷️', payee: '🤝', month: '📅', saved: '🐷', health: '❤️', end: '🎉',
}
const HIDDEN = 'Amount kept private.'

/** entries must be one year's transactions. Slides without data are left out. */
export function wrappedSlides(mode: Mode, entries: Txn[], year: number, money: (minor: number) => string): Slide[] {
  if (!entries.length) return []
  const t = totals(entries)
  const months = monthly(entries).filter((m) => m.count > 0)
  const slides: Slide[] = []
  const add = (id: Slide['id'], label: string, big: string, note: string, safe = { big, note }) =>
    slides.push({ id, label, big, note, emoji: EMOJI[id], safe })

  add('intro', 'MEME Wrapped', String(year),
    `${entries.length} transactions across ${months.length} ${months.length === 1 ? 'month' : 'months'}.${months.length < 12 ? ' Not a full year of data.' : ''}`)
  if (t.income) add('in', 'Money that came in', money(t.income), 'Loans, savings withdrawals and own transfers are not counted.',
    { big: 'Money came in', note: HIDDEN })
  if (t.spending) {
    add('out', mode === 'business' ? 'Your expenses' : 'What you spent', money(t.spending),
      t.income ? `That is ${Math.round((t.spending / t.income) * 100)}% of the money that came in.` : 'No income was found to compare with.',
      t.income
        ? { big: `${Math.round((t.spending / t.income) * 100)}%`, note: 'of the money that came in was spent.' }
        : { big: 'Tracked', note: HIDDEN })

    const top = byCategory(entries, 'out')[0]
    add('category', 'Your biggest category', top.category,
      `${money(top.amount)}, or ${Math.round((top.amount / t.spending) * 100)}% of spending.`,
      { big: top.category, note: `${Math.round((top.amount / t.spending) * 100)}% of spending.` })

    const payees = new Map<string, { name: string; amount: number; count: number }>()
    for (const e of largest(entries, 'out', entries.length)) {
      const key = payeeKey(e.description) || e.description
      const p = payees.get(key) ?? { name: e.description, amount: 0, count: 0 }
      payees.set(key, { name: p.name, amount: p.amount + e.amountMinor, count: p.count + 1 })
    }
    const payee = [...payees.values()].sort((a, b) => b.amount - a.amount)[0]
    add('payee', 'You paid this the most money', payee.name,
      `${money(payee.amount)} in ${payee.count} ${payee.count === 1 ? 'payment' : 'payments'}.`,
      { big: `${payee.count} ${payee.count === 1 ? 'payment' : 'payments'}`, note: 'went to my top one. The name stays private.' })

    if (months.length > 1) {
      const busiest = [...months].sort((a, b) => b.spending - a.spending)[0]
      add('month', 'Your biggest spending month', monthName(busiest.month), `${money(busiest.spending)} spent.`,
        { big: monthName(busiest.month), note: HIDDEN })
    }
  }
  const saved = entries.filter(isSaving).reduce((s, e) => s + (e.direction === 'out' ? e.amountMinor : -e.amountMinor), 0)
  if (saved > 0) add('saved', 'You put away', money(saved), 'Moved to savings, after any withdrawals.',
    { big: 'I saved', note: HIDDEN })

  const score = health(mode, entries)
  if (score) add('health', `Health score: ${score.score} out of 100`, score.personality.name, score.personality.reason)

  add('end', 'That was your', String(year), 'See the full report for every figure.')
  return slides
}
