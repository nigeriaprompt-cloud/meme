import { readSheet } from 'read-excel-file/node'
import { describe, expect, it } from 'vitest'
import { categorise } from './categories'
import { detectMapping, parseRows, type Cell } from './import/parse'
import { milestones } from './milestones'
import { revenueByMonth, topCustomers } from './revenue'

const load = async () => {
  const rows = (await readSheet('public/samples/business-2026.xlsx')) as Cell[][]
  return categorise('business', parseRows(rows, detectMapping(rows)).valid.map((r, id) => ({ ...r, id })), [])
}

describe('business revenue', () => {
  it('tracks growth month by month', async () => {
    const months = revenueByMonth(await load())
    expect(months).toHaveLength(12)
    expect(months[0]).toMatchObject({ month: '2026-01', amount: 560_000_00, change: undefined })
    expect(months[1].change).toBeCloseTo(1.79, 1)
  })
  it('ranks who sends the most', async () => {
    const [a, b] = topCustomers(await load())
    expect(a).toMatchObject({ name: 'Customer A', total: 5_580_000_00, times: 12 })
    expect(b).toMatchObject({ name: 'Customer B', total: 1_800_000_00, times: 12 })
  })
})

describe('milestones', () => {
  it('keeps amounts out of the shareable headline', async () => {
    const list = milestones('business', await load(), (n) => `NGN${n / 100}`)
    expect(list.map((m) => m.id)).toEqual(['total', 'best', 'growth', 'loyal', 'records'])
    expect(list.every((m) => !`${m.title} ${m.headline}`.includes('NGN'))).toBe(true)
    expect(list[0].amount).toContain('NGN5000000')
  })
  it('has none without data', () => {
    expect(milestones('personal', [], String)).toEqual([])
  })
})
