import { categories, payeeKey } from './categories'
import { setCategory, type Profile, type Transaction } from './db'

const SHOWN = 10

/** Money whose purpose is unknown, grouped by sender or recipient so one answer covers them all. */
export default function Confirm({ profile, rows, money, onError }: {
  profile: Profile
  rows: (Transaction & { category: string })[]
  money: (minor: number) => string
  onError: (message: string) => void
}) {
  const groups = new Map<string, typeof rows>()
  for (const r of rows.filter((x) => x.category === 'To confirm')) {
    const key = `${r.direction}|${payeeKey(r.description) || r.id}`
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  if (!groups.size) return null
  const total = (list: typeof rows) => list.reduce((s, r) => s + r.amountMinor, 0)
  const list = [...groups].sort((a, b) => total(b[1]) - total(a[1]))

  async function answer(group: typeof rows, category: string) {
    onError('')
    try {
      if (payeeKey(group[0].description)) await setCategory(group[0], category, true)
      else for (const r of group) await setCategory(r, category, false)
    } catch {
      onError('Could not save. Please try again.')
    }
  }

  return (
    <section className="mt-3 rounded-3xl border border-rose bg-white p-4">
      <h2 className="text-lg font-semibold">What were these?</h2>
      <p className="mt-1 text-sm">
        They are not counted until you say. Your answer is remembered for next time.
        {list.length > SHOWN && ` Showing the ${SHOWN} largest of ${list.length}.`}
      </p>
      <ul className="mt-2 divide-y divide-lilac">
        {list.slice(0, SHOWN).map(([key, group]) => (
          <li key={key} className="py-3">
            <p className="font-medium break-words">{group[0].description}</p>
            <p className="text-sm text-ink/70">
              {group[0].direction === 'in' ? 'Received' : 'Paid'} {money(total(group))}
              {group.length > 1 && ` in ${group.length} transactions`}
            </p>
            <select aria-label={`What was ${group[0].description}?`} value="" onChange={(e) => answer(group, e.target.value)}
              className="mt-1 w-full rounded-xl border border-ink/20 bg-white px-3 py-2">
              <option value="" disabled>Choose what it was…</option>
              {categories[profile.mode].filter((c) => c !== 'To confirm').map((c) => <option key={c}>{c}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </section>
  )
}
