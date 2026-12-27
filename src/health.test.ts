import { describe, expect, it } from 'vitest'
import { health, type HealthEntry } from './health'

const t = (month: number, direction: 'in' | 'out', amountMinor: number, category: string, description = ''): HealthEntry =>
  ({ date: `2026-0${month}-01`, direction, amountMinor, category, description })
const year = (spend: number, extra: HealthEntry[] = []) =>
  [1, 2, 3].flatMap((m) => [t(m, 'in', 1000, 'Salary'), t(m, 'out', spend, 'Rent & housing')]).concat(extra)

describe('health', () => {
  it('needs three months and money in', () => {
    expect(health('personal', year(500).slice(0, 4))).toBeNull()
    expect(health('personal', [1, 2, 3].map((m) => t(m, 'out', 1, 'Other')))).toBeNull()
  })
  it('adds up the factors', () => {
    const saving = [1, 2, 3].map((m) => t(m, 'out', 100, 'Own transfer', 'to own savings'))
    expect(health('personal', year(500, saving))).toMatchObject({ score: 100, personality: { name: 'The Builder' } })
    expect(health('personal', year(1500))).toMatchObject({ score: 20, personality: { name: 'The Stretcher' } })
    expect(health('business', year(500))).toMatchObject({ score: 100, personality: { name: 'The Profit Keeper' } })
  })
})
