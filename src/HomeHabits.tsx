import { charges, habits, people, type Activity } from './people'

/** The three answers asked for most, with a link to the detail. */
export default function HomeHabits({ entries, money }: { entries: Activity[]; money: (n: number) => string }) {
  const top = people(entries, 'out')[0]
  const h = habits(entries)
  const c = charges(entries)
  const hour = h.peakHour
  return (
    <section className="mt-4 rounded-3xl border border-lilac bg-white p-5 shadow-sm">
      <h2 className="font-semibold">Your habits</h2>
      <dl className="mt-2 space-y-2 text-sm">
        {top && (
          <div>
            <dt className="text-ink/70">You send to most often</dt>
            <dd className="font-medium break-words">{top.name}: {top.times} {top.times === 1 ? 'time' : 'times'}, {money(top.total)}</dd>
          </div>
        )}
        <div>
          <dt className="text-ink/70">You usually transact</dt>
          <dd className="font-medium">
            {h.perActiveDay.toFixed(1)} times a day when active
            {hour !== undefined && `, mostly around ${hour % 12 || 12}${hour < 12 ? 'am' : 'pm'}`}
          </dd>
        </div>
        <div>
          <dt className="text-ink/70">Charges</dt>
          <dd className="font-medium">{money(c.total)} in {c.named.length} charges</dd>
        </div>
      </dl>
      <a href="#insights" className="mt-3 inline-block py-2 font-medium text-plum underline">See people, timing and charges</a>
    </section>
  )
}
