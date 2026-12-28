import { useState } from 'react'
import { formatDate } from './dates'
import { setCategory, type Transaction } from './db'
import { accountOf, dismiss, unanswered } from './ownTransfers'

const SHOWN = 10

export default function OwnTransfers({ rows, money, onError }: {
  rows: (Transaction & { category: string })[]
  money: (minor: number) => string
  onError: (message: string) => void
}) {
  const [, setAnswered] = useState(0)
  const pairs = unanswered(rows)
  if (!pairs.length) return null

  async function yes(p: (typeof pairs)[number]) {
    onError('')
    try {
      await setCategory(p.out, 'Own transfer', false)
      await setCategory(p.in, 'Own transfer', false)
    } catch {
      onError('Could not save. Please try again.')
    }
  }
  const name = (r: (typeof rows)[number]) => (accountOf(r).startsWith('file ') ? 'another file' : accountOf(r))
  const button = 'flex-1 rounded-xl py-2 text-sm font-semibold'

  return (
    <section className="mt-3 rounded-3xl border border-rose bg-white p-4">
      <h2 className="text-lg font-semibold">Did you move your own money?</h2>
      <p className="mt-1 text-sm">
        The same amount left one account and reached another. If both are yours, say so, or it counts twice.
        {pairs.length > SHOWN && ` Showing ${SHOWN} of ${pairs.length}.`}
      </p>
      <ul className="mt-2 divide-y divide-lilac">
        {pairs.slice(0, SHOWN).map((p) => (
          <li key={`${p.out.id}-${p.in.id}`} className="py-3">
            <p className="font-medium">{money(p.out.amountMinor)} on {formatDate(p.out.date)}</p>
            <p className="text-sm break-words text-ink/70">Out of {name(p.out)}: {p.out.description}</p>
            <p className="text-sm break-words text-ink/70">Into {name(p.in)}: {p.in.description}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" className={`${button} bg-plum text-white`} onClick={() => yes(p)}>Yes, both are mine</button>
              <button type="button" className={`${button} border border-plum text-plum`} onClick={() => { dismiss(p); setAnswered((n) => n + 1) }}>No</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
