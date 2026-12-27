import { useEffect, useState } from 'react'
import { pages } from './pages'

function usePage() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const onChange = () => setHash(location.hash)
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [])
  return pages.find((p) => `#${p.id}` === hash) ?? pages[0]
}

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  )
}

export default function App() {
  const page = usePage()
  useEffect(() => {
    document.title = `${page.label} · MEME`
  }, [page])

  return (
    <div className="min-h-dvh md:pl-60">
      <nav aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-lilac bg-white pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-60 md:border-r md:border-t-0 md:p-4">
        <p className="mb-8 hidden px-3 text-2xl font-extrabold text-plum md:block">MEME</p>
        <ul className="flex md:flex-col md:gap-1">
          {pages.map((p) => (
            <li key={p.id} className="min-w-0 flex-1 md:flex-none">
              <a href={`#${p.id}`} aria-current={p.id === page.id ? 'page' : undefined}
                className="flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium text-ink/70 transition-colors duration-200 hover:text-plum aria-[current=page]:text-plum md:flex-row md:gap-3 md:px-3 md:py-3 md:text-base md:aria-[current=page]:bg-lilac">
                <Icon d={p.icon} />
                <span>{p.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <main key={page.id} className="mx-auto max-w-3xl animate-rise px-4 pt-6 pb-28 md:px-8 md:pt-10">
        <p className="font-extrabold text-plum md:hidden">MEME</p>
        <h1 className="mt-2 text-2xl font-bold">{page.title}</h1>
        <section className="mt-6 rounded-3xl border border-lilac bg-white px-6 py-12 text-center shadow-sm">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-lilac text-plum">
            <Icon d={page.icon} />
          </div>
          <h2 className="mt-4 text-lg font-semibold">{page.emptyTitle}</h2>
          <p className="mx-auto mt-2 max-w-sm text-ink/70">{page.emptyText}</p>
        </section>
      </main>
    </div>
  )
}
