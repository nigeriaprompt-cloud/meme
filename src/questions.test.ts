import { describe, expect, it } from 'vitest'
import type { Txn } from './leaks'
import { answer } from './questions'

const money = (n: number) => `N${n}`
const t = (id: number, description: string, amountMinor: number, category: string, direction: 'in' | 'out' = 'out'): Txn =>
  ({ id, date: '2026-03-01', description, amountMinor, category, direction })
const list = [
  t(1, 'salary', 1000, 'Salary', 'in'),
  t(2, 'rent', 300, 'Rent & housing'),
  t(3, 'uber 1', 60, 'Transport'),
  t(4, 'uber 2', 40, 'Transport'),
  t(5, 'to own savings', 200, 'Own transfer'),
]

describe('answer', () => {
  it('uses only spending, and lists what it used', () => {
    const went = answer('went', list, 'March 2026', money)
    expect(went.summary).toContain('N400')
    expect(went.lines).toEqual(['Rent & housing: N300 (75%)', 'Transport: N100 (25%)'])
    expect(went.evidence.map((e) => e.id)).toEqual([2, 3, 4])
  })
  it('answers income, payee and savings', () => {
    expect(answer('came', list, 'x', money).evidence.map((e) => e.id)).toEqual([1])
    expect(answer('payee', list, 'x', money).summary).toContain('rent: N300')
    expect(answer('saved', list, 'x', money).summary).toContain('N200')
    expect(answer('went', [], 'x', money)).toMatchObject({ summary: 'No spending found in x.', evidence: [] })
  })
})
