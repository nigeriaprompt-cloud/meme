import { useState } from 'react'
import type { Txn } from './leaks'
import { answer, questions, type QuestionId } from './questions'

const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleString('en-NG', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export default function Ask({ entries, year, money }: { entries: Txn[]; year: number; money: (minor: number) => string }) {
  const [asked, setAsked] = useState<QuestionId>()
  const [picked, setPeriod] = useState('')
  const months = [...new Set(entries.map((e) => e.date.slice(0, 7)))].sort()
  const month = months.includes(picked) ? picked : ''
  const result = asked && answer(
    asked,
    month ? entries.filter((e) => e.date.startsWith(month)) : entries,
    month ? monthName(month) : String(year),
    money,
  )

  return (
    <section className="mt-3 rounded-3xl border border-lilac bg-white p-4 shadow-sm">
      <h2 className="font-semibold">Ask about your money</h2>
      <select aria-label="Period" className="mt-2 block rounded-xl border border-ink/20 bg-white px-3 py-2 text-sm" value={month} onChange={(e) => setPeriod(e.target.value)}>
        <option value="">All of {year}</option>
        {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
      </select>
      <div className="mt-3 flex flex-wrap gap-2">
        {questions.map((q) => (
          <button key={q.id} type="button" aria-pressed={asked === q.id} onClick={() => setAsked(q.id)}
            className={`rounded-full px-3 py-2 text-sm font-medium ${asked === q.id ? 'bg-plum text-white' : 'bg-lilac text-plum'}`}>
            {q.label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {result && (
          <div className="mt-3 text-sm">
            <p className="font-medium">{result.summary}</p>
            {result.lines.length > 0 && <ul className="mt-2 space-y-1">{result.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
            {result.evidence.length > 0 && (
              <details key={`${asked}-${month}`} className="mt-2">
                <summary className="cursor-pointer py-1 font-medium text-plum">
                  Show {result.evidence.length === 1 ? 'the transaction' : `${result.evidence.length} transactions`}
                </summary>
                <ul className="mt-1 divide-y divide-lilac">
                  {result.evidence.map((e) => (
                    <li key={e.id} className="flex justify-between gap-3 py-1">
                      <span className="min-w-0 break-words">{e.date} · {e.description}</span>
                      <span>{money(e.amountMinor)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
