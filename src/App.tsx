import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import Background from './Background'
import Dashboard from './Dashboard'
import Guest from './Guest'
import Insights from './Insights'
import MusicButton from './MusicButton'
import { db } from './db'
import { pages } from './pages'
import Milestones from './Milestones'
import ProfileForm from './ProfileForm'
import Report from './Report'
import SecurityInfo from './SecurityInfo'
import Settings from './Settings'
import Transactions from './Transactions'
import Upload from './Upload'
import WhatIf from './WhatIf'
import { useProfiles } from './useProfiles'
import Wrapped from './Wrapped'

function usePage() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const onChange = () => setHash(location.hash)
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [])
  const report = hash.match(/^#report-(\d{4})$/)
  const wrapped = hash.match(/^#wrapped-(\d{4})$/)
  const whatIf = hash.match(/^#whatif-(\d{4})$/)
  const milestone = hash.match(/^#milestones-(\d{4})$/)
  return {
    security: hash === '#security',
    milestoneYear: milestone ? Number(milestone[1]) : undefined,
    whatIfYear: whatIf ? Number(whatIf[1]) : undefined,
    page: pages.find((p) => `#${p.id}` === hash) ?? pages[0],
    reportYear: report ? Number(report[1]) : undefined,
    wrappedYear: wrapped ? Number(wrapped[1]) : undefined,
  }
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
  const { page, reportYear, wrappedYear, whatIfYear, milestoneYear, security } = usePage()
  const data = useProfiles()
  const activeId = data?.active?.id
  const [homeYear, setHomeYear] = useState<number>()
  const saved = useLiveQuery(
    () => (activeId ? db.transactions.where('profileId').equals(activeId).count() : 0),
    [activeId],
  )
  useEffect(() => {
    document.title = `${page.label} · MEME`
  }, [page])

  if (wrappedYear && data?.active) return <Wrapped key={data.active.id} profile={data.active} year={wrappedYear} />

  return (
    <div className="min-h-dvh md:pl-60 print:pl-0">
      <Background />
      <MusicButton className="fixed top-3 right-3 z-20" />
      <nav aria-label="Main"
        className="print:hidden fixed inset-x-0 bottom-0 z-10 border-t border-lilac bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-60 md:border-r md:border-t-0 md:p-4">
        <p className="mb-8 hidden px-3 text-2xl font-extrabold text-plum md:block">MEME</p>
        <ul className="flex md:flex-col md:gap-1">
          {pages.map((p) => (
            <li key={p.id} className="min-w-0 flex-1 md:flex-none">
              <a href={`#${p.id}`} aria-current={p.id === page.id ? 'page' : undefined}
                className="group flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium text-ink/70 transition-colors duration-200 hover:text-plum aria-[current=page]:text-plum md:flex-row md:gap-3 md:px-3 md:py-3 md:text-base md:aria-[current=page]:bg-lilac">
                <span className="rounded-full px-4 py-0.5 transition-colors duration-300 group-aria-[current=page]:bg-lilac md:p-0">
                  <Icon d={p.icon} />
                </span>
                <span>{p.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <main key={page.id} className="mx-auto max-w-3xl px-4 pt-6 pb-28 md:px-8 md:pt-10 print:max-w-none print:p-0">
        <p className="flex items-center gap-2 font-display text-lg font-bold tracking-[0.2em] text-plum md:hidden print:flex">
          <img src="/icon.svg" alt="" className="size-7 rounded-lg" />MEME
        </p>
        <h1 className="mt-3 text-3xl font-bold print:hidden">{security ? 'Your data is protected' : milestoneYear ? 'Milestones' : reportYear ? 'Annual report' : whatIfYear ? 'What if?' : page.id === 'home' ? `Year ${homeYear ?? new Date().getFullYear()}` : page.title}</h1>
        {data?.active && !reportYear && !security && (
          <a href="#more" className="mt-2 inline-block max-w-full truncate rounded-full bg-lilac px-3 py-1 text-sm font-medium text-plum">
            {data.active.name} · {data.active.mode === 'personal' ? 'Personal' : 'Business'} · {data.active.currency}
          </a>
        )}
        {!data ? (
          <p role="status" className="mt-10 text-center text-ink/70">Loading…</p>
        ) : data.failed ? (
          <p role="alert" className="mt-6 text-money-out">
            MEME cannot open storage in this browser. Try turning off private browsing, then reload.
          </p>
        ) : security ? (
          <SecurityInfo />
        ) : reportYear && data.active ? (
          <Report key={data.active.id} profile={data.active} year={reportYear} />
        ) : whatIfYear && data.active ? (
          <WhatIf key={`${data.active.id}-${whatIfYear}`} profile={data.active} year={whatIfYear} />
        ) : milestoneYear && data.active ? (
          <Milestones key={`${data.active.id}-${milestoneYear}`} profile={data.active} year={milestoneYear} />
        ) : page.id === 'more' ? (
          <Settings profiles={data.profiles} active={data.active} />
        ) : page.id === 'home' && data.active ? (
          <Dashboard key={data.active.id} profile={data.active} onYear={setHomeYear} />
        ) : page.id === 'transactions' && data.active ? (
          <Transactions key={data.active.id} profile={data.active} />
        ) : page.id === 'insights' && data.active ? (
          <Insights key={data.active.id} profile={data.active} />
        ) : page.id === 'upload' && data.active ? (
          <Upload key={data.active.id} profile={data.active} />
        ) : (page.id === 'home' || page.id === 'upload') && !data.active ? (
          <section className="mt-6 rounded-3xl border border-lilac bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Create your first profile</h2>
            <p className="mt-1 mb-4 text-ink/70">It stays on this device. No sign-up needed.</p>
            <ProfileForm />
            <Guest />
          </section>
        ) : (
          <section className="mt-6 rounded-3xl border border-lilac bg-white px-6 py-12 text-center shadow-sm">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-lilac text-plum">
              <Icon d={page.icon} />
            </div>
            <h2 className="mt-4 text-lg font-semibold">{saved ? `${saved} transactions saved` : page.emptyTitle}</h2>
            <p className="mx-auto mt-2 max-w-sm text-ink/70">{saved ? 'They are stored on this device. See them under Transactions, and your totals on Home.' : page.emptyText}
            </p>
          </section>
        )}
        <footer className="mt-10 border-t border-lilac pt-3 text-center text-sm text-ink/70 print:hidden">
          <p>Sponsored by</p>
          <p className="flex flex-wrap justify-center gap-x-5">
            <a className="py-2 font-semibold text-plum underline" href="https://theprompt.org.ng" target="_blank" rel="noopener noreferrer">theprompt.org.ng</a>
            <a className="py-2 font-semibold text-plum underline" href="https://wa.me/2349072558414" target="_blank" rel="noopener noreferrer">WhatsApp 09072558414</a>
          </p>
        </footer>
      </main>
    </div>
  )
}
