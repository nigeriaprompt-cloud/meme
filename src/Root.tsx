import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type FormEvent } from 'react'
import App from './App'
import MusicButton from './MusicButton'
import { deleteAllData, getVaultMeta, isUnlocked, unlock } from './db'

const IDLE_LIMIT = 5 * 60 * 1000

/** Reloading drops the key and all decrypted data from memory. */
function useAutoLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    let last = Date.now()
    const check = () => Date.now() - last > IDLE_LIMIT && location.reload()
    const touch = () => {
      check()
      last = Date.now()
    }
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    events.forEach((e) => addEventListener(e, touch, { passive: true }))
    document.addEventListener('visibilitychange', check)
    const timer = setInterval(check, 15_000)
    return () => {
      events.forEach((e) => removeEventListener(e, touch))
      document.removeEventListener('visibilitychange', check)
      clearInterval(timer)
    }
  }, [active])
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (await unlock(passcode)) return onUnlock()
      setError('Wrong passcode.')
    } catch {
      setError('Could not unlock. Please reload and try again.')
    }
    setBusy(false)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm animate-rise flex-col justify-center px-6">
      <MusicButton className="fixed top-3 right-3" />
      <p className="text-center text-3xl font-extrabold text-plum">MEME</p>
      <form onSubmit={submit} className="mt-6 rounded-3xl border border-lilac bg-white p-5">
        <label className="block font-medium">
          Passcode
          <input type="password" autoComplete="current-password" autoFocus value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            className="mt-1 w-full rounded-xl border border-ink/20 px-3 py-3" />
        </label>
        {error && <p role="alert" className="mt-2 text-money-out">{error}</p>}
        <button disabled={busy || !passcode} className="mt-4 w-full rounded-xl bg-plum py-3 font-semibold text-white disabled:opacity-50">
          {busy ? 'Unlocking…' : 'Unlock'}
        </button>
      </form>
      <button className="mt-4 py-2 text-sm text-ink/70 underline"
        onClick={() => {
          if (confirm('A forgotten passcode cannot be recovered. Delete ALL MEME data on this device?')) {
            deleteAllData().then(() => location.reload(), () => setError('Could not delete the data.'))
          }
        }}>
        Forgot passcode?
      </button>
    </main>
  )
}

export default function Root() {
  const state = useLiveQuery(async () => {
    try {
      return { meta: await getVaultMeta() }
    } catch {
      return { meta: undefined } // App shows the storage error.
    }
  })
  const [, setUnlocks] = useState(0)
  const locked = !!state?.meta && !isUnlocked(state.meta)
  useAutoLock(!!state?.meta && !locked)

  if (!state) return null
  return locked ? <LockScreen onUnlock={() => setUnlocks((n) => n + 1)} /> : <App />
}
