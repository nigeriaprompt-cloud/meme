import { useState } from 'react'
import { inYear } from './calc'
import type { Profile } from './db'
import { useEntries } from './useEntries'
import { simulate } from './whatif'

export default function WhatIf({ profile, year }: { profile: Profile; year: number }) {
  const all = useEntries(profile)
  const [cuts, setCuts] = useState<Record<string, number>>({})

  if (!all) return <p role="status" className="mt-10 text-center text-ink/70">Loading…</p>
  const back = <a href="#home" className="inline-block py-2 font-medium text-plum">← Back to Home</a>
  const result = simulate(inYear(all, year), cuts)
  if (!result.categories.length) return <>{back}<p className="mt-4">There is no spending for {year}.</p></>

  const format = new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency })
  const money = (minor: number) => format.format(minor / 100)

  return (
    <>
      {back}
      <p className="mt-2 text-sm text-ink/70">
        Slide to cut a category. Figures are monthly averages from {result.months} {result.months === 1 ? 'month' : 'months'} of {year}.
      </p>

      <section aria-live="polite" className="sticky top-0 z-[5] mt-3 rounded-3xl bg-plum p-4 text-white shadow-sm">
        <p className="text-sm">You could keep</p>
        <p className="text-2xl font-bold break-words">{money(result.monthlySaving)} more a month</p>
        <p>{money(result.yearlySaving)} over 12 months</p>
        <p className="mt-1 text-sm">Income minus spending each month: {money(result.leftNow)} now, {money(result.leftThen)} with these cuts.</p>
      </section>

      <ul className="mt-3 space-y-3">
        {result.categories.map((c) => (
          <li key={c.category} className="rounded-3xl border border-lilac bg-white p-4">
            <label className="block">
              <span className="flex justify-between gap-3 font-medium"><span>{c.category}</span><span>{c.cut}% less</span></span>
              <span className="block text-sm text-ink/70">{money(c.monthly)} a month{c.cut > 0 && `, saving ${money(c.saving)}`}</span>
              <input type="range" min="0" max="100" step="5" value={c.cut} className="mt-2 h-8 w-full accent-plum"
                onChange={(e) => setCuts({ ...cuts, [c.category]: +e.target.value })} />
            </label>
          </li>
        ))}
      </ul>

      {result.monthlySaving > 0 && (
        <button type="button" onClick={() => setCuts({})} className="mt-3 w-full rounded-xl bg-lilac py-3 font-semibold text-plum">Reset</button>
      )}
      <p className="mt-3 text-sm text-ink/70">This assumes spending carries on as before. It is not a forecast, and some costs cannot be cut.</p>
    </>
  )
}
