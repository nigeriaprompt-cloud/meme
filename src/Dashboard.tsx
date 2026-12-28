import { useEffect, useState } from 'react'
import { byCategory, inYear, isSpending, years } from './calc'
import type { Profile } from './db'
import BusinessHome from './BusinessHome'
import Donut from './Donut'
import Tiles from './Tiles'
import { formatMonth } from './dates'
import { charges, people, sent } from './people'
import { Calendar, card, Clock, Recipients, Weekdays } from './SpendingCharts'
import { unanswered } from './ownTransfers'
import { useEntries } from './useEntries'

export default function Dashboard({ profile, onYear }: { profile: Profile; onYear: (year?: number) => void }) {
  const all = useEntries(profile)
  const [pickedYear, setYear] = useState<number>()
  const [month, setMonth] = useState('')
  const [pickedFlow, setFlow] = useState<'in' | 'out'>()
  const [pickedMonth, setCalendarMonth] = useState('')
  const [pickedDay, setDay] = useState('')
  // The page heading shows the year on screen.
  const inView = pickedYear && all && years(all).includes(pickedYear) ? pickedYear : all && years(all)[0]
  useEffect(() => onYear(inView), [inView, onYear])

  if (!all) return <p role="status" className="mt-10 text-center text-ink/70">Loading…</p>
  if (!all.length) {
    return (
      <section className="mt-6 rounded-3xl border border-lilac bg-white px-6 py-12 text-center">
        <h2 className="text-lg font-semibold">Nothing to show yet</h2>
        <p className="mt-2 text-ink/70">Upload a statement to see who you pay, and when.</p>
        <a href="#upload" className="mt-4 inline-block rounded-xl bg-plum px-5 py-3 font-semibold text-white">Upload a statement</a>
      </section>
    )
  }

  const format = new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency })
  const money = (minor: number) => format.format(minor / 100)
  const available = years(all)
  const year = pickedYear && available.includes(pickedYear) ? pickedYear : available[0]
  const business = profile.mode === 'business'
  // Business profiles open on money in, personal ones on spending.
  const flow = pickedFlow ?? (business ? 'in' : 'out')
  const flowSwitch = (
    <div role="group" aria-label="Money in or out" className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-lilac p-1">
      {([['in', '↓ Money in'], ['out', '↑ Money out']] as const).map(([id, label]) => (
        <button key={id} type="button" aria-pressed={flow === id} onClick={() => setFlow(id)}
          className="rounded-xl py-3 font-semibold text-plum transition-colors duration-200 aria-pressed:bg-plum aria-pressed:text-white aria-pressed:shadow-md">
          {label}
        </button>
      ))}
    </div>
  )
  const waiting = inYear(all, year).filter((r) => r.category === 'To confirm').length
  const toConfirm = waiting > 0 && (
    <a href="#transactions" className="mt-4 block rounded-2xl border border-rose bg-white p-3 text-sm">
      <strong>{waiting} {waiting === 1 ? 'transaction needs' : 'transactions need'} your answer.</strong> They are not counted yet.
      Open one and choose what it was.
    </a>
  )
  const moves = unanswered(all).filter((p) => p.out.date.startsWith(`${year}-`)).length
  const ownNotice = moves > 0 && (
    <a href="#transactions" className="mt-4 block rounded-2xl border border-rose bg-white p-3 text-sm">
      <strong>{moves} possible {moves === 1 ? 'move' : 'moves'} between your own accounts.</strong> Check them, so money is not counted twice.
    </a>
  )
  if (flow === 'in') {
    return (
      <>
        {flowSwitch}
        {ownNotice}
        {toConfirm}
        <BusinessHome business={business} rows={all} year={year} years={available} onYear={setYear} money={money} />
      </>
    )
  }
  const yearRows = inYear(all, year)
  const yearPaid = sent(yearRows)
  const months = [...new Set(yearPaid.map((e) => e.date.slice(0, 7)))].sort()
  const selected = months.includes(month) ? month : ''
  const rows = selected ? yearRows.filter((r) => r.date.startsWith(selected)) : yearRows
  const paid = selected ? sent(rows) : yearPaid
  const period = selected ? formatMonth(selected) : String(year)
  const total = paid.reduce((s, e) => s + e.amountMinor, 0)
  const days = new Set(paid.map((e) => e.date)).size
  const calendarMonth = selected || (months.includes(pickedMonth) ? pickedMonth : months[months.length - 1])
  // Until a day is tapped, show the latest day of the month on screen.
  const day = pickedDay.startsWith(calendarMonth ?? '-') ? pickedDay
    : yearPaid.filter((e) => e.date.startsWith(calendarMonth ?? '-')).map((e) => e.date).sort().pop() ?? ''
  const monthTotals = months.map((m) => ({ m, total: yearPaid.filter((e) => e.date.startsWith(m)).reduce((s, e) => s + e.amountMinor, 0) }))
  const monthMax = Math.max(1, ...monthTotals.map((x) => x.total))
  const airtime = rows.filter((r) => r.direction === 'out' && r.category === 'Airtime & data').reduce((s, e) => s + e.amountMinor, 0)
  const fees = charges(rows).total
  const expenses = rows.filter(isSpending).reduce((s, e) => s + e.amountMinor, 0)
  const select = 'rounded-xl border border-ink/20 bg-white px-3 py-2'

  return (
    <>
      {flowSwitch}
      {ownNotice}
      {toConfirm}
      <div className="mt-4 flex gap-2">
        <select aria-label="Year" className={select} value={year} onChange={(e) => { setYear(+e.target.value); setMonth('') }}>
          {available.map((y) => <option key={y}>{y}</option>)}
        </select>
        <select aria-label="Period" className={`${select} flex-1`} value={selected} onChange={(e) => setMonth(e.target.value)}>
          <option value="">Whole year</option>
          {months.map((m) => <option key={m} value={m}>{formatMonth(m)}</option>)}
        </select>
      </div>

      <section aria-live="polite" className="mt-4 rounded-3xl bg-linear-to-br from-plum to-[#3f1656] p-6 text-white shadow-xl shadow-plum/25">
        <h2 className="text-sm font-medium tracking-wide text-white/80">{business ? 'Money out,' : 'You sent in'} {period}</h2>
        <p key={period} className="mt-1 animate-rise text-4xl font-bold break-words">{money(business ? expenses : total)}</p>
        <p className="mt-2 text-sm text-white/80">
          {paid.length} {paid.length === 1 ? 'payment' : 'payments'} to {people(paid, 'out').length} {people(paid, 'out').length === 1 ? 'person or place' : 'people and places'}, on {days} {days === 1 ? 'day' : 'days'}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3">
          {([['Airtime & data', airtime], ['Bank charges', fees]] as const).map(([label, v]) => (
            <div key={label} className="min-w-0 rounded-2xl bg-white/10 p-3">
              <dt className="text-sm text-white/80">{label}</dt>
              <dd className="text-[15px] font-semibold break-words">{money(v)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {business && expenses > 0 && (
        <section className={card}>
          <h2 className="text-lg font-semibold">Where the money went</h2>
          <Donut items={byCategory(rows, 'out').map((c) => ({ name: c.category, total: c.amount }))} label="Expenses by category" money={money} />
        </section>
      )}

      {calendarMonth ? (
        <>
          <Calendar entries={yearPaid} month={calendarMonth} months={months} money={money} day={day} onDay={setDay}
            onMonth={(m) => { setCalendarMonth(m); if (selected) setMonth(m) }} />
          <Recipients entries={paid} period={period} money={money} />
          <Clock entries={paid} />
          <Weekdays entries={paid} money={money} />
          <section className={card}>
            <h2 className="text-lg font-semibold">Month by month</h2>
            <ul className="mt-2">
              {monthTotals.map(({ m, total: value }) => (
                <li key={m}>
                  <button type="button" aria-pressed={selected === m} onClick={() => setMonth(selected === m ? '' : m)}
                    className="w-full rounded-lg px-1 py-2 text-left text-sm aria-pressed:bg-lilac">
                    <span className="flex justify-between gap-3"><span className="font-medium">{formatMonth(m)}</span><span>{money(value)}</span></span>
                    <span className="mt-1 block h-2 rounded-full bg-blush">
                      <span className="block h-full origin-left animate-grow-x rounded-full bg-plum" style={{ width: `${(value / monthMax) * 100}%` }} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : <p className={card}>No payments to people or places were found for {year}.</p>}

      <Tiles year={year} />
    </>
  )
}
