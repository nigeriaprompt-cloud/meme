import { useState } from 'react'
import { isStill, setStill } from './motion'
import { currencies, deleteAllData, deleteProfile, switchProfile, type Profile } from './db'
import ProfileForm from './ProfileForm'
import Security from './Security'

const card = 'mt-6 rounded-3xl border border-lilac bg-white p-5 shadow-sm'

export default function Settings({ profiles, active }: { profiles: Profile[]; active?: Profile }) {
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const [still, setPaused] = useState(isStill)

  async function run(action: () => Promise<unknown>) {
    setError('')
    try {
      await action()
    } catch {
      setError('That did not work. Please reload the page and try again.')
    }
  }

  return (
    <>
      {error && <p role="alert" className="mt-4 text-money-out">{error}</p>}
      <section className={card}>
        <h2 className="text-lg font-semibold">Profiles</h2>
        <ul className="mt-3 space-y-3">
          {profiles.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-lilac p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.name}</p>
                <p className="text-sm text-ink/70 capitalize">{p.mode} · {currencies[p.currency]}</p>
              </div>
              {p.id === active?.id ? (
                <span className="rounded-full bg-lilac px-3 py-1 text-sm font-medium text-plum">In use</span>
              ) : (
                <button className="px-2 py-2 font-medium text-plum" onClick={() => run(() => switchProfile(p.id))}>
                  Use
                </button>
              )}
              <button className="px-2 py-2 font-medium text-money-out" aria-label={`Delete ${p.name}`}
                onClick={() => {
                  if (confirm(`Delete the profile "${p.name}"? This cannot be undone.`)) run(() => deleteProfile(p.id))
                }}>
                Delete
              </button>
            </li>
          ))}
        </ul>
        {profiles.length === 0 && <p className="mt-2 text-ink/70">No profiles yet.</p>}
        {adding ? (
          <div className="mt-4">
            <ProfileForm onDone={() => setAdding(false)} />
            <button className="mt-2 w-full py-2 text-ink/70" onClick={() => setAdding(false)}>Cancel</button>
          </div>
        ) : (
          <button className="mt-4 w-full rounded-xl border border-plum py-3 font-semibold text-plum"
            onClick={() => setAdding(true)}>
            Add a profile
          </button>
        )}
      </section>
      <Security />
      <section className={card}>
        <h2 className="text-lg font-semibold">Look and safety</h2>
        <label className="mt-2 flex items-center gap-3 py-2">
          <input type="checkbox" className="size-5 accent-plum" checked={!still}
            onChange={(e) => { setStill(!e.target.checked); setPaused(!e.target.checked) }} />
          Moving background
        </label>
        <a href="#security" className="inline-block py-2 font-medium text-plum underline">How your data is protected</a>
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold">Your data</h2>
        <p className="mt-1 text-ink/70">Everything is stored only in this browser. Clearing browser data removes it.</p>
        <button className="mt-4 w-full rounded-xl border border-money-out py-3 font-semibold text-money-out"
          onClick={() => {
            if (confirm('Delete all MEME data on this device? This cannot be undone.')) run(deleteAllData)
          }}>
          Delete all data
        </button>
      </section>
    </>
  )
}
