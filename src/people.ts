/**
 * Who money goes to and comes from, when transactions happen, and what charges cost.
 * Internal wallet moves (OPay OWealth, auto-save) are "Own transfer" and left out.
 */
import type { Entry } from './calc'

export type Activity = Entry & { id: number; description: string; time?: string }

const POSSIBLE_CHARGE_MAX = 100_00 // ₦100
const NOT_PEOPLE = new Set(['Unmatched', 'To confirm', 'Own transfer', 'Reversed', 'Bank charges', 'Cash withdrawal', 'Airtime & data'])

const sum = (list: Activity[]) => list.reduce((t, e) => t + e.amountMinor, 0)
const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}
// Tiny unnamed debits are probably charges, not someone you paid.
const unclear = (e: Activity) => e.direction === 'out' && e.category === 'Other' && e.amountMinor <= POSSIBLE_CHARGE_MAX
const paidSomeone = (e: Activity) => !NOT_PEOPLE.has(e.category) && !unclear(e)
const byDate = (a: Activity, b: Activity) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '') || a.id - b.id

function group<T>(list: T[], key: (item: T) => string) {
  const map = new Map<string, T[]>()
  for (const item of list) {
    const k = key(item)
    const found = map.get(k)
    if (found) found.push(item)
    else map.set(k, [item])
  }
  return map
}

/** The name in "Transfer to NAME | Bank | 0123"; otherwise the description without reference numbers. */
export function counterparty(description: string) {
  const named = description.match(/\b(?:transfer|trf|trsf|payment|sent|send|received|money)\s+(?:to|from)\s+(.+)/i)
  const text = (named ? named[1] : description).split(/[|/\\,;:(]| - /)[0]
  const words = text.split(/\s+/).filter((w) => w && !/\d/.test(w))
  const name = words.join(' ').replace(/[^\p{L}&'. -]/gu, '').trim()
  return name ? name.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()) : 'No name in description'
}

export interface Person {
  name: string
  times: number
  total: number
  usual: number // the middle amount
  largest: number
  mostInADay: number
  months: number
  payments: Activity[]
}

/** People or merchants, most often first. */
export function people(entries: Activity[], direction: Entry['direction']): Person[] {
  const rows = entries.filter((e) => e.direction === direction && paidSomeone(e))
  return [...group(rows, (e) => counterparty(e.description))]
    .map(([name, list]) => ({
      name,
      times: list.length,
      total: sum(list),
      usual: median(list.map((e) => e.amountMinor)),
      largest: Math.max(...list.map((e) => e.amountMinor)),
      mostInADay: Math.max(...[...group(list, (e) => e.date).values()].map((d) => d.length)),
      months: new Set(list.map((e) => e.date.slice(0, 7))).size,
      payments: [...list].sort(byDate).reverse(),
    }))
    .sort((a, b) => b.times - a.times || b.total - a.total)
}

/** For each month: who got the most money, and the single largest payment. Newest first. */
export function monthlyTop(entries: Activity[]) {
  const rows = entries.filter((e) => e.direction === 'out' && paidSomeone(e))
  return [...group(rows, (e) => e.date.slice(0, 7))]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, list]) => {
      const most = people(list, 'out').sort((a, b) => b.total - a.total)[0]
      const biggest = list.reduce((a, b) => (b.amountMinor > a.amountMinor ? b : a))
      return { month, most, biggest }
    })
}

export const PARTS = [
  { label: 'Early hours (12am–5am)', from: 0 },
  { label: 'Morning (6am–11am)', from: 6 },
  { label: 'Afternoon (12pm–4pm)', from: 12 },
  { label: 'Evening (5pm–8pm)', from: 17 },
  { label: 'Night (9pm–11pm)', from: 21 },
]
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Counts every real transaction, both directions, leaving out wallet moves and charges. */
export function habits(entries: Activity[]) {
  const rows = entries.filter((e) => e.category !== 'Own transfer' && e.category !== 'Reversed' && e.category !== 'Unmatched' && e.category !== 'Bank charges' && !unclear(e))
  const days = [...group(rows, (e) => e.date)]
  const busiest = days.reduce<[string, number]>((best, [date, list]) => (list.length > best[1] ? [date, list.length] : best), ['', 0])
  const weekdays = WEEKDAYS.map((day, i) => ({ day, count: rows.filter((e) => new Date(`${e.date}T00:00:00Z`).getUTCDay() === i).length }))
  const hours = rows.flatMap((e) => (e.time ? [Number(e.time.slice(0, 2))] : []))
  const perHour = Array.from({ length: 24 }, (_, h) => hours.filter((x) => x === h).length)
  return {
    count: rows.length,
    activeDays: days.length,
    perActiveDay: days.length ? rows.length / days.length : 0,
    busiest: { date: busiest[0], count: busiest[1] },
    weekdays,
    timed: hours.length,
    peakHour: hours.length ? perHour.indexOf(Math.max(...perHour)) : undefined,
    parts: PARTS.map((p, i) => ({ label: p.label, count: hours.filter((h) => h >= p.from && h < (PARTS[i + 1]?.from ?? 24)).length })),
  }
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))

/**
 * Charges named in the statement, plus small unnamed debits that sit right beside a bigger
 * payment. The second group is a guess and is kept separate.
 */
export function charges(entries: Activity[]) {
  const out = entries.filter((e) => e.direction === 'out' && e.category !== 'Own transfer' && e.category !== 'Reversed' && e.category !== 'Unmatched').sort(byDate)
  const named = out.filter((e) => e.category === 'Bank charges')
  const near = (a: Activity, b: Activity | undefined) =>
    !!b && b.date === a.date && b.category !== 'Bank charges' && b.amountMinor > POSSIBLE_CHARGE_MAX &&
    (!a.time || !b.time || Math.abs(minutes(a.time) - minutes(b.time)) <= 2)
  const possible = out.filter((e, i) => unclear(e) && (near(e, out[i - 1]) || near(e, out[i + 1])))
  const months = [...group([...named], (e) => e.date.slice(0, 7))]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, list]) => ({ month, total: sum(list), count: list.length }))
  const kinds = [...group(named, (e) => counterparty(e.description))]
    .map(([name, list]) => ({ name, total: sum(list), count: list.length }))
    .sort((a, b) => b.total - a.total)
  return { named, total: sum(named), months, kinds, possible, possibleTotal: sum(possible) }
}

/** OPay-style internal rows in the data, so the user can see they were not counted twice. */
export const walletMoves = (entries: Activity[]) =>
  entries.filter((e) => (e.category === 'Own transfer' || e.category === 'Unmatched') && /owealth|auto.?save|cashbox|safebox/i.test(e.description))

/** Money you sent to people and merchants: no own transfers, charges, airtime or cash. */
export const sent = <T extends Activity>(entries: T[]) => entries.filter((e) => e.direction === 'out' && paidSomeone(e))

/** The payments of one day, added up by who was paid, biggest first. */
export function dayPeople(entries: Activity[], date: string, direction: Entry['direction'] = 'out') {
  return people(entries.filter((e) => e.date === date), direction).sort((a, b) => b.total - a.total)
}
