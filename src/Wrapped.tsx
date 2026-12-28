import { useMemo, useState } from 'react'
import { inYear } from './calc'
import type { Profile } from './db'
import Story from './Story'
import { useEntries } from './useEntries'
import { wrappedSlides } from './wrapped'

export default function Wrapped({ profile, year }: { profile: Profile; year: number }) {
  const all = useEntries(profile)
  const [showAmounts, setShowAmounts] = useState(false)
  const slides = useMemo(() => {
    const format = new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency })
    return wrappedSlides(profile.mode, inYear(all ?? [], year), year, (minor) => format.format(minor / 100))
  }, [all, year, profile.mode, profile.currency])
  const close = () => { location.hash = '#home' }

  if (!all || !slides.length) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-5">
        <p role="status">{all ? `There are no transactions for ${year}.` : 'Loading…'}</p>
        <a href="#home" className="rounded-xl bg-plum px-5 py-3 font-semibold text-white">Close</a>
      </main>
    )
  }

  return (
    <main className="min-h-dvh">
      <Story year={year} onClose={close}
        items={slides.map((s) => ({
          ...s,
          shared: showAmounts
            // Amounts may be shown, but a person's name never goes on a picture.
            ? (s.id === 'payee' ? { ...s, big: s.safe.big, note: `${s.note} The name stays private.` } : s)
            : { ...s, ...s.safe },
          action: s.id === 'end'
            ? <a href={`#report-${year}`} className="rounded-xl bg-black/30 px-5 py-3 font-semibold">Open the annual report</a>
            : undefined,
        }))}
        controls={
          <label className="flex items-center gap-2 py-1 text-sm">
            <input type="checkbox" className="size-5 accent-rose" checked={showAmounts} onChange={(e) => setShowAmounts(e.target.checked)} />
            Show amounts on the shared picture
          </label>
        } />
    </main>
  )
}
