import { expect, it } from 'vitest'
import { formatDate, formatMonth } from './dates'

it('shows month names', () => {
  expect(formatDate('2026-08-03')).toBe('3 August 2026')
  expect(formatMonth('2026-12')).toBe('December 2026')
})
