import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { makeBackup, openBackup, restoreBackup } from './backup'
import { disablePasscode, enablePasscode, getVaultMeta } from './db'
import { MIN_PASSCODE } from './vault'

const card = 'mt-6 rounded-3xl border border-lilac bg-white p-5 shadow-sm'
const field = 'mt-1 w-full rounded-xl border border-ink/20 bg-white px-3 py-3'
const button = 'mt-3 w-full rounded-xl bg-plum py-3 font-semibold text-white disabled:opacity-50'

function Password({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="mt-3 block text-sm font-medium">
      {label}
      <input type="password" autoComplete="off" className={field} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

/** Runs an action and reports the outcome. */
function useAction() {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string }>()
  async function run(action: () => Promise<string | void>) {
    setBusy(true)
    setNote(undefined)
    try {
      const text = await action()
      if (text) setNote({ ok: true, text })
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : 'That did not work.' })
    }
    setBusy(false)
  }
  const message = note && (
    <p role={note.ok ? 'status' : 'alert'} className={`mt-2 text-sm ${note.ok ? 'text-money-in' : 'text-money-out'}`}>{note.text}</p>
  )
  return { busy, run, message }
}

function checkNew(value: string, repeat: string) {
  if (value.length < MIN_PASSCODE) throw new Error(`Use at least ${MIN_PASSCODE} characters.`)
  if (value !== repeat) throw new Error('The two entries do not match.')
}

export default function Security() {
  const on = useLiveQuery(async () => !!(await getVaultMeta()))
  const passcode = useAction()
  const backup = useAction()
  const [first, setFirst] = useState('')
  const [second, setSecond] = useState('')
  const [exportPass, setExportPass] = useState('')
  const [exportRepeat, setExportRepeat] = useState('')
  const [file, setFile] = useState<File>()
  const [importPass, setImportPass] = useState('')

  function submit(action: () => void) {
    return (e: FormEvent) => {
      e.preventDefault()
      action()
    }
  }

  return (
    <>
      <section className={card}>
        <h2 className="text-lg font-semibold">Passcode {on ? '(on)' : '(off)'}</h2>
        <p className="mt-1 text-sm text-ink/70">
          {on
            ? 'Your data is encrypted. MEME locks when reloaded or after 5 minutes without use.'
            : 'Encrypts your data on this device. A forgotten passcode cannot be recovered, so make a backup. A short phrase is safer than digits.'}
        </p>
        <form onSubmit={submit(() => passcode.run(async () => {
          if (on) {
            if (!(await disablePasscode(first))) throw new Error('Wrong passcode.')
          } else {
            checkNew(first, second)
            await enablePasscode(first)
          }
          setFirst('')
          setSecond('')
          return on ? 'Passcode removed.' : 'Passcode set. Your data is now encrypted.'
        }))}>
          <Password label={on ? 'Current passcode' : 'New passcode'} value={first} onChange={setFirst} />
          {!on && <Password label="Repeat passcode" value={second} onChange={setSecond} />}
          <button className={button} disabled={passcode.busy || !first}>
            {passcode.busy ? 'Working…' : on ? 'Remove passcode' : 'Set passcode'}
          </button>
          {passcode.message}
        </form>
        {on && (
          <button className="mt-2 w-full rounded-xl border border-plum py-3 font-semibold text-plum" onClick={() => location.reload()}>
            Lock now
          </button>
        )}
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold">Encrypted backup</h2>
        <p className="mt-1 text-sm text-ink/70">Save all profiles to one file, to keep safe or move to another device.</p>
        <form onSubmit={submit(() => backup.run(async () => {
          checkNew(exportPass, exportRepeat)
          const link = document.createElement('a')
          link.href = URL.createObjectURL(await makeBackup(exportPass))
          link.download = `meme-backup-${new Date().toLocaleDateString('en-CA')}.meme`
          link.click()
          setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
          setExportPass('')
          setExportRepeat('')
          return 'Backup created. Check your downloads and remember its password.'
        }))}>
          <Password label="Backup password" value={exportPass} onChange={setExportPass} />
          <Password label="Repeat backup password" value={exportRepeat} onChange={setExportRepeat} />
          <button className={button} disabled={backup.busy || !exportPass}>Download backup</button>
        </form>
        <form className="mt-5 border-t border-lilac pt-3" onSubmit={submit(() => backup.run(async () => {
          const data = await openBackup(file!, importPass)
          if (!confirm(`Replace everything on this device with this backup (${data.profiles.length} profiles, ${data.transactions.length} transactions)?`)) return
          await restoreBackup(data)
          setImportPass('')
          return 'Backup restored.'
        }))}>
          <label className="block text-sm font-medium">
            Restore from a backup file
            <input type="file" className="mt-1 block w-full text-sm" onChange={(e) => setFile(e.target.files?.[0])} />
          </label>
          <Password label="That file's password" value={importPass} onChange={setImportPass} />
          <button className={button} disabled={backup.busy || !file || !importPass}>Restore backup</button>
        </form>
        {backup.message}
      </section>
    </>
  )
}
