import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { categories, categorise, payeeKey } from './categories'
import { db, setCategory, type Profile } from './db'

const PAGE = 50
const field = 'w-full rounded-xl border border-ink/20 bg-white px-3 py-2'
const monthName = (ym: string) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export default function Transactions({ profile }: { profile: Profile }) {
  const stored = useLiveQuery(async () => ({
    rows: await db.transactions.where('profileId').equals(profile.id).toArray(),
    rules: await db.rules.where('profileId').equals(profile.id).toArray(),
  }), [profile.id])
  const [search, setSearch] = useState('')
  const [month, setMonth] = useState('')
  const [category, setFilter] = useState('')
  const [direction, setDirection] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<number>()
  const [similar, setSimilar] = useState(true)
  const [error, setError] = useState('')

  const all = useMemo(
    () => (stored ? categorise(profile.mode, stored.rows, stored.rules).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id) : []),
    [stored, profile.mode],
  )

  if (!stored) return <p role="status" className="mt-10 text-center text-ink/70">Loading…</p>
  if (!all.length) {
    return (
      <section className="mt-6 rounded-3xl border border-lilac bg-white px-6 py-12 text-center">
        <h2 className="text-lg font-semibold">No transactions yet</h2>
        <a href="#upload" className="mt-4 inline-block rounded-xl bg-plum px-5 py-3 font-semibold text-white">Upload a statement</a>
      </section>
    )
  }

  const money = new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency })
  const q = search.trim().toLowerCase()
  const shown = all.filter((t) =>
    (!q || t.description.toLowerCase().includes(q)) &&
    (!month || t.date.startsWith(month)) &&
    (!category || t.category === category) &&
    (!direction || t.direction === direction))
  const other = all.filter((t) => t.category === 'Other').length
  const filter = (set: (v: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value)
    setLimit(PAGE)
    setOpen(undefined)
  }

  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <input type="search" aria-label="Search descriptions" placeholder="Search" className={`${field} col-span-2 sm:col-span-3`}
          value={search} onChange={filter(setSearch)} />
        <select aria-label="Month" className={field} value={month} onChange={filter(setMonth)}>
          <option value="">All months</option>
          {[...new Set(all.map((t) => t.date.slice(0, 7)))].map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </select>
        <select aria-label="Category" className={field} value={category} onChange={filter(setFilter)}>
          <option value="">All categories</option>
          {categories[profile.mode].map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Money in or out" className={`${field} col-span-2 sm:col-span-1`} value={direction} onChange={filter(setDirection)}>
          <option value="">In and out</option>
          <option value="in">Money in</option>
          <option value="out">Money out</option>
        </select>
      </div>

      <p role="status" className="mt-3 text-sm text-ink/70">{shown.length} of {all.length} transactions</p>
      {other > 0 && category !== 'Other' && (
        <button className="py-1 text-sm font-medium text-plum underline" onClick={() => { setFilter('Other'); setLimit(PAGE) }}>
          {other} need a category
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-money-out">{error}</p>}

      {shown.length === 0 ? (
        <p className="mt-6 text-center text-ink/70">Nothing matches. Try clearing a filter.</p>
      ) : (
        <ul className="mt-2 divide-y divide-lilac overflow-hidden rounded-3xl border border-lilac bg-white">
          {shown.slice(0, limit).map((t) => {
            const key = payeeKey(t.description)
            const matches = key ? all.filter((o) => o.direction === t.direction && payeeKey(o.description) === key).length : 0
            return (
              <li key={t.id}>
                <button aria-expanded={open === t.id} onClick={() => { setOpen(open === t.id ? undefined : t.id); setSimilar(true) }}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">{t.description}</span>
                    <span className="block text-sm text-ink/70">{t.date}</span>
                    <span className="mt-1 inline-block rounded-full bg-lilac px-2 py-0.5 text-xs text-plum">{t.category}</span>
                  </span>
                  <span className={`font-semibold ${t.direction === 'in' ? 'text-money-in' : 'text-money-out'}`}>
                    {t.direction === 'in' ? '+' : '−'}{money.format(t.amountMinor / 100)}
                  </span>
                </button>
                {open === t.id && (
                  <div className="animate-rise space-y-2 bg-blush px-4 py-3">
                    {matches > 1 && (
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" className="size-5 accent-plum" checked={similar} onChange={(e) => setSimilar(e.target.checked)} />
                        Apply to all {matches} similar, and remember it
                      </label>
                    )}
                    <label className="block text-sm font-medium">
                      Change category
                      <select className={`${field} mt-1`} value={t.category}
                        onChange={(e) => {
                          setError('')
                          setCategory(t, e.target.value, similar && !!key).catch(() => setError('Could not save. Please try again.'))
                        }}>
                        {categories[profile.mode].map((c) => <option key={c}>{c}</option>)}
                      </select>
                    </label>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {shown.length > limit && (
        <button className="mt-4 w-full rounded-xl border border-plum py-3 font-semibold text-plum" onClick={() => setLimit(limit + PAGE)}>
          Show more
        </button>
      )}
    </>
  )
}
