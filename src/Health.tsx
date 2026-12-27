import { health, MIN_MONTHS, type HealthEntry } from './health'
import type { Mode } from './db'

export default function HealthCard({ mode, entries }: { mode: Mode; entries: HealthEntry[] }) {
  const result = health(mode, entries)
  if (!result) {
    return (
      <p className="mt-3 rounded-xl bg-lilac p-3 text-sm">
        A health score needs at least {MIN_MONTHS} months of transactions with money coming in.
      </p>
    )
  }
  return (
    <section className="mt-3 rounded-3xl border border-lilac bg-white p-4 shadow-sm">
      <h2 className="text-sm font-medium text-ink/70">Financial health</h2>
      <div className="mt-2 flex items-center gap-4">
        <div className="relative size-24 shrink-0">
          <svg aria-hidden="true" viewBox="0 0 36 36" className="size-full -rotate-90" fill="none" strokeWidth="3">
            <circle cx="18" cy="18" r="15.9155" className="stroke-lilac" />
            {result.score > 0 && (
              <circle cx="18" cy="18" r="15.9155" className="animate-ring stroke-plum" strokeLinecap="round" strokeDasharray={`${result.score} 100`} />
            )}
          </svg>
          <p className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold text-plum">{result.score}</span>
            <span className="text-[11px] text-ink/70">out of 100</span>
          </p>
        </div>
        <div className="min-w-0">
          <p className="font-display text-lg font-bold">{result.personality.name}</p>
          <p className="text-sm">{result.personality.reason}</p>
        </div>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer py-1 font-medium text-plum">How this is worked out</summary>
        <ul className="mt-1 divide-y divide-lilac">
          {result.factors.map((f) => (
            <li key={f.name} className="py-2">
              <div className="flex justify-between gap-3 font-medium"><span>{f.name}</span><span>{f.points} / {f.weight}</span></div>
              <p>{f.detail}</p>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-ink/70">This is a simple guide based only on your uploaded statements. It is not a credit score.</p>
      </details>
    </section>
  )
}
