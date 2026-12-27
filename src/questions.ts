/** Quick questions answered by code. Every answer lists the transactions it was worked out from. */
import { byCategory, largest, totals } from './calc'
import { payeeKey } from './categories'
import { isSaving } from './health'
import type { Txn } from './leaks'

export const questions = [
  { id: 'went', label: 'Where did my money go?' },
  { id: 'came', label: 'What money came in?' },
  { id: 'biggest', label: 'What were my biggest payments?' },
  { id: 'payee', label: 'Who did I pay the most?' },
  { id: 'saved', label: 'How much did I save?' },
] as const

export type QuestionId = (typeof questions)[number]['id']

export interface Answer {
  summary: string
  lines: string[]
  evidence: Txn[]
}

const sum = (list: Txn[]) => list.reduce((t, e) => t + e.amountMinor, 0)
const count = (n: number) => `${n} ${n === 1 ? 'transaction' : 'transactions'}`
const bySize = (list: Txn[]) => [...list].sort((a, b) => b.amountMinor - a.amountMinor || a.date.localeCompare(b.date))

/** entries must already be limited to the period asked about; period is its name, e.g. "March 2026". */
export function answer(id: QuestionId, entries: Txn[], period: string, money: (minor: number) => string): Answer {
  const t = totals(entries)
  const spent = largest(entries, 'out', entries.length)
  const nothing = (what: string): Answer => ({ summary: `No ${what} found in ${period}.`, lines: [], evidence: [] })

  if (id === 'went') {
    if (!spent.length) return nothing('spending')
    return {
      summary: `You spent ${money(t.spending)} in ${period}. Savings, loan repayments and own transfers are not counted.`,
      lines: byCategory(entries, 'out').map((c) => `${c.category}: ${money(c.amount)} (${Math.round((c.amount / t.spending) * 100)}%)`),
      evidence: spent,
    }
  }
  if (id === 'came') {
    const income = largest(entries, 'in', entries.length)
    if (!income.length) return nothing('income')
    return {
      summary: `${money(t.income)} came in during ${period}. Loans, savings withdrawals and own transfers are not counted.`,
      lines: byCategory(entries, 'in').map((c) => `${c.category}: ${money(c.amount)}`),
      evidence: income,
    }
  }
  if (id === 'biggest') {
    if (!spent.length) return nothing('spending')
    const top = spent.slice(0, 5)
    return {
      summary: `Your ${top.length} biggest payments in ${period} add up to ${money(sum(top))}.`,
      lines: [],
      evidence: top,
    }
  }
  if (id === 'payee') {
    const groups = new Map<string, Txn[]>()
    for (const e of spent) {
      const key = payeeKey(e.description) || e.description
      groups.set(key, [...(groups.get(key) ?? []), e])
    }
    const ranked = [...groups.values()].sort((a, b) => sum(b) - sum(a))
    if (!ranked.length) return nothing('spending')
    return {
      summary: `The most went to ${ranked[0][0].description}: ${money(sum(ranked[0]))} in ${count(ranked[0].length)} in ${period}.`,
      lines: ranked.slice(1, 5).map((g) => `${g[0].description}: ${money(sum(g))}`),
      evidence: ranked[0],
    }
  }
  const moves = entries.filter(isSaving)
  if (!moves.length) return nothing('savings transfers')
  const net = sum(moves.filter((e) => e.direction === 'out')) - sum(moves.filter((e) => e.direction === 'in'))
  return {
    summary: net >= 0
      ? `You saved ${money(net)} in ${period}, after taking out any withdrawals.`
      : `You withdrew ${money(-net)} more than you saved in ${period}.`,
    lines: [],
    evidence: bySize(moves),
  }
}
