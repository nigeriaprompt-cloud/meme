import { formatDate, formatMonth } from './dates'
import { useEffect } from 'react'
import { byCategory, inYear, largest, monthly, totals } from './calc'
import type { Profile } from './db'
import { useEntries } from './useEntries'

const section = 'mt-4 rounded-3xl border border-lilac bg-white p-5 print:mt-3 print:rounded-none print:border-0 print:border-t print:px-0'
export default function Report({ profile, year }: { profile: Profile; year: number }) {
  const all = useEntries(profile)

  // Browsers use the page title as the suggested PDF file name.
  useEffect(() => {
    const before = document.title
    document.title = `MEME ${year} report - ${profile.name}`
    return () => {
      document.title = before
    }
  }, [year, profile.name])

  if (!all) return <p role="status" className="mt-10 text-center text-ink/70">Loading…</p>
  const rows = inYear(all, year)
  const back = <a href="#home" className="inline-block py-2 font-medium text-plum print:hidden">← Back to Home</a>
  if (!rows.length) return <>{back}<p className="mt-4">There are no transactions for {year}.</p></>

  const format = new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency })
  const money = (minor: number) => format.format(minor / 100)
  const t = totals(rows)
  const months = monthly(rows).filter((m) => m.count > 0)
  const dates = rows.map((r) => r.date).sort()
  const unknown = rows.filter((r) => r.category === 'Other')
  const spendWord = profile.mode === 'business' ? 'Expenses' : 'Spending'
  const summary = ([
    ['Money in', t.income], [spendWord, t.spending], [t.surplus < 0 ? 'Spending above income' : 'Income above spending', Math.abs(t.surplus)],
    ['Saved or invested', t.saved], ['Taken from savings', t.savingsWithdrawn],
    ['Loans received', t.borrowed], ['Loan repayments', t.repaid],
    ['Moved to own accounts', t.ownTransferOut], ['Received from own accounts', t.ownTransferIn],
  ] as [string, number][]).filter(([, v], i) => i < 3 || v)

  return (
    <>
      {back}
      <button onClick={() => window.print()} className="mt-2 w-full rounded-xl bg-plum py-3 font-semibold text-white print:hidden">
        Save as PDF
      </button>
      <p className="mt-2 text-sm text-ink/70 print:hidden">In the print window, choose “Save as PDF”.</p>

      <section className={section}>
        <h2 className="text-xl font-bold">{profile.name}: {year} annual report</h2>
        <p className="mt-1 text-sm text-ink/70">
          {rows.length} transactions from {formatDate(dates[0])} to {formatDate(dates[dates.length - 1])}, with data in {months.length} of 12 months.
        </p>
        {months.length < 12 && <p className="mt-1 text-sm font-medium">This is not a full year, so totals cover only the data uploaded.</p>}
        <dl className="mt-3 space-y-1">
          {summary.map(([label, v]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt>{label}</dt>
              <dd className="font-semibold">{money(v)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={section}>
        <h2 className="font-semibold">Month by month</h2>
        <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label="Monthly figures">
          <table className="w-full text-right text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-lilac">
                <th className="py-1 text-left">Month</th><th className="pl-2">Money in</th><th className="pl-2">{spendWord}</th><th className="pl-2">Difference</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month} className="border-b border-lilac/60">
                  <th className="py-1 text-left font-medium">{formatMonth(m.month)}</th>
                  <td className="pl-2">{money(m.income)}</td><td className="pl-2">{money(m.spending)}</td><td className="pl-2">{money(m.surplus)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {([['out', `${spendWord} by category`, t.spending], ['in', 'Money in by category', t.income]] as const).map(([direction, title, total]) => total > 0 && (
        <section key={direction} className={`${section} break-inside-avoid`}>
          <h2 className="font-semibold">{title}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {byCategory(rows, direction).map((c) => (
              <li key={c.category} className="flex justify-between gap-3">
                <span>{c.category} ({c.count})</span>
                <span className="text-right">{money(c.amount)} · {c.amount / total < 0.001 ? '<0.1' : ((c.amount / total) * 100).toFixed(1)}%</span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {t.spending > 0 && (
        <section className={`${section} break-inside-avoid`}>
          <h2 className="font-semibold">Largest {spendWord.toLowerCase()}</h2>
          <ol className="mt-2 space-y-1 text-sm">
            {largest(rows, 'out', 10).map((r) => (
              <li key={r.id} className="flex justify-between gap-3">
                <span className="min-w-0 break-words">{formatDate(r.date)} · {r.description}</span>
                <span>{money(r.amountMinor)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className={`${section} break-inside-avoid text-sm text-ink/70`}>
        <h2 className="font-semibold text-ink">How this was calculated</h2>
        <p className="mt-1">Own transfers, savings and loans are not counted as income or spending. Refunds count as money in.</p>
        {unknown.length > 0 && <p className="mt-1">{unknown.length} transactions are still marked “Other”. Categorise them for a clearer report.</p>}
        <p className="mt-1">Based only on the uploaded statements. This is not audited accounting or tax advice.</p>
      </section>
    </>
  )
}
