import { useState } from 'react'
import { formatDate, formatMonth } from './dates'
import { charges, habits, monthlyTop, people, walletMoves, type Activity, type Person } from './people'

const card = 'mt-4 rounded-3xl border border-lilac bg-white p-4 shadow-sm'
const clock = (hour: number) => `${hour % 12 || 12}${hour < 12 ? 'am' : 'pm'}`

function Bars({ items }: { items: { label: string; count: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <ul className="mt-2 space-y-2 text-sm">
      {items.map((i) => (
        <li key={i.label}>
          <div className="flex justify-between gap-3"><span>{i.label}</span><span className="font-medium">{i.count}</span></div>
          <div className="mt-1 h-2 rounded-full bg-blush">
            <div className="h-2 rounded-full bg-plum" style={{ width: `${(i.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function PeopleView({ entries, money }: { entries: Activity[]; money: (n: number) => string }) {
  const [direction, setDirection] = useState<'out' | 'in'>('out')
  const [sort, setSort] = useState<'times' | 'total'>('times')
  const [limit, setLimit] = useState(5)
  const list: Person[] = people(entries, direction).sort((a, b) => b[sort] - a[sort] || b.total - a.total)
  const top = monthlyTop(entries)
  const moves = walletMoves(entries)
  const tab = 'flex-1 rounded-xl border border-plum py-2 font-medium text-plum aria-pressed:bg-plum aria-pressed:text-white'

  return (
    <>
      <div className="mt-4 flex gap-2">
        <button className={tab} aria-pressed={direction === 'out'} onClick={() => { setDirection('out'); setLimit(5) }}>You sent to</button>
        <button className={tab} aria-pressed={direction === 'in'} onClick={() => { setDirection('in'); setLimit(5) }}>You got from</button>
      </div>
      <select aria-label="Order people by" className="mt-2 w-full rounded-xl border border-ink/20 bg-white px-3 py-2"
        value={sort} onChange={(e) => setSort(e.target.value as 'times' | 'total')}>
        <option value="times">Most times first</option>
        <option value="total">Most money first</option>
      </select>
      {list.length === 0 && <p className="mt-4 text-center text-ink/70">Nothing in this period.</p>}
      <ol className="mt-1">
        {list.slice(0, limit).map((p, i) => (
          <li key={p.name} className={card}>
            <h2 className="font-semibold break-words">{i + 1}. {p.name}</h2>
            <p className="mt-1"><strong>{p.times} {p.times === 1 ? 'time' : 'times'}</strong> · {money(p.total)}</p>
            <p className="mt-1 text-sm text-ink/70">
              Usual amount {money(p.usual)} · largest {money(p.largest)}
            </p>
            <p className="text-sm text-ink/70">
              Up to {p.mostInADay} a day · about {(p.times / p.months).toFixed(1)} a month, in {p.months} {p.months === 1 ? 'month' : 'months'}
            </p>
            <details className="mt-1 text-sm">
              <summary className="cursor-pointer py-1 font-medium text-plum">See payments</summary>
              <ul className="divide-y divide-lilac">
                {p.payments.slice(0, 100).map((e) => (
                  <li key={e.id} className="flex justify-between gap-3 py-1">
                    <span>{formatDate(e.date)}{e.time ? `, ${e.time}` : ''}</span><span>{money(e.amountMinor)}</span>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ol>
      {list.length > limit && (
        <button className="mt-3 w-full rounded-xl border border-plum py-3 font-semibold text-plum" onClick={() => setLimit(limit + 20)}>
          Show more ({list.length - limit})
        </button>
      )}

      {top.length > 0 && (
        <section className={card}>
          <h2 className="font-semibold">Biggest recipient each month</h2>
          <ul className="mt-2 divide-y divide-lilac text-sm">
            {top.map((m) => (
              <li key={m.month} className="py-2">
                <p className="font-medium">{formatMonth(m.month)}</p>
                <p className="break-words">{m.most.name}: {money(m.most.total)} in {m.most.times} {m.most.times === 1 ? 'payment' : 'payments'}</p>
                <p className="break-words text-ink/70">
                  Largest single payment: {money(m.biggest.amountMinor)}, {m.biggest.description}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {moves.length > 0 && (
        <p className="mt-3 rounded-xl bg-lilac p-3 text-sm">
          {moves.length} wallet moves (OWealth or auto-save) were left out, so money is not counted twice.
        </p>
      )}
    </>
  )
}

export function TimingView({ entries }: { entries: Activity[] }) {
  const h = habits(entries)
  if (!h.count) return <p className="mt-4 text-center text-ink/70">Nothing in this period.</p>
  return (
    <>
      <section className={card}>
        <h2 className="font-semibold">How often</h2>
        <p className="mt-1">{h.count} transactions on {h.activeDays} days, about <strong>{h.perActiveDay.toFixed(1)} a day</strong> on days you transact.</p>
        <p className="mt-1">Busiest day: <strong>{formatDate(h.busiest.date)}</strong> with {h.busiest.count}.</p>
      </section>
      <section className={card}>
        <h2 className="font-semibold">What time</h2>
        {h.peakHour === undefined ? (
          <p className="mt-1 text-sm">
            No times were found. Your file may not include them, or you imported it before times were read: delete it under Upload and add it again.
          </p>
        ) : (
          <>
            <p className="mt-1">Most often around <strong>{clock(h.peakHour)}</strong>.</p>
            {h.timed < h.count && <p className="text-sm text-ink/70">Only {h.timed} of {h.count} have a time.</p>}
            <Bars items={h.parts} />
          </>
        )}
      </section>
      <section className={card}>
        <h2 className="font-semibold">Which day of the week</h2>
        <Bars items={h.weekdays.map((d) => ({ label: d.day, count: d.count }))} />
      </section>
    </>
  )
}

export function ChargesView({ entries, money }: { entries: Activity[]; money: (n: number) => string }) {
  const c = charges(entries)
  const row = 'flex justify-between gap-3 py-1'
  return (
    <>
      <section className={card}>
        <h2 className="text-sm text-ink/70">Charges in your statement</h2>
        <p className="text-3xl font-bold break-words">{money(c.total)}</p>
        <p className="text-sm">{c.named.length} charges, including stamp duty, transfer fees, VAT and alerts.</p>
        {c.kinds.length > 0 && (
          <ul className="mt-3 divide-y divide-lilac text-sm">
            {c.kinds.map((k) => (
              <li key={k.name} className={row}><span className="break-words">{k.name} × {k.count}</span><span>{money(k.total)}</span></li>
            ))}
          </ul>
        )}
      </section>
      {c.months.length > 0 && (
        <section className={card}>
          <h2 className="font-semibold">Month by month</h2>
          <ul className="mt-2 divide-y divide-lilac text-sm">
            {c.months.map((m) => (
              <li key={m.month} className={row}><span>{formatMonth(m.month)} ({m.count})</span><span>{money(m.total)}</span></li>
            ))}
          </ul>
        </section>
      )}
      {c.possible.length > 0 && (
        <section className={card}>
          <h2 className="font-semibold">Possible hidden charges: {money(c.possibleTotal)}</h2>
          <p className="mt-1 text-sm text-ink/70">
            Small unnamed debits beside a bigger payment. This is a guess, so they are not in the total above.
          </p>
          <ul className="mt-2 divide-y divide-lilac text-sm">
            {c.possible.slice(0, 100).map((e) => (
              <li key={e.id} className={row}><span className="break-words">{formatDate(e.date)} · {e.description}</span><span>{money(e.amountMinor)}</span></li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
