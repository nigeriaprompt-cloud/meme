import { useState } from 'react'
import { inYear } from './calc'
import type { Profile } from './db'
import { milestones, type Milestone } from './milestones'
import { shareCard } from './shareCard'
import { useEntries } from './useEntries'

export default function Milestones({ profile, year }: { profile: Profile; year: number }) {
  const all = useEntries(profile)
  const [showAmounts, setShowAmounts] = useState(false)
  const [note, setNote] = useState('')

  if (!all) return <p role="status" className="mt-10 text-center text-ink/70">Loading…</p>
  const format = new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency })
  const list = milestones(profile.mode, inYear(all, year), (minor) => format.format(minor / 100))

  async function share(m: Milestone) {
    setNote('')
    try {
      setNote(await shareCard(m.title, m.headline, showAmounts ? m.amount : undefined, year))
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Could not share.')
    }
  }

  return (
    <>
      <a href="#home" className="inline-block py-2 font-medium text-plum">← Back to Home</a>
      <label className="mt-2 flex items-center gap-2 py-1">
        <input type="checkbox" className="size-5 accent-plum" checked={showAmounts} onChange={(e) => setShowAmounts(e.target.checked)} />
        Show amounts on cards
      </label>
      <p className="text-sm text-ink/70">Names of people and customers are never put on a card.</p>
      <p role="status" className="mt-2 text-sm font-medium text-plum">{note}</p>
      {list.length === 0 && <p className="mt-4">No milestones for {year} yet. Upload more statements to unlock them.</p>}
      <ul className="mt-2 grid gap-4 sm:grid-cols-2">
        {list.map((m) => (
          <li key={m.id} className="flex animate-rise flex-col rounded-3xl bg-linear-to-br from-plum to-[#3f1656] p-5 text-center text-white shadow-lg">
            <p className="text-xs font-semibold tracking-widest text-white/80 uppercase">{m.title}</p>
            <p className="mt-2 text-2xl font-bold break-words">{m.headline}</p>
            {showAmounts && m.amount && <p className="mt-2 break-words">{m.amount}</p>}
            <button type="button" aria-label={`Share: ${m.title}`} onClick={() => share(m)}
              className="mt-auto rounded-xl bg-white py-3 font-semibold text-plum max-sm:mt-4">
              Share
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
