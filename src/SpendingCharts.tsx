import { useState } from 'react'
import { formatDate, formatMonth } from './dates'
import { dayPeople, habits, people, type Activity } from './people'

type Money = (minor: number) => string
export const card = 'mt-4 rounded-3xl border border-lilac bg-white p-5 shadow-sm'

// One hue, light to dark: a darker day means more money sent.
const SHADES = ['bg-[#f3ecf6] text-ink', 'bg-[#dcc3e8] text-ink', 'bg-[#bb8fd1] text-ink', 'bg-[#87489f] text-white', 'bg-[#4a1d63] text-white']
const initials = (name: string) => name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()
const times = (n: number) => `${n} ${n === 1 ? 'time' : 'times'}`
const clock = (h: number) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`

export function Calendar({ direction, entries, month, months, onMonth, day, onDay, money }: {
  direction: 'in' | 'out'
  entries: Activity[] // payments in that direction only
  month: string
  months: string[]
  onMonth: (m: string) => void
  day: string
  onDay: (d: string) => void
  money: Money
}) {
  const totals = new Map<string, number>()
  for (const e of entries) if (e.date.startsWith(month)) totals.set(e.date, (totals.get(e.date) ?? 0) + e.amountMinor)
  // Shades follow the ranking of days, so one huge payment does not wash out the rest.
  const ranked = [...totals.values()].sort((a, b) => a - b)
  const shade = (v: number) => (v ? 1 + Math.min(3, Math.floor((ranked.indexOf(v) / ranked.length) * 4)) : 0)
  const [y, m] = month.split('-').map(Number)
  const blank = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const at = months.indexOf(month)
  const list = day.startsWith(month) ? dayPeople(entries, day, direction) : []
  const arrow = 'size-9 rounded-full bg-lilac font-bold text-plum disabled:opacity-40'

  return (
    <section className={`${card} max-sm:px-3`}>
      <h2 className="text-lg font-semibold">{direction === 'in' ? 'Who paid you, day by day' : 'Who you paid, day by day'}</h2>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" aria-label="Previous month" className={arrow} disabled={at <= 0} onClick={() => onMonth(months[at - 1])}>‹</button>
        <p className="font-medium">{formatMonth(month)}</p>
        <button type="button" aria-label="Next month" className={arrow} disabled={at >= months.length - 1} onClick={() => onMonth(months[at + 1])}>›</button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} aria-hidden="true" className="text-ink/70">{d}</span>)}
        {Array.from({ length: blank }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, '0')}`
          const total = totals.get(date) ?? 0
          return (
            <button key={date} type="button" disabled={!total} aria-pressed={day === date} onClick={() => onDay(date)}
              aria-label={`${i + 1}: ${formatDate(date)}, ${total ? money(total) : 'nothing'}`}
              className={`aspect-square rounded-lg font-medium aria-pressed:outline-3 aria-pressed:outline-rose ${SHADES[shade(total)]}`}>
              {i + 1}
            </button>
          )
        })}
      </div>
      <p className="mt-2 flex items-center justify-end gap-1 text-xs text-ink/70">
        Less {SHADES.slice(1).map((s) => <span key={s} className={`size-3 rounded-sm ${s}`} />)} More
      </p>

      <div aria-live="polite">
        {list.length > 0 && (
          <div className="mt-3 border-t border-lilac pt-3">
            <h3 className="font-semibold">{formatDate(day)}: {money(list.reduce((s, p) => s + p.total, 0))}</h3>
            <ul key={day} className="mt-2 animate-rise space-y-2">
              {list.map((p) => (
                <li key={p.name} className="flex items-center gap-3 text-sm">
                  <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lilac font-semibold text-plum">{initials(p.name)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium break-words">{p.name}</span>
                    <span className="text-ink/70">
                      {p.payments.map((e) => e.time).filter(Boolean).reverse().join(', ') || times(p.times)}
                    </span>
                  </span>
                  <span className="font-semibold">{money(p.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

export function Recipients({ direction, entries, period, money }: { direction: 'in' | 'out'; entries: Activity[]; period: string; money: Money }) {
  const [order, setOrder] = useState<'total' | 'times'>('total')
  const list = people(entries, direction).sort((a, b) => b[order] - a[order] || b.total - a.total)
  const max = Math.max(1, ...list.map((p) => p.total))
  const owners = entries.flatMap((e) => ('owner' in e && typeof e.owner === 'string' ? [e.owner] : []))
  const isOwnName = (name: string) => owners.some((o) => name.toLowerCase().split(' ').filter((w) => o.split(' ').includes(w)).length >= 2)
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">{direction === 'in' ? 'Who sends you the most' : 'Where most of it goes'}, {period}</h2>
      <div className="mt-2 flex gap-2">
        {([['total', 'Most money'], ['times', 'Most times']] as const).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={order === value} onClick={() => setOrder(value)}
            className="rounded-full bg-lilac px-3 py-1.5 text-sm font-medium text-plum aria-pressed:bg-plum aria-pressed:text-white">
            {label}
          </button>
        ))}
      </div>
      <ol className="mt-3 space-y-4">
        {list.slice(0, 7).map((p, i) => (
          <li key={p.name} className="flex gap-3">
            <span aria-hidden="true" className={`flex size-11 shrink-0 items-center justify-center rounded-full font-semibold ${i === 0 ? 'bg-plum text-white ring-4 ring-lilac' : 'bg-lilac text-plum'}`}>
              {initials(p.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex justify-between gap-2 text-sm">
                <span className="min-w-0 font-medium break-words">{p.name}</span>
                <span className="font-semibold">{money(p.total)}</span>
              </p>
              <div className="mt-1 h-2.5">
                <div className="h-full origin-left animate-grow-x rounded-r-full bg-linear-to-r from-[#4a1d63] to-[#87489f]" style={{ width: `${Math.max((p.total / max) * 100, 2)}%` }} />
              </div>
              <p className="mt-1 text-xs text-ink/70">
                {times(p.times)} · usually {money(p.usual)}{isOwnName(p.name) && ' · looks like your own name'}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <a href="#insights" className="mt-3 inline-block py-2 text-sm font-medium text-plum underline">{direction === 'in' ? 'See everyone who paid you' : 'See everyone you paid'}</a>
    </section>
  )
}

/** A 24-hour dial: the longer the petal, the more payments in that hour. */
export function Clock({ entries, title }: { entries: Activity[]; title: string }) {
  const h = habits(entries)
  const hours = Array.from({ length: 24 }, (_, i) => entries.filter((e) => e.time && Number(e.time.slice(0, 2)) === i).length)
  const max = Math.max(...hours)
  if (!max) return null
  const peak = hours.indexOf(max)
  const point = (angle: number, r: number) => `${(100 + r * Math.sin(angle)).toFixed(1)} ${(100 - r * Math.cos(angle)).toFixed(1)}`
  const petal = (i: number, r: number) => {
    const a = ((i + 0.08) / 24) * 2 * Math.PI
    const b = ((i + 0.92) / 24) * 2 * Math.PI
    return `M${point(a, 28)} L${point(a, r)} A${r} ${r} 0 0 1 ${point(b, r)} L${point(b, 28)} A28 28 0 0 0 ${point(a, 28)}Z`
  }
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <svg viewBox="0 0 200 200" role="img" aria-label={`Payments by hour of day. Busiest around ${clock(peak)}, with ${max} payments.`} className="mx-auto mt-2 w-full max-w-72">
        {[46, 64, 82].map((r) => <circle key={r} cx="100" cy="100" r={r} fill="none" className="stroke-lilac" />)}
        {hours.map((n, i) => n > 0 && (
          <path key={i} d={petal(i, 28 + Math.max((n / max) * 54, 3))} className={i === peak ? 'fill-rose' : 'fill-plum'}>
            <title>{`${clock(i)}: ${n}`}</title>
          </path>
        ))}
        {[['12am', 100, 9], ['6am', 188, 103], ['12pm', 100, 197], ['6pm', 12, 103]].map(([label, x, y]) => (
          <text key={label} x={x} y={y} textAnchor="middle" className="fill-ink/70 text-[9px]">{label}</text>
        ))}
        <text x="100" y="100" textAnchor="middle" className="fill-plum text-[15px] font-bold">{clock(peak)}</text>
        <text x="100" y="112" textAnchor="middle" className="fill-ink/70 text-[8px]">busiest</text>
      </svg>
      <p className="mt-1 text-center text-sm">
        About <strong>{h.perActiveDay.toFixed(1)} transactions a day</strong> on days you transact.
      </p>
    </section>
  )
}

export function Weekdays({ entries, money }: { entries: Activity[]; money: Money }) {
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const totals = names.map((_, i) => entries.filter((e) => new Date(`${e.date}T00:00:00Z`).getUTCDay() === i).reduce((s, e) => s + e.amountMinor, 0))
  const max = Math.max(1, ...totals)
  const top = totals.indexOf(Math.max(...totals))
  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Your heaviest day of the week</h2>
      <p className="mt-1 text-sm">{['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][top]}: {money(totals[top])}</p>
      <ul className="mt-3 flex items-end gap-2">
        {names.map((n, i) => (
          <li key={n} className="flex-1 text-center text-xs" title={`${n}: ${money(totals[i])}`}>
            <span className="flex h-24 items-end justify-center">
              <span className={`w-full max-w-6 origin-bottom animate-grow-y rounded-t-full ${i === top ? 'bg-plum' : 'bg-[#bb8fd1]'}`} style={{ height: `${Math.max((totals[i] / max) * 100, 2)}%` }} />
            </span>
            <span className="mt-1 block">{n}</span>
            <span className="sr-only">{money(totals[i])}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
