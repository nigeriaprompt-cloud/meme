import { useState, type FormEvent } from 'react'
import { createProfile, currencies, type Currency, type Mode } from './db'

const modes: { id: Mode; label: string; hint: string }[] = [
  { id: 'personal', label: 'Personal', hint: 'My own money' },
  { id: 'business', label: 'Business', hint: 'Sales and expenses' },
]

const field = 'mt-1 w-full rounded-xl border border-ink/20 bg-white px-3 py-3'

export default function ProfileForm({ onDone }: { onDone?: () => void }) {
  const [name, setName] = useState('')
  const [mode, setMode] = useState<Mode>('personal')
  const [currency, setCurrency] = useState<Currency>('NGN')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Please enter a name for this profile.')
    setSaving(true)
    try {
      await createProfile({ name: name.trim(), mode, currency })
      onDone?.()
    } catch {
      setError('Could not save. Check that your browser allows storage, then try again.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 text-left">
      <label className="block font-medium">
        Profile name
        <input className={field} value={name} maxLength={40} onChange={(e) => { setName(e.target.value); setError('') }}
          placeholder="e.g. Ada or Ada's Shop" />
      </label>
      <fieldset>
        <legend className="font-medium">Type</legend>
        <div className="mt-1 grid grid-cols-2 gap-3">
          {modes.map((m) => (
            <label key={m.id}
              className="cursor-pointer rounded-2xl border border-ink/20 p-3 transition-colors duration-200 has-checked:border-plum has-checked:bg-lilac has-focus-visible:outline-3 has-focus-visible:outline-rose">
              <input type="radio" name="mode" className="sr-only" checked={mode === m.id}
                onChange={() => setMode(m.id)} />
              <span className="block font-semibold">{m.label}</span>
              <span className="text-sm text-ink/70">{m.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block font-medium">
        Currency
        <select className={field} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
          {Object.entries(currencies).map(([code, label]) => (
            <option key={code} value={code}>{label}</option>
          ))}
        </select>
      </label>
      {error && <p role="alert" className="text-money-out">{error}</p>}
      <button disabled={saving}
        className="w-full rounded-xl bg-plum py-3 font-semibold text-white transition-transform duration-150 active:scale-95 disabled:opacity-60">
        Create profile
      </button>
    </form>
  )
}
