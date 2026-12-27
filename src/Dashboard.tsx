import { useState } from 'react'
import { byCategory, inYear, monthly, totals, years } from './calc'
import type { Profile } from './db'
import { useEntries } from './useEntries'

const card = 'mt-4 rounded-3xl border border-lilac bg-white p-5 shadow-sm'
const monthName = (ym: string, month: 'short' | 'long' | 'narrow') =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-GB', { month, timeZone: 'UTC' })

export default function Dashboard({ profile }: { profile: Profile }) {
  const all = useEntries(profile)
  const [pickedYear, setYear] = useState<number>()
  const [month, setMonth] = useState('')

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
  const result = business ? (t.surplus < 0 ? 'Shortfall' : 'Net') : t.surplus < 0 ? 'Overspent' : 'Left over'
  const extras = [
    ['Saved or invested', t.saved], ['Taken from savings', t.savingsWithdrawn],
    ['Loans received', t.borrowed], ['Loan repayments', t.repaid],
    ['Moved to own accounts', t.ownTransferOut], ['Received from own accounts', t.ownTransferIn],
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

      <a href={`#wrapped-${year}`} className="mt-4 block rounded-xl bg-rose py-3 text-center font-semibold text-white">
        Play your {year} MEME Wrapped
      </a>
      <a href={`#whatif-${year}`} className="mt-4 block rounded-xl bg-lilac py-3 text-center font-semibold text-plum">
        What if I spent less?
      </a>
      <a href={`#report-${year}`} className="mt-4 block rounded-xl bg-plum py-3 text-center font-semibold text-white">
        {year} annual report (PDF)
      </a>

      <section className={card} aria-live="polite">
        <h2 className="text-sm font-medium text-ink/70">{result} in {period}</h2>
        <p className={`mt-1 text-3xl font-bold break-words ${t.surplus < 0 ? 'text-money-out' : ''}`}>{money(Math.abs(t.surplus))}</p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-blush p-3">
            <dt className="text-sm text-ink/70">Money in</dt>
            <dd className="font-semibold break-words text-money-in">{money(t.income)}</dd>
          </div>
          <div className="rounded-2xl bg-blush p-3">
            <dt className="text-sm text-ink/70">{spendWord}</dt>
            <dd className="font-semibold break-words text-money-out">{money(t.spending)}</dd>
          </div>
        </dl>
        {extras.length > 0 && (
          <dl className="mt-3 space-y-1 text-sm">
            {extras.map(([label, v]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-ink/70">{label}</dt>
                <dd className="font-medium">{money(v)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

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
              aria-label={s.data ? `${monthName(s.key, 'long')}: money in ${money(s.data.income)}, ${spendWord.toLowerCase()} ${money(s.data.spending)}` : `${monthName(s.key, 'long')}: no data`}
              title={s.data ? `In ${money(s.data.income)} · Out ${money(s.data.spending)}` : 'No data'}
              className="min-w-0 flex-1 rounded-lg pt-1 aria-pressed:bg-lilac disabled:opacity-40">
              <span className="flex h-32 items-end justify-center gap-0.5 border-b border-ink/15">
                <span className="w-2/5 max-w-4 rounded-t bg-plum transition-[height] duration-300" style={{ height: height(s.data?.income ?? 0) }} />
                <span className="w-2/5 max-w-4 rounded-t bg-[#e0669a] transition-[height] duration-300" style={{ height: height(s.data?.spending ?? 0) }} />
              </span>
              <span className="block py-1 text-xs">{monthName(s.key, 'narrow')}</span>
            </button>
          ))}
        </div>
        <p className="mt-1 text-sm text-ink/70">Tap a month to see its figures. Faded months have no data.</p>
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
                      <div className={`h-2 rounded-full transition-[width] duration-300 ${colour}`} style={{ width: `${Math.max(share, 1)}%` }} />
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
