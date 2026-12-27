import { describe, expect, it } from 'vitest'
import { simulate } from './whatif'

const t = (month: number, direction: 'in' | 'out', amountMinor: number, category: string) =>
  ({ date: `2026-0${month}-01`, direction, amountMinor, category })

describe('simulate', () => {
  const list = [t(1, 'in', 1000, 'Salary'), t(1, 'out', 300, 'Shopping'), t(2, 'in', 1000, 'Salary'), t(2, 'out', 500, 'Shopping'), t(2, 'out', 100, 'Own transfer')]
  it('uses monthly averages and ignores transfers', () => {
    expect(simulate(list, { Shopping: 50 })).toMatchObject({ months: 2, monthlySaving: 200, yearlySaving: 2400, leftNow: 600, leftThen: 800 })
    expect(simulate(list, {}).categories.map((c) => c.category)).toEqual(['Shopping'])
  })
  it('keeps cuts between 0 and 100', () => expect(simulate(list, { Shopping: 500 }).monthlySaving).toBe(400))
})
