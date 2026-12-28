import { describe, expect, it } from 'vitest'
import type { Txn } from './leaks'
import { wrappedSlides } from './wrapped'

const t = (id: number, description: string, amountMinor: number, category: string, direction: 'in' | 'out' = 'out'): Txn =>
  ({ id, date: '2026-03-01', description, amountMinor, category, direction })
const slides = (list: Txn[]) => wrappedSlides('personal', list, 2026, (n) => `N${n}`)

describe('wrappedSlides', () => {
  it('uses the real figures and skips slides without data', () => {
    const got = slides([t(1, 'pay', 1000, 'Salary', 'in'), t(2, 'rent', 300, 'Rent & housing'), t(3, 'uber', 100, 'Transport')])
    expect(got.map((s) => s.id)).toEqual(['intro', 'in', 'out', 'category', 'payee', 'end'])
    expect(got[2]).toMatchObject({ big: 'N400', note: 'That is 40% of the money that came in.' })
    expect(got[3].big).toBe('Rent & housing')
  })
  it('keeps money and names off the shared picture', () => {
    const got = slides([t(1, 'pay', 1000, 'Salary', 'in'), t(2, 'Ada Obi', 300, 'Transfers'), t(3, 'uber', 100, 'Transport')])
    expect(got.every((s) => !/N\d|Ada Obi/.test(`${s.label} ${s.safe.big} ${s.safe.note}`))).toBe(true)
    expect(got.find((s) => s.id === 'out')!.safe.big).toBe('40%')
  })
  it('has nothing to show for no data', () => expect(slides([])).toEqual([]))
})
