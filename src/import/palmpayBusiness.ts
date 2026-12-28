/**
 * PalmPay Business platform reports (Pay ID, In/Out, Currency, Amount, Available Balance,
 * Order No., Session ID). Kept apart from the personal statement: the layouts differ.
 */
import type { SheetResult } from './accounts'
import { asAccount, hasHeadings } from './palmpay'
import type { Cell, ParsedRow } from './parse'

export const looksLikePalmpayBusiness = (sections: { rows: Cell[][] }[]) =>
  sections.some((s) => ['order no', 'pay id', 'session id'].filter((h) => hasHeadings(s.rows, ['in out', h])).length >= 2)

export const applyPalmpayBusiness = (result: SheetResult) => asAccount(result, 'PalmPay Business', 'palmpay-business')

/** A report line often says nothing about why money moved, so the person has to say. */
export function palmpayBusinessCategory(description: string, direction: ParsedRow['direction'], guess: string) {
  if (/^(pay id|order) /i.test(description)) return 'To confirm'
  return direction === 'in' && ['Other', 'Transfers'].includes(guess) ? 'To confirm' : guess
}
