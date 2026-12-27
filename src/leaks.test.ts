import { readFileSync } from 'node:fs'
import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { categorise } from './categories'
import { detectMapping, parseRows } from './import/parse'
import { findLeaks, type Txn } from './leaks'

const money = (n: number) => `N${n / 100}`
let id = 0
const t = (date: string, description: string, amountMinor: number, category = 'Shopping', direction: 'in' | 'out' = 'out'): Txn =>
  ({ id: ++id, date, description, amountMinor, category, direction })
const kinds = (list: Txn[]) => findLeaks(list, money).map((f) => f.kind)

describe('findLeaks', () => {
  it('finds the known items in the personal sample', () => {
    const rows = Papa.parse<string[]>(readFileSync('public/samples/personal-2026.csv', 'utf8')).data
    const list = categorise('personal', parseRows(rows, detectMapping(rows)).valid.map((r, i) => ({ ...r, id: i })), [])
    const found = findLeaks(list, money)
    expect(found.find((f) => f.kind === 'charges')).toMatchObject({ amountMinor: 63_000 })
    const up = found.filter((f) => f.kind === 'increase')
    expect(up).toHaveLength(1)
    expect(up[0]).toMatchObject({ title: 'Price went up: NETFLIX SUBSCRIPTION', amountMinor: 110_000 })
    expect(found.filter((f) => f.kind === 'frequent').map((f) => f.title)).toEqual(['Frequent: UBER TRIP'])
    expect(found.some((f) => ['duplicate', 'unusual', 'overspent'].includes(f.kind))).toBe(false)
  })
  it('flags same-day repeats and unusually large payments', () => {
    const usual = [1, 2, 3, 4, 5].map((d) => t(`2026-01-0${d}`, `shop ${'abcde'[d - 1]}`, 1000))
    const big = t('2026-01-20', 'laptop', 90_000)
    const twice = [t('2026-01-09', 'pos cafe', 700, 'Eating out'), t('2026-01-09', 'pos cafe', 700, 'Eating out')]
    const found = findLeaks([...usual, big, ...twice], money)
    expect(found.map((f) => f.kind)).toEqual(['duplicate', 'unusual'])
    expect(found[0].amountMinor).toBe(700)
    expect(found[1].evidence).toEqual([big])
  })
  it('needs three monthly payments and ignores own transfers', () => {
    const two = [t('2026-01-01', 'gym', 500), t('2026-02-01', 'gym', 500)]
    expect(kinds(two)).toEqual([])
    expect(kinds([...two, t('2026-03-01', 'gym', 500)])).toEqual(['recurring'])
    expect(kinds([1, 2, 3].map((m) => t(`2026-0${m}-01`, 'to savings', 500, 'Own transfer')))).toEqual([])
  })
  it('reports months that spent more than came in', () => {
    expect(kinds([t('2026-01-01', 'pay', 100, 'Salary', 'in'), t('2026-01-02', 'tv', 500)])).toEqual(['overspent'])
  })
  it('gives advice with an impact only when it can be calculated', () => {
    const plan = [1, 2, 3].map((m) => t(`2026-0${m}-01`, 'netflix', 500, 'Subscriptions'))
    expect(findLeaks(plan, money)[0]).toMatchObject({ impactMinor: 6000 })
    const rent = [1, 2, 3].map((m) => t(`2026-0${m}-01`, 'rent', 500, 'Rent & housing'))
    expect(findLeaks(rent, money)[0]).toMatchObject({ impactMinor: null })
    const fees = [t('2026-01-01', 'sms charge', 50, 'Bank charges'), t('2026-01-02', 'stamp duty', 5000, 'Bank charges')]
    expect(findLeaks(fees, money)[0]).toMatchObject({ amountMinor: 5050, impactMinor: 50 })
  })
})
