import { useState } from 'react'
import type { Milestone } from './growth'
import { shareCard } from './shareCard'
import { card } from './SpendingCharts'

export default function Milestones({ list, name }: { list: Milestone[]; name: string }) {
  const [amounts, setAmounts] = useState(false)
  const [named, setNamed] = useState(false)
  const [message, setMessage] = useState('')
  if (!list.length) return null

  async function share(m: Milestone) {
    try {
      const result = await shareCard(amounts ? m.title : m.safeTitle, amounts ? m.detail : m.safeDetail, named ? name : '')
      setMessage(result === 'saved' ? 'Picture saved to your downloads.' : result === 'shared' ? 'Shared.' : '')
    } catch {
      setMessage('Could not make the picture on this device.')
    }
  }

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Your milestones</h2>
      <ul className="-mx-1 mt-3 flex snap-x gap-3 overflow-x-auto px-1 pb-2" tabIndex={0} aria-label="Milestones">
        {list.map((m) => (
          <li key={m.id} className="flex w-52 shrink-0 snap-start flex-col rounded-2xl bg-linear-to-br from-plum to-[#3f1656] p-4 text-white">
            <span aria-hidden="true" className="text-2xl">★</span>
            <p className="mt-1 font-display text-lg leading-tight font-bold break-words">{m.title}</p>
            <p className="mt-1 text-sm text-white/80">{m.detail}</p>
            <button type="button" onClick={() => share(m)} aria-label={`Share: ${m.title}`} className="mt-auto rounded-xl bg-white py-2 font-semibold text-plum">
              Share
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-ink/70">The shared picture hides amounts and your name unless you tick them.</p>
      {([['Show amounts', amounts, setAmounts], ['Show profile name', named, setNamed]] as const).map(([label, on, set]) => (
        <label key={label} className="mr-5 inline-flex items-center gap-2 py-2 text-sm">
          <input type="checkbox" className="size-5 accent-plum" checked={on} onChange={(e) => set(e.target.checked)} />
          {label}
        </label>
      ))}
      <p role="status" className="text-sm font-medium text-money-in">{message}</p>
    </section>
  )
}
