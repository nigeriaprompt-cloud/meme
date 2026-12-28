import { formatMonth } from './dates'
import type { Activity } from './people'
import { revenueByMonth, topCustomers } from './revenue'
import { card } from './SpendingCharts'

const change = (value: number | undefined) =>
  value === undefined ? '' : `${value >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(value))}%`

/** trend: the whole year; entries: the period on screen. */
export default function Revenue({ trend, entries, period, money }: {
  trend: Activity[]
  entries: Activity[]
  period: string
  money: (minor: number) => string
}) {
  const months = revenueByMonth(trend)
  const max = Math.max(1, ...months.map((m) => m.amount))
  const customers = topCustomers(entries)
  const total = customers.reduce((s, c) => s + c.total, 0)
  const latest = months[months.length - 1]

  return (
    <>
      <section className={card}>
        <h2 className="text-lg font-semibold">Business revenue growth</h2>
        <p className="mt-1 text-sm text-ink/70">Money received in {period}</p>
        <p className="text-3xl font-bold break-words text-money-in">{money(total)}</p>
        {latest?.change !== undefined && (
          <p className="text-sm font-medium">{formatMonth(latest.month)}: {change(latest.change)} on the month before</p>
        )}
        {months.length === 0 && <p className="mt-2">No money received yet.</p>}
        <ul className="mt-3 space-y-2">
          {months.map((m) => (
            <li key={m.month} className="text-sm">
              <div className="flex flex-wrap justify-between gap-x-3">
                <span className="font-medium">{formatMonth(m.month)}</span>
                <span>{money(m.amount)} <span className={(m.change ?? 0) < 0 ? 'text-money-out' : 'text-money-in'}>{change(m.change)}</span></span>
              </div>
              <div className="mt-1 h-3 rounded-full bg-blush">
                <div className="h-full origin-left animate-grow-x rounded-full bg-plum" style={{ width: `${(m.amount / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
        {months.length > 1 && <p className="mt-2 text-xs text-ink/70">A month that is only partly uploaded will look lower.</p>}
      </section>

      {customers.length > 0 && (
        <section className={card}>
          <h2 className="text-lg font-semibold">Who sends you the most</h2>
          <ol className="mt-3 space-y-3">
            {customers.slice(0, 7).map((c, i) => (
              <li key={c.name} className="text-sm">
                <div className="flex justify-between gap-3">
                  <span className="min-w-0 font-medium break-words">{i + 1}. {c.name}</span>
                  <span>{money(c.total)}</span>
                </div>
                <div className="mt-1 h-3 rounded-full bg-blush">
                  <div className="h-full origin-left animate-grow-x rounded-full bg-[#e0669a]" style={{ width: `${(c.total / customers[0].total) * 100}%` }} />
                </div>
                <p className="mt-0.5 text-ink/70">
                  {c.times} {c.times === 1 ? 'payment' : 'payments'} · {c.share < 1 ? '<1' : Math.round(c.share)}% of revenue
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  )
}
