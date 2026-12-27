import { statementCheck, type Entry } from './calc'

/** Shows how the headline figures follow from the statement's own totals. */
export default function StatementCheck({ entries, money }: { entries: Entry[]; money: (n: number) => string }) {
  const c = statementCheck(entries)
  if (!c.movedIn && !c.movedOut) return null
  const signed = (n: number) => (n < 0 ? `−${money(-n)}` : money(n))
  const block = (title: string, moneyIn: number, out: number) => (
    <div className="mt-3">
      <h3 className="text-sm font-medium">{title}</h3>
      <dl className="text-sm">
        {([['In', moneyIn], ['Out', out], ['Difference', moneyIn - out]] as const).map(([label, v]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-ink/70">{label}</dt>
            <dd className="font-medium">{signed(v)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
  const gap = c.surplus - c.difference
  return (
    <section className="mt-4 rounded-3xl border border-lilac bg-white p-5 shadow-sm">
      <h2 className="font-semibold">Check against your statement</h2>
      {block('Every line in your file', c.allIn, c.allOut)}
      {block('Your own money moving (wallet, savings, loans, reversals)', c.movedIn, c.movedOut)}
      {block('Counted as income and spending', c.income, c.spending)}
      {gap !== 0 && (
        <p className="mt-3 rounded-xl bg-lilac p-3 text-sm">
          {gap > 0
            ? `${money(gap)} more went out to your wallet, savings or loans than came back. So the headline is not all cash in your main balance.`
            : `${money(-gap)} more came from your wallet, savings or loans than went into them.`}
        </p>
      )}
    </section>
  )
}
