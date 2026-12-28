import { useState } from 'react'
import { inYear, isSpending } from './calc'
import { formatDate, formatMonth } from './dates'
import { habits, type Activity } from './people'
import { earnings, revenueByMonth, topCustomers } from './revenue'
import { card } from './SpendingCharts'
import Tiles from './Tiles'

// One hue family, darkest for the biggest payer; the legend names each slice.
const SLICES = ['#4a1d63', '#6d2e8c', '#9a55b5', '#c2376b', '#e0669a', '#cdb4db']
const sum = (list: Activity[]) => list.reduce((s, e) => s + e.amountMinor, 0)
const change = (v: number) => `${v >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(v))}%`

function Bars({ items }: { items: { label: string; value: number; text: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <ul className="mt-3 space-y-2 text-sm">
      {items.map((i) => (
        <li key={i.label}>
          <div className="flex justify-between gap-3"><span className="min-w-0 break-words">{i.label}</span><span className="font-medium">{i.text}</span></div>
          <div className="mt-1 h-2 rounded-full bg-blush">
            <div className="h-full origin-left animate-grow-x rounded-full bg-plum" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** The business Home: how money comes in. */
export default function BusinessHome({ rows: all, year, years, onYear, money }: {
  rows: Activity[]
  year: number
  years: number[]
  onYear: (y: number) => void
  money: (minor: number) => string
}) {
  const [month, setMonth] = useState('')
  const yearRows = inYear(all, year)
  const months = revenueByMonth(yearRows).filter((m) => m.amount > 0)
  const selected = months.some((m) => m.month === month) ? month : ''
  const rows = selected ? yearRows.filter((r) => r.date.startsWith(selected)) : yearRows
  const received = earnings(rows)
  const total = sum(received)
  const spent = sum(rows.filter(isSpending))
  const period = selected ? formatMonth(selected) : String(year)
  const max = Math.max(1, ...months.map((m) => m.amount))
  const shown = months.find((m) => m.month === selected) ?? months[months.length - 1]
  const customers = topCustomers(rows)
  const slices = [
    ...customers.slice(0, 5).map((c) => ({ name: c.name, total: c.total })),
    ...(customers.length > 5 ? [{ name: `${customers.length - 5} others`, total: customers.slice(5).reduce((s, c) => s + c.total, 0) }] : []),
  ]
  const h = habits(received)
  const biggest = [...received].sort((a, b) => b.amountMinor - a.amountMinor)[0]
  const select = 'rounded-xl border border-ink/20 bg-white px-3 py-2'
  let start = 0

  return (
    <>
      <div className="mt-4 flex gap-2">
        <select aria-label="Year" className={select} value={year} onChange={(e) => { onYear(+e.target.value); setMonth('') }}>
          {years.map((y) => <option key={y}>{y}</option>)}
        </select>
        <select aria-label="Period" className={`${select} flex-1`} value={selected} onChange={(e) => setMonth(e.target.value)}>
          <option value="">Whole year</option>
          {months.map((m) => <option key={m.month} value={m.month}>{formatMonth(m.month)}</option>)}
        </select>
      </div>

      <section aria-live="polite" className="mt-4 rounded-3xl bg-linear-to-br from-plum to-[#3f1656] p-6 text-white shadow-xl shadow-plum/25">
        <h2 className="text-sm font-medium tracking-wide text-white/80">Money in, {period}</h2>
        <p key={period} className="mt-1 animate-rise text-4xl font-bold break-words">{money(total)}</p>
        {selected && shown?.change !== undefined && <p className="mt-1 text-sm">{change(shown.change)} on the month before</p>}
        <dl className="mt-4 grid grid-cols-2 gap-3">
          {[
            ['Payments', String(received.length)],
            ['Payers', String(customers.length)],
            ['Usual size', money(received.length ? Math.round(total / received.length) : 0)],
            ['Expenses', money(spent)],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-2xl bg-white/10 p-3">
              <dt className="text-sm text-white/80">{label}</dt>
              <dd className="text-[15px] font-semibold break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {months.length === 0 ? <p className={card}>No money received was found for {year}.</p> : (
        <section className={`${card} max-sm:px-3`}>
          <h2 className="text-lg font-semibold">Revenue growth, {year}</h2>
          <div className="mt-3 flex h-44 items-end gap-1">
            {months.map((m) => (
              <button key={m.month} type="button" aria-pressed={selected === m.month} onClick={() => setMonth(selected === m.month ? '' : m.month)}
                aria-label={`${formatMonth(m.month).slice(0, 3)}, ${formatMonth(m.month)}: ${money(m.amount)}`}
                className="flex h-full min-w-6 flex-1 flex-col justify-end rounded-lg aria-pressed:bg-lilac">
                <span className="mx-auto block w-3/4 max-w-8 origin-bottom animate-grow-y rounded-t-md bg-linear-to-t from-plum to-[#e0669a]"
                  style={{ height: `${Math.max((m.amount / max) * 85, 3)}%` }} />
                <span className="block py-1 text-center text-[11px]">{formatMonth(m.month).slice(0, 3)}</span>
              </button>
            ))}
          </div>
          {shown && (
            <p className="mt-2 text-sm">
              <span className="font-medium">{formatMonth(shown.month)}:</span> {money(shown.amount)}
              {shown.change !== undefined && ` (${change(shown.change)})`}
            </p>
          )}
          <p className="text-xs text-ink/70">Tap a bar. A partly uploaded month looks lower.</p>
        </section>
      )}

      {slices.length > 0 && (
        <section className={card}>
          <h2 className="text-lg font-semibold">Who sends you the most</h2>
          <svg viewBox="0 0 36 36" role="img" aria-label="Share of money in by payer; figures are listed below" className="mx-auto mt-3 size-44 -rotate-90">
            {slices.map((s, i) => {
              const share = total ? (s.total / total) * 100 : 0
              const circle = (
                <circle key={s.name} cx="18" cy="18" r="15.9155" fill="none" stroke={SLICES[i]} strokeWidth="4.5"
                  strokeDasharray={`${Math.max(share - 0.6, 0)} ${100 - Math.max(share - 0.6, 0)}`} strokeDashoffset={-start} />
              )
              start += share
              return circle
            })}
          </svg>
          <ol className="mt-4 space-y-2 text-sm">
            {slices.map((s, i) => (
              <li key={s.name} className="flex items-center gap-2">
                <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: SLICES[i] }} />
                <span className="min-w-0 flex-1 font-medium break-words">{s.name}</span>
                <span className="text-right">{money(s.total)}<span className="block text-xs text-ink/70">{total ? Math.round((s.total / total) * 100) : 0}%</span></span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {received.length > 0 && (
        <>
          <section className={card}>
            <h2 className="text-lg font-semibold">When money comes in</h2>
            <p className="mt-1 text-sm">Biggest payment: <strong>{money(biggest.amountMinor)}</strong> on {formatDate(biggest.date)}.</p>
            <Bars items={h.weekdays.map((d) => ({ label: d.day, value: d.count, text: String(d.count) }))} />
          </section>
          {h.timed > 0 && (
            <section className={card}>
              <h2 className="text-lg font-semibold">Time of day</h2>
              <Bars items={h.parts.map((p) => ({ label: p.label, value: p.count, text: String(p.count) }))} />
            </section>
          )}
        </>
      )}
      <a href="#insights" className="mt-4 block rounded-xl bg-plum py-3 text-center font-semibold text-white">Get advice on money in and spending</a>
      <Tiles year={year} />
    </>
  )
}
