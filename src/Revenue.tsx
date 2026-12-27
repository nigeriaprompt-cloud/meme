import { formatMonth } from './dates'
import type { Month } from './growth'
import { people, type Activity } from './people'
import { card } from './SpendingCharts'

type Money = (minor: number) => string
const short = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })
const changeText = (change: number) => `${change > 0 ? '▲' : change < 0 ? '▼' : '■'} ${Math.abs(change)}%`

export function Growth({ months, money }: { months: Month[]; money: Money }) {
  const max = Math.max(1, ...months.map((m) => m.amount))
  const x = (i: number) => (months.length === 1 ? 160 : 14 + (i * 292) / (months.length - 1))
  const y = (v: number) => 130 - (v / max) * 112
  const line = months.map((m, i) => `${i ? 'L' : 'M'}${x(i)} ${y(m.amount)}`).join(' ')
  const latest = [...months].reverse().find((m) => m.change !== undefined)
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Revenue growth</h2>
      {latest ? (
        <p className="mt-1 text-sm">
          <strong className={latest.change! < 0 ? 'text-money-out' : 'text-money-in'}>{changeText(latest.change!)}</strong> in {formatMonth(latest.month)} against the month before
        </p>
      ) : <p className="mt-1 text-sm">Two full months are needed to show growth.</p>}
      <svg viewBox="0 0 320 150" role="img" aria-label="Revenue for each month; the figures are listed below." className="mt-2 w-full">
        {[18, 74, 130].map((g) => <line key={g} x1="14" x2="306" y1={g} y2={g} className="stroke-lilac" />)}
        <path d={`${line} L${x(months.length - 1)} 130 L${x(0)} 130Z`} className="fill-plum/10" />
        <path d={line} fill="none" strokeWidth="2.5" strokeLinejoin="round" className="stroke-plum" />
        {months.map((m, i) => (
          <g key={m.month}>
            <circle cx={x(i)} cy={y(m.amount)} r="4" className={m.partial ? 'fill-white stroke-plum' : 'fill-plum stroke-white'} strokeWidth="2">
              <title>{`${formatMonth(m.month)}: ${money(m.amount)}`}</title>
            </circle>
            <text x={x(i)} y="145" textAnchor="middle" className="fill-ink/70 text-[9px]">{short(m.month)}</text>
          </g>
        ))}
      </svg>
      <ul className="mt-2 divide-y divide-lilac text-sm">
        {[...months].reverse().map((m) => (
          <li key={m.month} className="flex items-center justify-between gap-2 py-2">
            <span className="min-w-0">{formatMonth(m.month)}{m.partial && ' (so far)'}</span>
            <span className="text-right">
              <span className="block font-medium">{money(m.amount)}</span>
              {m.change !== undefined && <span className={m.change < 0 ? 'text-money-out' : 'text-money-in'}>{changeText(m.change)}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** How much of the revenue depends on the three biggest payers. */
export function Concentration({ entries }: { entries: Activity[] }) {
  const list = people(entries, 'in').sort((a, b) => b.total - a.total)
  const all = entries.reduce((s, e) => s + e.amountMinor, 0)
  if (!all || list.length < 2) return null
  const share = Math.round((list.slice(0, 3).reduce((s, p) => s + p.total, 0) / all) * 100)
  return (
    <section className={`${card} flex items-center gap-4`}>
      <svg aria-hidden="true" viewBox="0 0 36 36" className="size-24 shrink-0 -rotate-90" fill="none" strokeWidth="4">
        <circle cx="18" cy="18" r="15.9155" className="stroke-lilac" />
        <circle cx="18" cy="18" r="15.9155" className="animate-ring stroke-plum" strokeDasharray={`${share} 100`} />
      </svg>
      <div>
        <h2 className="text-lg font-semibold">{share}% from your top 3</h2>
        <p className="text-sm text-ink/70">The share of revenue that came from your three biggest payers.</p>
      </div>
    </section>
  )
}
