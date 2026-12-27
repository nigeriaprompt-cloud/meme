import { useEffect, useState } from 'react'
import { inYear, years } from './calc'
import type { Profile } from './db'
import { formatMonth } from './dates'
import { milestones, revenue, revenueByMonth } from './growth'
import Milestones from './Milestones'
import { Concentration, Growth } from './Revenue'
import { charges, people, sent } from './people'
import { Calendar, card, Clock, Recipients, Weekdays } from './SpendingCharts'
import { useEntries } from './useEntries'

export default function Dashboard({ profile, onYear }: { profile: Profile; onYear: (year?: number) => void }) {
  const all = useEntries(profile)
  const [pickedYear, setYear] = useState<number>()
  const [month, setMonth] = useState('')
  const [pickedMonth, setCalendarMonth] = useState('')
  const [pickedDay, setDay] = useState('')
  const [tab, setTab] = useState<'in' | 'out'>('in')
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
  const yearRows = inYear(all, year)
  // A business sees revenue first; a personal profile is about spending.
  const business = profile.mode === 'business'
  const flow = business ? tab : 'out'
  const pick = flow === 'in' ? revenue : sent
  const yearPaid = pick(yearRows)
  const months = [...new Set(yearPaid.map((e) => e.date.slice(0, 7)))].sort()
  const selected = months.includes(month) ? month : ''
  const rows = selected ? yearRows.filter((r) => r.date.startsWith(selected)) : yearRows
  const paid = selected ? pick(rows) : yearPaid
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
  const select = 'rounded-xl border border-ink/20 bg-white px-3 py-2'

  const calendar = calendarMonth && (
    <Calendar direction={flow} entries={yearPaid} month={calendarMonth} months={months} money={money} day={day} onDay={setDay}
      onMonth={(m) => { setCalendarMonth(m); if (selected) setMonth(m) }} />
  )

  return (
    <>
      {business && (
        <div className="mt-4 flex gap-2">
          {([['in', 'Revenue'], ['out', 'Spending']] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={tab === value} onClick={() => { setTab(value); setDay('') }}
              className="flex-1 rounded-xl border border-plum py-2 font-semibold text-plum aria-pressed:bg-plum aria-pressed:text-white">
              {label}
            </button>
          ))}
        </div>
      )}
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
        <h2 className="text-sm font-medium tracking-wide text-white/80">{flow === 'in' ? 'Revenue in' : 'You sent in'} {period}</h2>
        <p key={period} className="mt-1 animate-rise text-4xl font-bold break-words">{money(total)}</p>
        <p className="mt-2 text-sm text-white/80">
          {paid.length} {paid.length === 1 ? 'payment' : 'payments'} to {people(paid, flow).length} {people(paid, flow).length === 1 ? 'person or place' : 'people and places'}, on {days} {days === 1 ? 'day' : 'days'}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3">
          {(flow === 'in'
            ? [['Average payment', money(paid.length ? Math.round(total / paid.length) : 0)], ['Largest payment', money(Math.max(0, ...paid.map((e) => e.amountMinor)))]]
            : [['Airtime & data', money(airtime)], ['Bank charges', money(fees)]]
          ).map(([label, v]) => (
            <div key={label} className="min-w-0 rounded-2xl bg-white/10 p-3">
              <dt className="text-sm text-white/80">{label}</dt>
              <dd className="text-[15px] font-semibold break-words">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Milestones list={milestones(yearRows, business, year, money)} name={profile.name} />
      {flow === 'in' && calendarMonth && (
        <>
          <Growth months={revenueByMonth(yearRows)} money={money} />
          <Concentration entries={paid} />
        </>
      )}

      {calendarMonth ? (
        <>
          {flow === 'out' && calendar}
          <Recipients direction={flow} entries={paid} period={period} money={money} />
          {flow === 'in' && calendar}
          <Clock entries={paid} title={flow === 'in' ? 'When money arrives' : 'When you send money'} />
          <Weekdays entries={paid} money={money} />
          {flow === 'out' && <section className={card}>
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
          </section>}
        </>
      ) : <p className={card}>{flow === 'in' ? 'No revenue was found' : 'No payments to people or places were found'} for {year}.</p>}

      <div className="mt-3 grid grid-cols-3 gap-3">
        {([
          [`#wrapped-${year}`, 'Wrapped', `${year} story`, 'M8 5v14l11-7z'],
          [`#whatif-${year}`, 'What if?', 'Spend less', 'M4 7h10m4 0h2M4 17h4m4 0h8M16 5v4M10 15v4'],
          [`#report-${year}`, 'Report', 'Save as PDF', 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6'],
        ] as const).map(([href, title, hint, icon]) => (
          <a key={title} href={href} className="flex flex-col items-center gap-1 rounded-2xl border border-plum/10 bg-white px-1 py-3 text-center shadow-sm">
            <span className="flex size-10 items-center justify-center rounded-full bg-lilac text-plum">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
            </span>
            <span className="text-sm font-semibold">{title}</span>
            <span className="text-xs text-ink/70">{hint}</span>
          </a>
        ))}
      </div>
    </>
  )
}
