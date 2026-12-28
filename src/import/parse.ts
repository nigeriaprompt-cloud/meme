export type Cell = string | number | boolean | Date | null | undefined
export type DateOrder = 'dmy' | 'mdy'
export type AmountMode = 'split' | 'signed' | 'typed'

export interface Mapping {
  headerRow: number
  mode: AmountMode
  dateOrder: DateOrder
  date: number
  description: number
  debit: number
  credit: number
  amount: number
  type: number
  balance: number
}

export interface ParsedRow {
  date: string // YYYY-MM-DD
  time?: string // HH:MM, when the statement has it
  description: string
  amountMinor: number
  direction: 'in' | 'out'
  balanceMinor?: number
  account?: string // the statement's own name for the account, e.g. "Savings Account"
  ref?: string // transaction reference
  bank?: 'opay' | 'palmpay' | 'palmpay-business' | 'moniepoint' | 'kuda' // set by a bank's own adapter
  relatedRef?: string // the order a refund or reversal refers to
  sessionId?: string
  payId?: string
  currency?: string
  terminalId?: string
  party?: string // the other person or business, when in its own column
  kind?: string // the statement's own transaction type
  feeMinor?: number // a fee column on the same line
  report?: 'standard' | 'extended' | 'summary' | 'terminal'
  owner?: string // account holder, when the statement names one
}

export interface Skipped {
  line: number
  reason: string
}

const text = (c: Cell) => (c == null ? '' : String(c)).trim()
const norm = (c: Cell) => text(c).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z]+/g, ' ').replace(/\b(ngn|naira)\b/g, '').trim()

const names = {
  date: ['date', 'transaction date', 'trans date', 'tran date', 'txn date', 'date time', 'trans time', 'transaction time', 'posting date', 'posted date', 'value date', 'transaction date time', 'created time', 'time'],
  description: ['description', 'narration', 'details', 'transaction details', 'transaction detail', 'transaction description', 'transaction remarks', 'narrative', 'particulars', 'remarks', 'memo', 'payee'],
  debit: ['debit', 'debits', 'debit amount', 'withdrawal', 'withdrawals', 'money out', 'paid out', 'expense', 'amount out', 'debit amt', 'dr amount', 'outflow', 'pay out'],
  credit: ['credit', 'credits', 'credit amount', 'deposit', 'deposits', 'lodgement', 'money in', 'paid in', 'income', 'amount in', 'credit amt', 'cr amount', 'inflow', 'pay in', 'lodgements', 'lodgments'],
  amount: ['amount', 'transaction amount', 'value'],
  type: ['in out', 'type', 'transaction type', 'dr cr', 'cr dr', 'debit credit'],
  balance: ['balance', 'running balance', 'balance after', 'closing balance', 'available balance'],
}

type Field = keyof typeof names

// Extra details some statements carry, kept with the row as evidence.
const extras = {
  sessionId: ['session id'],
  payId: ['pay id'],
  party: ['to from'],
  terminalId: ['terminal id', 'terminal serial', 'terminal serial number'],
  kind: ['transaction type', 'type'],
  currency: ['currency'],
  relatedRef: ['related order no', 'original order no', 'refund order no', 'related reference', 'original transaction id', 'refund reference'],
}
const STATUS = ['status', 'transaction status', 'order status']
// Balance and total lines inside a table are not money moving.
const SUMMARY = /^\W*((opening|closing) balance|balance (brought|carried) forward|(grand )?totals?\W*$)/i
const NOT_COMPLETED = /^(failed|fail|declined|pending|cancell?ed|unsuccessful|processing)$/

// Earlier names win, so "Transaction Date" is preferred over "Value Date".
function findColumn(header: Cell[], field: Field) {
  const cells = header.map(norm)
  for (const name of names[field]) {
    const i = cells.indexOf(name)
    if (i >= 0) return i
  }
  return -1
}

export function findHeaderRow(rows: Cell[][]) {
  let best = 0
  let bestScore = 0
  // Some statements put a long summary above the table.
  rows.slice(0, 60).forEach((row, i) => {
    const score = (Object.keys(names) as Field[]).filter((f) => findColumn(row, f) >= 0).length
    if (score > bestScore) [best, bestScore] = [i, score]
  })
  return best
}

export function detectDateOrder(values: Cell[]): DateOrder {
  for (const v of values) {
    const m = text(v).match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/)
    if (m && +m[1] > 12) return 'dmy'
    if (m && +m[2] > 12) return 'mdy'
  }
  return 'dmy'
}

const DIRECTION = /^(dr|cr|debit|credit|withdrawal|deposit|expense|income|in|out|money in|money out)$/

export function detectMapping(rows: Cell[][], headerRow = findHeaderRow(rows)): Mapping {
  const header = rows[headerRow] ?? []
  const col = (f: Field) => findColumn(header, f)
  const debit = col('debit')
  const credit = col('credit')
  const date = col('date')
  // A "Type" column only gives the direction if it actually says debit or credit.
  const typeColumn = col('type')
  const says = rows.slice(headerRow + 1, headerRow + 30).map((r) => norm(r[typeColumn])).filter(Boolean)
  const type = !says.length || says.some((v) => DIRECTION.test(v)) ? typeColumn : -1
  return {
    headerRow,
    mode: debit >= 0 && credit >= 0 ? 'split' : type >= 0 ? 'typed' : 'signed',
    dateOrder: detectDateOrder(rows.slice(headerRow + 1).map((r) => r[date])),
    date,
    // A business report may have no narration column; its type or ID then names the line.
    description: col('description') >= 0 ? col('description')
      : ['order no', 'pay id', 'terminal id', 'rrn'].some((h) => header.map(norm).includes(h))
        ? ['transaction type', 'pay id', 'order no'].map((h) => header.map(norm).indexOf(h)).find((i) => i >= 0)!
        : -1,
    debit,
    credit,
    amount: col('amount'),
    type: typeColumn,
    balance: col('balance'),
  }
}

const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function iso(y: number, m: number, d: number) {
  if (y < 100) y += 2000
  const date = new Date(Date.UTC(y, m - 1, d))
  const real = y >= 1990 && y <= 2100 && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
  return real ? date.toISOString().slice(0, 10) : null
}

export function parseDate(c: Cell, order: DateOrder): string | null {
  if (c instanceof Date) return isNaN(+c) ? null : iso(c.getUTCFullYear(), c.getUTCMonth() + 1, c.getUTCDate())
  // A date cell saved without date formatting is Excel's day number.
  if (typeof c === 'number') {
    return c > 30_000 && c < 60_000 ? new Date(Math.round((c - 25_569) * 86_400_000)).toISOString().slice(0, 10) : null
  }
  const s = text(c).replace(/^(\d{1,2})(st|nd|rd|th)\b/i, '$1')
  let m = s.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})(?:$|[ T])/)
  if (m) return iso(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:$|[ T])/)
  if (m) return order === 'dmy' ? iso(+m[3], +m[2], +m[1]) : iso(+m[3], +m[1], +m[2])
  m = s.match(/^(\d{1,2})[ -]([a-z]{3,9})[ ,-]+(\d{4}|\d{2})(?:$|[ T])/i)
  if (m) {
    const month = months.indexOf(m[2].slice(0, 3).toLowerCase()) + 1
    return month ? iso(+m[3], month, +m[1]) : null
  }
  m = s.match(/^([a-z]{3,9})\.? (\d{1,2}),? (\d{4})(?:$|[ T,])/i)
  if (m) {
    const month = months.indexOf(m[1].slice(0, 3).toLowerCase()) + 1
    return month ? iso(+m[3], month, +m[2]) : null
  }
  return null
}

/** The time of day in a cell, as 24-hour HH:MM. Exactly midnight on a date object means no time. */
export function parseTime(c: Cell): string | undefined {
  if (c instanceof Date) {
    const t = isNaN(+c) ? '' : c.toISOString().slice(11, 16)
    return t && t !== '00:00' ? t : undefined
  }
  const m = text(c).match(/(?:^|[ T])(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*([ap])?\.?(?:m\.?)?(?:$|[ Z+])/i)
  if (!m) return undefined
  let hour = Number(m[1])
  if (m[3]) hour = (hour % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0)
  return hour < 24 && Number(m[2]) < 60 ? `${String(hour).padStart(2, '0')}:${m[2]}` : undefined
}

/** Returns minor units (kobo, cents); negative for debits. null if not a number. */
export function parseAmount(c: Cell): number | null {
  if (typeof c === 'number') return Number.isFinite(c) ? Math.round(c * 100) : null
  let s = text(c).toUpperCase().replace(/NGN|USD|GBP|EUR|GHS|KES|ZAR|KSH|GH₵|[₦$£€,\s]/g, '')
    .replace(/^([+-]?)N(?=[\d.])/, '$1') // "N5,000" is how some banks write naira
    .replace(/^\+/, '')
  let sign = 1
  const suffix = s.match(/(DR|CR)$/)
  if (suffix) {
    sign = suffix[1] === 'DR' ? -1 : 1
    s = s.slice(0, -2)
  }
  if (/^\(.*\)$/.test(s)) {
    sign = -1
    s = s.slice(1, -1)
  }
  if (s.startsWith('-') || s.endsWith('-')) {
    sign = -1
    s = s.replace(/^-|-$/, '')
  }
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) return null
  return sign * Math.round(Number(s) * 100)
}

export function mappingError(m: Mapping): string | null {
  if (m.date < 0) return 'Choose the date column.'
  if (m.description < 0) return 'Choose the description column.'
  if (m.mode === 'split' && (m.debit < 0 || m.credit < 0)) return 'Choose both the money out and money in columns.'
  if (m.mode !== 'split' && m.amount < 0) return 'Choose the amount column.'
  if (m.mode === 'typed' && m.type < 0) return 'Choose the type column.'
  return null
}

export function parseRows(rows: Cell[][], m: Mapping) {
  const headings = (rows[m.headerRow] ?? []).map(norm)
  const refColumn = headings.findIndex((h) => ['transaction reference', 'reference', 'transaction ref', 'transaction id', 'order no', 'rrn', 'retrieval reference number'].includes(h))
  const feeColumn = headings.findIndex((h) => ['fee', 'transaction fee', 'charge', 'charges'].includes(h))
  const statusColumn = headings.findIndex((h) => STATUS.includes(h))
  const extraColumns = Object.entries(extras).map(([field, known]) => [field, headings.findIndex((h) => known.includes(h))] as const)
  const label = headings[m.description] === 'pay id' ? 'Pay ID ' : headings[m.description] === 'order no' ? 'Order ' : ''
  const valid: ParsedRow[] = []
  const skipped: Skipped[] = []
  const timeColumn = (rows[m.headerRow] ?? []).map(norm).indexOf('time')
  rows.forEach((row, i) => {
    if (i <= m.headerRow || row.every((c) => text(c) === '')) return
    const skip = (reason: string) => skipped.push({ line: i + 1, reason })
    const date = parseDate(row[m.date], m.dateOrder)
    if (!date) return skip('No readable date')
    if (SUMMARY.test(text(row[m.description]))) return skip('Total or balance line, not a transaction')
    // Money did not move on these.
    if (statusColumn >= 0 && NOT_COMPLETED.test(norm(row[statusColumn]))) return skip('Failed or pending transaction')

    let signed: number
    if (m.mode === 'split') {
      const read = (c: Cell) => (['', '-', '--', '—', '–', 'N/A'].includes(text(c)) ? 0 : parseAmount(c))
      const out = read(row[m.debit])
      const into = read(row[m.credit])
      if (out === null || into === null) return skip('Amount is not a number')
      if (out !== 0 && into !== 0) return skip('Has both money out and money in')
      signed = into !== 0 ? Math.abs(into) : -Math.abs(out)
    } else {
      const amount = parseAmount(row[m.amount])
      if (amount === null) return skip('Amount is missing or not a number')
      signed = amount
      if (m.mode === 'typed') {
        const type = norm(row[m.type])
        if (/^(dr|debit|withdrawal|expense|out|money out)$/.test(type)) signed = -Math.abs(amount)
        else if (/^(cr|credit|deposit|income|in|money in)$/.test(type)) signed = Math.abs(amount)
        else return skip('Type is not debit or credit')
      }
    }
    if (signed === 0) return skip('Amount is zero or empty')

    const balance = m.balance >= 0 ? parseAmount(row[m.balance]) : null
    const time = parseTime(row[m.date]) ?? (timeColumn >= 0 ? parseTime(row[timeColumn]) : undefined)
    valid.push({
      date,
      ...(time ? { time } : {}),
      description: text(row[m.description]) ? label + text(row[m.description]) : '(no description)',
      amountMinor: Math.abs(signed),
      direction: signed > 0 ? 'in' : 'out',
      ...(balance === null ? {} : { balanceMinor: balance }),
      ...(refColumn >= 0 && text(row[refColumn]) ? { ref: text(row[refColumn]) } : {}),
      ...(feeColumn >= 0 && parseAmount(row[feeColumn]) ? { feeMinor: Math.abs(parseAmount(row[feeColumn])!) } : {}),
      ...Object.fromEntries(extraColumns.filter(([, c]) => c >= 0 && text(row[c])).map(([field, c]) => [field, text(row[c])])),
    })
  })
  return { valid, skipped }
}
