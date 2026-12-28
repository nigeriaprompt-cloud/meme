import { formatMonth } from './dates'
import { useMemo, useState } from 'react'
import Ask from './Ask'
import { inYear, years } from './calc'
import type { Profile } from './db'
import HealthCard from './Health'
import { ChargesView, PeopleView, TimingView } from './Money'
import { advise } from './advice'
import AdviceList from './AdviceList'
import { useEntries } from './useEntries'

export default function Insights({ profile }: { profile: Profile }) {
  const all = useEntries(profile)
  const [picked, setYear] = useState<number>()
  const [view, setView] = useState<'People' | 'Timing' | 'Charges' | 'Advice'>('People')
  const [month, setMonth] = useState('')
  const available = years(all ?? [])
  const year = picked && available.includes(picked) ? picked : available[0]

  const format = useMemo(() => new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency }), [profile.currency])
  if (!all) return <p role="status" className="mt-10 text-center text-ink/70">Loading…</p>
  if (!all.length) {
    return (
      <section className="mt-6 rounded-3xl border border-lilac bg-white px-6 py-12 text-center">
        <h2 className="text-lg font-semibold">No insights yet</h2>
        <p className="mt-2 text-ink/70">Upload a statement and MEME will advise you on how money comes in and goes out.</p>
        <a href="#upload" className="mt-4 inline-block rounded-xl bg-plum px-5 py-3 font-semibold text-white">Upload a statement</a>
      </section>
    )
  }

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
      <AdviceList advice={advise(profile.mode, inYear(all, year), money)} />
      <HealthCard mode={profile.mode} entries={inYear(all, year)} />
      <Ask key={year} year={year} entries={inYear(all, year)} money={(minor) => format.format(minor / 100)} />
      </>)}
    </>
  )
}
