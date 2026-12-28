// One hue family, darkest for the biggest share; the legend names each slice.
const SLICES = ['#4a1d63', '#6d2e8c', '#9a55b5', '#c2376b', '#e0669a', '#cdb4db']

/** A ring chart of the largest five items, with the rest grouped. Items must be largest first. */
export default function Donut({ items, label, money }: {
  items: { name: string; total: number }[]
  label: string
  money: (minor: number) => string
}) {
  const slices = items.length > 6
    ? [...items.slice(0, 5), { name: `${items.length - 5} others`, total: items.slice(5).reduce((s, i) => s + i.total, 0) }]
    : items
  const total = slices.reduce((s, i) => s + i.total, 0)
  let start = 0
  return (
    <>
      <svg viewBox="0 0 36 36" role="img" aria-label={`${label}; figures are listed below`} className="mx-auto mt-3 size-44 -rotate-90">
        {slices.map((s, i) => {
          const share = total ? (s.total / total) * 100 : 0
          const drawn = Math.max(share - 0.6, 0)
          const offset = -start
          start += share
          return <circle key={s.name} cx="18" cy="18" r="15.9155" fill="none" stroke={SLICES[i]} strokeWidth="4.5"
            strokeDasharray={`${drawn} ${100 - drawn}`} strokeDashoffset={offset} />
        })}
      </svg>
      <ol className="mt-4 space-y-2 text-sm">
        {slices.map((s, i) => (
          <li key={s.name} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: SLICES[i] }} />
            <span className="min-w-0 flex-1 font-medium break-words">{s.name}</span>
            <span className="text-right">{money(s.total)}<span className="block text-xs text-ink/70">{total ? Math.round((s.total / total) * 100) : 0}%</span></span>
          </li>
        ))}
      </ol>
    </>
  )
}
