import { expect, it } from 'vitest'
import { milestones, revenue, revenueByMonth } from './growth'

const t = (id: number, date: string, amountMinor: number, category = 'Sales', direction: 'in' | 'out' = 'in') =>
  ({ id, date, amountMinor, category, direction, description: `Transfer from Customer ${id % 2 ? 'Ada' : 'Bola'}` })
const list = [t(1, '2026-01-10', 1_000_000_00), t(2, '2026-02-10', 1_500_000_00), t(3, '2026-03-05', 100_00),
  t(4, '2026-02-01', 9_000_00, 'Loans')]

it('leaves loans out of revenue and does not compare a partial month', () => {
  expect(revenue(list)).toHaveLength(3)
  expect(revenueByMonth(list).map((m) => [m.amount, m.change, m.partial])).toEqual([
    [1_000_000_00, undefined, false], [1_500_000_00, 50, false], [100_00, undefined, true],
  ])
})

it('gives business milestones with an amount-free version for sharing', () => {
  const found = milestones(list, true, 2026, (n) => `N${n / 100}`)
  expect(found.map((m) => m.id)).toEqual(['revenue', 'best', 'growth'])
  expect(found[0].title).toBe('Revenue passed N1000000')
  for (const m of found) expect(`${m.safeTitle} ${m.safeDetail}`).not.toMatch(/N\d/)
})
