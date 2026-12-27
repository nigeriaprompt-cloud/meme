import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { totals } from './calc'
import { formatDate } from './dates'
import { readImports } from './db'
import { consolidated, latestAccounts, movements, type Activity } from './movements'

const card = 'mt-4 rounded-3xl border border-lilac bg-white p-5 shadow-sm'
const STATUS = { reconciled: 'Reconciled', 'reconciled-pots': 'Reconciled', mismatch: 'Does not reconcile', unchecked: 'Not checked' }

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 py-1">
      <dt className="text-ink/70">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  )
}

export default function Accounts({ profileId, rows, all, period, money }: {
  profileId: number
  rows: Activity[] // the period on screen
  all: Activity[] // everything, so that evidence can be found across periods
  period: string
  money: (minor: number) => string
}) {
  const imports = useLiveQuery(() => readImports(profileId), [profileId])
  const [shown, setShown] = useState(20)
  const accounts = latestAccounts(imports ?? [])
  const m = movements(rows, all, accounts)
  if (!accounts.length && !m.unmatched.length) return null
  const t = totals(rows)
  const total = consolidated(accounts)
  const line = (r: Activity) => `${formatDate(r.date)} · ${r.account} · ${r.description}`

  return (
    <>
      <section className={card}>
        <h2 className="font-semibold">Your money and your accounts, {period}</h2>
        <dl className="mt-2 text-sm">
          <Row label="External income" value={money(t.income)} />
          <Row label="External spending" value={money(t.spending)} />
          <Row label={`Moved between your accounts (${m.internal.count})`} value={money(m.internal.amount)} />
          <Row label="Put into savings" value={money(m.deposits)} />
          <Row label="Taken out of savings" value={money(m.withdrawals)} />
          <Row label="Interest earned (part of income)" value={money(m.interest)} />
          <Row label="Refunds (part of income)" value={money(m.refunds)} />
          <Row label="Bank fees (part of spending)" value={money(m.fees)} />
          <Row label="Loans received (not income)" value={money(t.borrowed)} />
          <Row label="Loan repayments (not spending)" value={money(t.repaid)} />
          <Row label="Reversed payments (not counted)" value={money(t.reversedIn)} />
          <Row label={`Unmatched lines (${m.unmatched.length})`} value={money(m.unmatched.reduce((s, r) => s + r.amountMinor, 0))} />
        </dl>
        {m.unmatched.length > 0 && (
          <p className="mt-2 rounded-xl bg-lilac p-3 text-sm">
            These look like moves to or from your own savings, but only one side is here, so they are unconfirmed and
            not counted as income or spending. If you have the other account's statement, upload it too.
          </p>
        )}
        {m.ownName.length > 0 && (
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer py-1 font-medium text-plum">
              {m.ownName.length} transfers in your own name: please check
            </summary>
            <p className="mt-1">
              These may be your accounts at other banks, but this statement cannot prove it, so they are still counted
              as income or spending. If one is yours, open it under Transactions and set it to Own transfer.
            </p>
            <ul className="mt-1 divide-y divide-lilac">
              {m.ownName.slice(0, shown).map((r, i) => (
                <li key={i} className="flex justify-between gap-3 py-1">
                  <span className="min-w-0 break-words">{line(r)}</span><span>{r.direction === 'in' ? '+' : '−'}{money(r.amountMinor)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        {m.matches.length > 0 && (
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer py-1 font-medium text-plum">Show the matching evidence</summary>
            <ul className="mt-1 divide-y divide-lilac">
              {m.matches.slice(0, shown).map((p, i) => (
                <li key={i} className="py-2">
                  <p className="flex justify-between gap-3 font-medium">
                    <span>{p.kind === 'accounts' ? 'Same reference and amount' : p.kind === 'wording' ? 'Same wording, amount and time' : 'Savings pots: same amount and time'}</span>
                    <span>{money(p.out.amountMinor)}</span>
                  </p>
                  <p className="break-words">Out: {line(p.out)}</p>
                  <p className="break-words">In: {line(p.in)}</p>
                  {p.kind === 'accounts' && <p className="break-all text-ink/70">Reference {p.out.ref}</p>}
                </li>
              ))}
            </ul>
            {m.matches.length > shown && (
              <button type="button" className="py-2 font-medium text-plum" onClick={() => setShown(shown + 100)}>
                Show more ({m.matches.length - shown} left)
              </button>
            )}
          </details>
        )}
      </section>

      {accounts.length > 0 && (
        <section className={card}>
          <h2 className="font-semibold">Account balances and reconciliation</h2>
          <ul className="mt-2 divide-y divide-lilac">
            {accounts.map((a) => (
              <li key={a.name} className="py-2 text-sm">
                <p className="flex justify-between gap-3 font-medium">
                  <span>{a.name}</span>
                  <span>{a.closingMinor === undefined ? 'Balance not stated' : money(a.closingMinor)}</span>
                </p>
                <p className="text-ink/70">{a.asOf ? `As of ${formatDate(a.asOf)}` : 'Date not stated'}</p>
                <p className={a.check.status === 'mismatch' ? 'text-money-out' : 'text-money-in'}>{STATUS[a.check.status]}</p>
                <p className="text-ink/70">{a.check.note}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm font-medium">
            {total.amount === undefined ? `No combined balance: ${total.reason}` : `Combined balance ${money(total.amount)} on ${formatDate(total.asOf!)}, for these accounts only.`}
          </p>
        </section>
      )}
    </>
  )
}
