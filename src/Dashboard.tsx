import { useEffect, useState } from 'react'
import Accounts from './Accounts'
import { byCategory, inYear, monthly, totals, years } from './calc'
import type { Profile } from './db'
import HomeHabits from './HomeHabits'
import StatementCheck from './StatementCheck'
import { useEntries } from './useEntries'

const card = 'mt-4 rounded-3xl border border-lilac bg-white p-5 shadow-sm'
const monthName = (ym: string, month: 'short' | 'long' | 'narrow') =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-GB', { month, timeZone: 'UTC' })

export default function Dashboard({ profile, onYear }: { profile: Profile; onYear: (year?: number) => void }) {
  const all = useEntries(profile)
  const [pickedYear, setYear] = useState<number>()
  const [month, setMonth] = useState('')
  // The page heading shows the year on screen.
  const inView = pickedYear && all && years(all).includes(pickedYear) ? pickedYear : all && years(all)[0]
  useEffect(() => onYear(inView), [inView, onYear])

  if (!all) return <p role="status" className="mt-10 text-center text-ink/70">Loading…</p>
  if (!all.length) {
    return (
      <section className="mt-6 rounded-3xl border border-lilac bg-white px-6 py-12 text-center">
        <h2 className="text-lg font-semibold">Nothing to show yet</h2>
        <p className="mt-2 text-ink/70">Upload a statement to see your money by month and year.</p>
        <a href="#upload" className="mt-4 inline-block rounded-xl bg-plum px-5 py-3 font-semibold text-white">Upload a statement</a>
      </section>
    )
  }

  const format = new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency })
  const money = (minor: number) => format.format(minor / 100)
  const available = years(all)
  const year = pickedYear && available.includes(pickedYear) ? pickedYear : available[0]
  const yearRows = inYear(all, year)
  const months = monthly(yearRows)
  // Always show January to December so that missing months are visible.
  const slots = Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`
    return { key, data: months.find((m) => m.month === key && m.count > 0) }
  })
  const selected = slots.some((s) => s.key === month && s.data) ? month : ''
  const rows = selected ? yearRows.filter((r) => r.date.startsWith(selected)) : yearRows
  const t = totals(rows)
  const max = Math.max(1, ...months.flatMap((m) => [m.income, m.spending]))
  const period = selected ? `${monthName(selected, 'long')} ${year}` : String(year)
  const business = profile.mode === 'business'
  const spendWord = business ? 'Expenses' : 'Spending'
  const result = t.surplus < 0 ? 'Spending above income' : 'Income above spending'
  const hasAccounts = yearRows.some((r) => r.account)
  const extras = [
    ['Saved or invested', t.saved], ['Taken from savings', t.savingsWithdrawn],
    ['Loans received', t.borrowed], ['Loan repayments', t.repaid],
    ...(hasAccounts ? [] : [['Moved to own accounts', t.ownTransferOut], ['Received from own accounts', t.ownTransferIn]]),
  ].filter(([, v]) => v) as [string, number][]

  const select = 'rounded-xl border border-ink/20 bg-white px-3 py-2'
  const height = (v: number) => (v ? `${Math.max((v / max) * 100, 2)}%` : '0')

  return (
    <>
      <div className="mt-4 flex gap-2">
        <select aria-label="Year" className={select} value={year} onChange={(e) => { setYear(+e.target.value); setMonth('') }}>
          {available.map((y) => <option key={y}>{y}</option>)}
        </select>
        <select aria-label="Period" className={`${select} flex-1`} value={selected} onChange={(e) => setMonth(e.target.value)}>
          <option value="">Whole year</option>
          {slots.filter((s) => s.data).map((s) => <option key={s.key} value={s.key}>{monthName(s.key, 'long')}</option>)}
        </select>
      </div>

      <section aria-live="polite" className="mt-4 rounded-3xl bg-linear-to-br from-plum to-[#3f1656] p-6 text-white shadow-xl shadow-plum/25">
        <h2 className="text-sm font-medium tracking-wide text-white/80">{result} in {period}</h2>
        <p key={period} className="mt-1 animate-rise text-4xl font-bold break-words">{money(Math.abs(t.surplus))}</p>
        <dl className="mt-5 grid grid-cols-2 gap-3">
          {([['Money in', '↓', t.income], [spendWord, '↑', t.spending]] as const).map(([label, arrow, v]) => (
            <div key={label} className="min-w-0 rounded-2xl bg-white/10 p-3">
              <dt className="text-sm text-white/80"><span aria-hidden="true">{arrow} </span>{label}</dt>
              <dd className="text-[15px] font-semibold break-words">{money(v)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-white/80">This compares what came in with what went out. It is not your balance or your savings.</p>
        {extras.length > 0 && (
          <dl className="mt-4 space-y-1 border-t border-white/15 pt-3 text-sm">
            {extras.map(([label, v]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-white/80">{label}</dt>
                <dd className="font-medium">{money(v)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <Accounts profileId={profile.id} rows={rows} all={all} period={period} money={money} />

      {!hasAccounts && <StatementCheck entries={rows} money={money} />}

      <HomeHabits entries={rows} money={money} />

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

      <section className={`${card} max-sm:px-3`}>
        <h2 className="font-semibold">Month by month, {year}</h2>
        <p className="mt-1 flex gap-4 text-sm text-ink/70">
          <span><span className="mr-1 inline-block size-3 rounded-sm bg-plum" />Money in (left)</span>
          <span><span className="mr-1 inline-block size-3 rounded-sm bg-[#e0669a]" />{spendWord} (right)</span>
        </p>
        <div className="mt-3 flex sm:gap-1">
          {slots.map((s) => (
            <button key={s.key} disabled={!s.data} aria-pressed={selected === s.key}
              onClick={() => setMonth(selected === s.key ? '' : s.key)}
              aria-label={s.data ? `${monthName(s.key, 'short')}, ${monthName(s.key, 'long')}: money in ${money(s.data.income)}, ${spendWord.toLowerCase()} ${money(s.data.spending)}` : `${monthName(s.key, 'short')}, ${monthName(s.key, 'long')}: no data`}
              title={s.data ? `In ${money(s.data.income)} · Out ${money(s.data.spending)}` : 'No data'}
              className="min-w-0 flex-1 rounded-lg pt-1 aria-pressed:bg-lilac disabled:opacity-40">
              <span className="flex h-32 items-end justify-center gap-0.5 border-b border-ink/15">
                <span className="w-2/5 max-w-4 origin-bottom animate-grow-y rounded-t-md bg-plum transition-[height] duration-300" style={{ height: height(s.data?.income ?? 0) }} />
                <span className="w-2/5 max-w-4 origin-bottom animate-grow-y rounded-t-md bg-[#e0669a] transition-[height] duration-300" style={{ height: height(s.data?.spending ?? 0) }} />
              </span>
              <span className="block py-1 text-[11px]">{monthName(s.key, 'short')}</span>
            </button>
          ))}
        </div>
        <p className="mt-1 text-sm text-ink/70">Tap a month to see its figures. Faded months have no data.</p>
        <h3 className="mt-4 font-semibold">Figures for each month</h3>
        <ul className="mt-1 divide-y divide-lilac">
          {months.filter((m) => m.count > 0).map((m) => (
            <li key={m.month} className="py-2 text-sm">
              <p className="font-medium">{monthName(m.month, 'long')}</p>
              <dl className="mt-1 space-y-0.5">
                {([['Money in', m.income], [spendWord, m.spending], [m.surplus < 0 ? 'Spending above income' : 'Income above spending', Math.abs(m.surplus)]] as const).map(([label, v]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <dt className="text-ink/70">{label}</dt>
                    <dd>{money(v)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </section>

      {([['out', business ? 'Where expenses went' : 'Where your money went', t.spending, 'bg-[#e0669a]'],
        ['in', 'Where money came from', t.income, 'bg-plum']] as const).map(([direction, title, total, colour]) => (
        <section key={direction} className={card}>
          <h2 className="font-semibold">{title}, {period}</h2>
          {total === 0 ? <p className="mt-2 text-ink/70">Nothing in this period.</p> : (
            <ul className="mt-3 space-y-3">
              {byCategory(rows, direction).map((c) => {
                const share = (c.amount / total) * 100
                return (
                  <li key={c.category}>
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="font-medium">{c.category} <span className="font-normal text-ink/70">{share < 1 ? '<1' : Math.round(share)}%</span></span>
                      <span>{money(c.amount)}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-blush">
                      <div className={`h-2 origin-left animate-grow-x rounded-full transition-[width] duration-300 ${colour}`} style={{ width: `${Math.max(share, 1)}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ))}
    </>
  )
}
