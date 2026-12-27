import { formatDate, formatMonth } from './dates'
import { useMemo, useState } from 'react'
import Ask from './Ask'
import { inYear, years } from './calc'
import type { Profile } from './db'
import HealthCard from './Health'
import { ChargesView, PeopleView, TimingView } from './Money'
import { findLeaks, type Finding } from './leaks'
import { useEntries } from './useEntries'

const labels: Record<Finding['kind'], string> = {
  duplicate: 'Check this', increase: 'Price rise', unusual: 'Unusual', overspent: 'Overspent',
  charges: 'Charges', frequent: 'Adds up', recurring: 'Repeating bill',
}

export default function Insights({ profile }: { profile: Profile }) {
  const all = useEntries(profile)
  const [picked, setYear] = useState<number>()
  const [view, setView] = useState<'People' | 'Timing' | 'Charges' | 'Advice'>('People')
  const [month, setMonth] = useState('')
  const available = years(all ?? [])
  const year = picked && available.includes(picked) ? picked : available[0]

  const format = useMemo(() => new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency }), [profile.currency])
  const found = useMemo(
    () => findLeaks(inYear(all ?? [], year), (minor) => format.format(minor / 100)),
    [all, year, format],
  )

  if (!all) return <p role="status" className="mt-10 text-center text-ink/70">Loading…</p>
  if (!all.length) {
    return (
      <section className="mt-6 rounded-3xl border border-lilac bg-white px-6 py-12 text-center">
        <h2 className="text-lg font-semibold">No insights yet</h2>
        <p className="mt-2 text-ink/70">Upload a statement and MEME will look for money leaks.</p>
        <a href="#upload" className="mt-4 inline-block rounded-xl bg-plum px-5 py-3 font-semibold text-white">Upload a statement</a>
      </section>
    )
  }

  const months = new Set(inYear(all, year).map((r) => r.date.slice(0, 7))).size
  const period = inYear(all, year).filter((r) => r.date.startsWith(month))
  const money = (minor: number) => format.format(minor / 100)

  return (
    <>
      <div className="mt-4 flex gap-2">
        <select aria-label="Year" className="rounded-xl border border-ink/20 bg-white px-3 py-2" value={year}
          onChange={(e) => { setYear(+e.target.value); setMonth('') }}>
          {available.map((y) => <option key={y}>{y}</option>)}
        </select>
        {view !== 'Advice' && (
          <select aria-label="Month" className="flex-1 rounded-xl border border-ink/20 bg-white px-3 py-2" value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">Whole year</option>
            {[...new Set(inYear(all, year).map((r) => r.date.slice(0, 7)))].sort().map((m) => <option key={m} value={m}>{formatMonth(m)}</option>)}
          </select>
        )}
      </div>
      <div role="group" aria-label="Type of insight" className="mt-3 grid grid-cols-4 gap-1 rounded-2xl bg-lilac p-1">
        {(['People', 'Timing', 'Charges', 'Advice'] as const).map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => setView(v)}
            className="rounded-xl py-2 text-sm font-medium text-plum aria-pressed:bg-white aria-pressed:shadow-sm">{v}</button>
        ))}
      </div>
      {view === 'People' && <PeopleView key={year + month} entries={period} money={money} />}
      {view === 'Timing' && <TimingView entries={period} />}
      {view === 'Charges' && <ChargesView entries={period} money={money} />}
      {view === 'Advice' && (<>
      <HealthCard mode={profile.mode} entries={inYear(all, year)} />
      <Ask key={year} year={year} entries={inYear(all, year)} money={(minor) => format.format(minor / 100)} />
      <p role="status" className="mt-3 text-sm text-ink/70">
        {found.length} {found.length === 1 ? 'finding' : 'findings'}. These are things to check, not proof of a problem.
      </p>
      {months < 3 && <p className="mt-2 rounded-xl bg-lilac p-3 text-sm">Upload at least 3 months to detect monthly bills and price rises.</p>}
      {found.length === 0 && <p className="mt-6 text-center">Nothing unusual found in {year}.</p>}
      <ul className="mt-3 space-y-3">
        {found.map((f) => (
          <li key={f.id} className="rounded-3xl border border-lilac bg-white p-4 shadow-sm">
            <span className="rounded-full bg-lilac px-2 py-0.5 text-xs font-medium text-plum">{labels[f.kind]}</span>
            <h2 className="mt-2 font-semibold break-words">{f.title}</h2>
            <p className="mt-1 text-sm">{f.detail}</p>
            <dl className="mt-3 space-y-2 text-sm">
              {([['Why it matters', f.why], ['What to do', f.action], ['Estimated impact', f.impact]] as const).map(([term, text]) => (
                <div key={term}>
                  <dt className="font-medium text-ink/70">{term}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer py-1 font-medium text-plum">
                Show {f.evidence.length === 1 ? 'the transaction' : `${f.evidence.length} transactions`}
              </summary>
              <ul className="mt-1 divide-y divide-lilac">
                {f.evidence.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3 py-1">
                    <span className="min-w-0 break-words">{formatDate(e.date)} · {e.description}</span>
                    <span>{format.format(e.amountMinor / 100)}</span>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
      </>)}
    </>
  )
}
