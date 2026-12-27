import { useEffect, useMemo, useState } from 'react'
import { inYear } from './calc'
import type { Profile } from './db'
import MusicButton from './MusicButton'
import { useEntries } from './useEntries'
import { wrappedSlides } from './wrapped'

const backgrounds = ['from-plum to-[#3f1656]', 'from-[#b02f60] to-[#6d1f4a]', 'from-[#4a2458] to-ink']

export default function Wrapped({ profile, year }: { profile: Profile; year: number }) {
  const all = useEntries(profile)
  const [at, setAt] = useState(0)
  const slides = useMemo(() => {
    const format = new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency })
    return wrappedSlides(profile.mode, inYear(all ?? [], year), year, (minor) => format.format(minor / 100))
  }, [all, year, profile.mode, profile.currency])
  const index = Math.min(at, Math.max(0, slides.length - 1))
  const slide = slides[index]
  const last = index === slides.length - 1

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setAt((n) => Math.min(n + 1, slides.length - 1))
      if (e.key === 'ArrowLeft') setAt((n) => Math.max(n - 1, 0))
      if (e.key === 'Escape') location.hash = '#home'
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [slides.length])

  const button = 'rounded-xl px-5 py-3 font-semibold disabled:opacity-40'
  return (
    <main className={`flex min-h-dvh flex-col px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white bg-linear-to-b ${backgrounds[index % backgrounds.length]}`}>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <div aria-hidden="true" className="flex gap-1">
          {slides.map((s, i) => (
            <span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              {i <= index && <span className={`block h-full origin-left bg-white ${i === index ? 'animate-grow-x' : ''}`} />}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between py-2">
          <MusicButton />
          <a href="#home" className="py-3 text-sm font-medium underline">Close</a>
        </div>
        {!all ? (
          <p role="status" className="m-auto">Loading…</p>
        ) : !slide ? (
          <p className="m-auto">There are no transactions for {year}.</p>
        ) : (
          <>
            <div key={slide.id} aria-live="polite" className="flex flex-1 flex-col justify-center text-center">
              <p className="animate-rise text-lg">{slide.label}</p>
              <p className="mt-4 animate-rise font-display text-5xl font-bold break-words [animation-delay:100ms]">{slide.big}</p>
              <p className="mt-4 animate-rise [animation-delay:200ms]">{slide.note}</p>
              {last && <a href={`#report-${year}`} className="mx-auto mt-6 animate-rise rounded-xl bg-white px-5 py-3 font-semibold text-plum">Open the annual report</a>}
            </div>
            <div className="flex justify-between gap-3">
              <button type="button" disabled={index === 0} onClick={() => setAt(index - 1)} className={`${button} bg-black/30`}>Back</button>
              <button type="button" onClick={() => (last ? setAt(0) : setAt(index + 1))} className={`${button} flex-1 bg-white text-plum`}>
                {last ? 'Play again' : 'Next'}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
