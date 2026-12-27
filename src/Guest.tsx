import { useState } from 'react'
import { createProfile } from './db'

/** Starts straight away with a ready-made profile. */
export default function Guest() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function start() {
    setBusy(true)
    try {
      await createProfile({ name: 'Guest', mode: 'personal', currency: 'NGN' })
    } catch {
      setError('Could not start. Check that your browser allows storage, then try again.')
      setBusy(false)
    }
  }

  return (
    <div className="mt-3 border-t border-lilac pt-3 text-center">
      <button type="button" disabled={busy} onClick={start} className="w-full rounded-xl border border-plum py-3 font-semibold text-plum disabled:opacity-60">
        Continue as guest
      </button>
      <p className="mt-2 text-sm text-ink/70">Personal, in Naira. Guest data is saved on this device until you delete it under More.</p>
      {error && <p role="alert" className="mt-2 text-money-out">{error}</p>}
      <a href="#security" className="mt-1 inline-block py-2 text-sm font-medium text-plum underline">How your data is protected</a>
    </div>
  )
}
