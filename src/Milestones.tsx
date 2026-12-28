import { useState } from 'react'
import { createPortal } from 'react-dom'
import { inYear } from './calc'
import type { Profile } from './db'
import { milestones, type Milestone } from './milestones'
import Story from './Story'
import { shareStory, theme } from './storyImage'
import { useEntries } from './useEntries'

const EMOJI: Record<string, string> = {
  total: '🚀', best: '🏆', growth: '📈', customers: '👥', loyal: '🔁', records: '🗓️', ahead: '✅', saved: '🐷',
}

export default function Milestones({ profile, year }: { profile: Profile; year: number }) {
  const all = useEntries(profile)
  const [showAmounts, setShowAmounts] = useState(false)
  const [note, setNote] = useState('')
  const [open, setOpen] = useState<number>()

  if (!all) return <p role="status" className="mt-10 text-center text-ink/70">Loading…</p>
  const format = new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency })
  const list = milestones(profile.mode, inYear(all, year), (minor) => format.format(minor / 100))
  const story = (m: Milestone) => ({
    id: m.id, label: m.title, big: m.headline, note: (showAmounts && m.amount) || '', emoji: EMOJI[m.id] ?? '🎉',
  })

  async function share(m: Milestone, index: number) {
    setNote('')
    try {
      setNote(await shareStory(story(m), index, year))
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
      <p className="text-sm text-ink/70">Names of people and customers are never put on a card. Tap a card to view it full screen.</p>
      <p role="status" className="mt-2 text-sm font-medium text-plum">{note}</p>
      {list.length === 0 && <p className="mt-4">No milestones for {year} yet. Upload more statements to unlock them.</p>}
      <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {list.map((m, i) => (
          <li key={m.id} className="flex animate-rise flex-col gap-2">
            <button type="button" onClick={() => setOpen(i)}
              style={{ background: `linear-gradient(170deg, ${theme(i)[0]}, ${theme(i)[1]})` }}
              className="relative flex aspect-[9/16] flex-col items-center justify-center overflow-hidden rounded-3xl px-2 text-center text-white shadow-lg">
              <span aria-hidden="true" className="absolute -top-8 -right-8 size-24 rounded-full bg-white/10" />
              <span aria-hidden="true" className="absolute -bottom-10 -left-10 size-28 rounded-full bg-white/10" />
              <span aria-hidden="true" className="text-4xl">{EMOJI[m.id] ?? '🎉'}</span>
              <span className="mt-3 text-[11px] font-semibold tracking-widest uppercase">{m.title}</span>
              <span className="mt-2 font-display text-lg leading-tight font-bold">{m.headline}</span>
              {showAmounts && m.amount && <span className="mt-2 text-xs break-words">{m.amount}</span>}
            </button>
            <button type="button" aria-label={`Share: ${m.title}`} onClick={() => share(m, i)}
              className="rounded-full bg-plum py-3 font-semibold text-white">
              Share
            </button>
          </li>
        ))}
      </ul>
      {open !== undefined && list.length > 0 && createPortal(
        <div role="dialog" aria-modal="true" aria-label="Milestone story">
          <Story items={list.map(story)} start={open} year={year} onClose={() => setOpen(undefined)} />
        </div>,
        document.body,
      )}
    </>
  )
}
