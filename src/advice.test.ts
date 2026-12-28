import { readSheet } from 'read-excel-file/node'
import { describe, expect, it } from 'vitest'
import { advise } from './advice'
import { categorise } from './categories'
import { detectMapping, parseRows, type Cell } from './import/parse'

const money = (n: number) => `NGN${n / 100}`

describe('advise', () => {
  it('speaks about money in and spending for the business sample', async () => {
    const rows = (await readSheet('public/samples/business-2026.xlsx')) as Cell[][]
    const list = categorise('business', parseRows(rows, detectMapping(rows)).valid.map((r, id) => ({ ...r, id })), [])
    const found = advise('business', list, money)
    expect(found.find((a) => a.id === 'concentration')).toMatchObject({ title: 'You lean heavily on Customer A', meter: { value: 76 } })
    expect(found.find((a) => a.id === 'rate')).toMatchObject({ meter: { value: 77 } })
    expect(new Set(found.map((a) => a.area))).toEqual(new Set(['Money in', 'Spending']))
  })
  it('says nothing without data', () => {
    expect(advise('personal', [], money)).toEqual([])
  })
})
