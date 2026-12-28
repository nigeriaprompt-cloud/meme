import { formatDate } from './dates'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ChangeEvent } from 'react'
import { deleteImport, readImports, readTransactions, saveImport, type Profile } from './db'
import { copiedSheets, readSheetResult, splitSections, type Sheet } from './import/accounts'
import { categorise } from './categories'
import { bankName } from './import/banks'
import { applyOpay, describe, guessBank } from './import/opay'
import { applyKuda, looksLikeKuda } from './import/kuda'
import { applyMoniepoint, looksLikeMoniepoint, reportDetails, reportType, REPORTS, sameReference, type Report } from './import/moniepoint'
import { applyPalmpay, looksLikePalmpay, repeatedIds } from './import/palmpay'
import { applyPalmpayBusiness, looksLikePalmpayBusiness } from './import/palmpayBusiness'
import { detectMapping, type Cell, type AmountMode, type DateOrder, type Mapping } from './import/parse'
import { readRows } from './import/readFile'
import { fileWarnings, findDuplicates } from './import/validate'

const card = 'mt-6 rounded-3xl border border-lilac bg-white p-5 shadow-sm animate-rise'
const field = 'mt-1 w-full rounded-xl border border-ink/20 bg-white px-3 py-2'
const primary = 'w-full rounded-xl bg-plum py-3 font-semibold text-white transition-transform duration-150 active:scale-95 disabled:opacity-50'

// Outside the component, so it runs once when the check screen appears.
const bringIntoView = (el: HTMLElement | null) => el?.scrollIntoView()

const adapters = { opay: applyOpay, palmpay: applyPalmpay, 'palmpay-business': applyPalmpayBusiness, kuda: applyKuda }
type Bank = keyof typeof adapters | 'moniepoint' | 'other'

// Column headings are stronger evidence than a bank's name appearing somewhere in the file.
function detectBank(sheets: { name: string; rows: Cell[][] }[], fileName: string): Bank {
  if (looksLikePalmpayBusiness(sheets)) return 'palmpay-business'
  if (looksLikePalmpay(sheets)) return 'palmpay'
  if (looksLikeMoniepoint(sheets, fileName)) return 'moniepoint'
  if (looksLikeKuda(sheets, fileName)) return 'kuda'
  return guessBank(sheets) ? 'opay' : 'other'
}

const LEFT_OUT_ON_PURPOSE = ['Failed or pending transaction', 'Another currency', 'Total or balance line, not a transaction', 'Balance summary, not a transaction']

type ColumnKey = 'date' | 'description' | 'debit' | 'credit' | 'amount' | 'type' | 'balance'

export default function Upload({ profile }: { profile: Profile }) {
  const [file, setFile] = useState<{ name: string; sheets: Sheet[] }>()
  const [mappings, setMappings] = useState<Mapping[]>([])
  const [shown, setShown] = useState(0) // the sheet whose columns are on screen
  const [bank, setBank] = useState<Bank>('other')
  const [moniepoint, setMoniepoint] = useState<{ report: Report; sure: boolean }>({ report: 'standard', sure: false })
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  // Duplicate rows whose default choice the user has flipped.
  const [flipped, setFlipped] = useState(new Set<number>())
  const saved = useLiveQuery(() => readTransactions(profile.id), [profile.id])
  const imports = useLiveQuery(() => readImports(profile.id), [profile.id])

  const money = (minor: number) =>
    new Intl.NumberFormat('en-NG', { style: 'currency', currency: profile.currency }).format(minor / 100)

  function reset() {
    setFile(undefined)
    setMappings([])
    setShown(0)
    setConfirmed(false)
    setFlipped(new Set())
    setError('')
  }

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0]
    e.target.value = ''
    if (!chosen) return
    reset()
    setDone('')
    setBusy(true)
    try {
      const sheets = (await readRows(chosen)).filter((s) => s.rows.length > 1).flatMap(splitSections)
      if (!sheets.length) throw new Error('This file has no transaction rows.')
      setFile({ name: chosen.name, sheets })
      setMappings(sheets.map((s) => detectMapping(s.rows)))
      setBank(detectBank(sheets, chosen.name))
      setMoniepoint(reportType(sheets, chosen.name))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This file could not be read.')
    } finally {
      setBusy(false)
    }
  }

  const sheet = file?.sheets[shown]
  const mapping: Mapping | undefined = mappings[shown]
  // Every sheet is read, each with its own columns.
  const plain = file ? file.sheets.map((s, i) => readSheetResult(s, mappings[i])) : []
  const opay = bank === 'opay'
  const palmpay = bank === 'palmpay' || bank === 'palmpay-business'
  // Lines in another currency cannot be added to this profile's totals.
  const summary = bank === 'moniepoint' && moniepoint.report === 'summary'
  const adapted = bank === 'moniepoint'
    ? plain.map((r, i) => {
      const out = applyMoniepoint(r, moniepoint.report)
      return out.account ? { ...out, account: { ...out.account, details: reportDetails(file!.sheets[i], out.mapping) } } : out
    })
    : bank === 'other' ? plain : plain.map(adapters[bank])
  // Other banks: label the lines with the bank's name, so accounts can be told apart.
  const institution = file && bank === 'other' ? bankName(file.sheets, file.name) : undefined
  const converted = adapted.map((r) => {
    const foreign = (row: { currency?: string }) => !!row.currency && row.currency.toUpperCase() !== profile.currency
    return r.rows.some(foreign)
      ? { ...r, rows: r.rows.filter((x) => !foreign(x)), skipped: [...r.skipped, ...r.rows.filter(foreign).map(() => ({ line: 0, reason: 'Another currency' }))] }
      : r
  })
  const copies = copiedSheets(converted)
  const read = converted.map((r, i) => {
    if (copies.includes(i)) return { ...r, rows: [], account: undefined }
    return institution ? { ...r, rows: r.rows.map((x) => ({ ...x, account: x.account ?? institution })) } : r
  })
  const problem = read[shown]?.problem
  const readable = read.filter((r) => !r.problem)
  const accounts = readable.flatMap((r) => (r.account ? [r.account] : []))
  const result = readable.length ? { valid: readable.flatMap((r) => r.rows), skipped: read[shown]?.skipped ?? [] } : undefined
  const found = describe(read)
  // Anything doubtful must be looked at by the person before it is saved.
  const doubts = [
    ...read.filter((r) => r.problem).map((r) => `${r.name} could not be read.`),
    ...accounts.filter((a) => a.check.status === 'mismatch').map((a) => `${a.name} does not reconcile.`),
    ...(result && result.skipped.filter((x) => !LEFT_OUT_ON_PURPOSE.includes(x.reason)).length > result.valid.length / 10 ? ['Many rows were skipped.'] : []),
    ...(opay && found.accounts.some((a) => a.kind === 'unknown') ? ['An account could not be identified as wallet or savings.'] : []),
  ]
  const repeated = (palmpay || bank === 'moniepoint') && result ? repeatedIds(result.valid) : 0
  if (bank === 'moniepoint' && !moniepoint.sure) doubts.push('The report type could not be told for certain. Choose it above.')
  if (repeated) doubts.push(`${repeated} ${repeated === 1 ? 'line repeats' : 'lines repeat'} a transaction ID.`)
  const header = sheet && mapping ? (sheet.rows[mapping.headerRow] ?? []) : []
  const width = sheet ? sheet.rows.slice(0, 40).reduce((w, r) => Math.max(w, r.length), 0) : 0
  // An earlier import without account names would hide the matching lines of this one.
  const imported = accounts.length > 0 && !!saved?.some((r) => !r.account && result!.valid.some((v) => v.date === r.date && v.amountMinor === r.amountMinor && v.description === r.description))

  const known = result && saved ? sameReference(result.valid, saved) : []
  const duplicates = result && saved
    ? findDuplicates(result.valid, saved).map((d, i) => (known[i] ? 'saved' as const : d))
    : undefined
  // Already saved rows are left out unless ticked; repeats within a file are kept unless unticked.
  const included = (i: number) => (duplicates?.[i] !== 'saved') !== flipped.has(i)
  const chosen = duplicates ? result!.valid.filter((_, i) => included(i)) : []
  const flagged = duplicates?.flatMap((d, i) => (d ? [i] : [])) ?? []
  const today = new Date().toLocaleDateString('en-CA')

  function changeMapping(next: Mapping) {
    setConfirmed(false)
    setMappings(mappings.map((m, i) => (i === shown ? next : m)))
    setFlipped(new Set())
  }

  function include(indexes: number[], yes: boolean) {
    const next = new Set(flipped)
    for (const i of indexes) {
      if (yes === (duplicates![i] !== 'saved')) next.delete(i)
      else next.add(i)
    }
    setFlipped(next)
  }

  async function save() {
    if (!file || !mapping || !chosen.length || imported || (doubts.length > 0 && !confirmed)) return
    setBusy(true)
    try {
      await saveImport(profile.id, file.name, mapping, chosen, accounts)
      setDone(`Saved ${chosen.length} transactions from ${file.name}.`)
      reset()
      scrollTo({ top: 0 }) // where the "Saved" message is
    } catch {
      setError('Could not save. Your device may be out of storage space.')
    } finally {
      setBusy(false)
    }
  }

  const columnSelect = (key: ColumnKey, label: string) => (
    <label className="block text-sm font-medium">
      {label}
      <select className={field} value={mapping![key]} onChange={(e) => changeMapping({ ...mapping!, [key]: Number(e.target.value) })}>
        <option value={-1}>Not selected</option>
        {Array.from({ length: width }, (_, i) => (
          <option key={i} value={i}>{String(header[i] ?? '').trim() || `Column ${i + 1}`}</option>
        ))}
      </select>
    </label>
  )

  return (
    <>
      <section className={card}>
        <label className={`${primary} block cursor-pointer text-center has-focus-visible:outline-3 has-focus-visible:outline-rose`}>
          {file ? 'Choose a different file' : 'Choose CSV or Excel file'}
          <input type="file" accept=".csv,.xlsx,.xls" className="sr-only" onChange={choose} disabled={busy} />
        </label>
        <p className="mt-3 text-sm text-ink/70">Your file is read on this device and never uploaded. Excel: every sheet is read.</p>
        <a href="#security" className="inline-block py-1 text-sm font-medium text-plum underline">How your data is protected</a>
        <p className="mt-2 text-sm">
          PDF statements cannot be read yet. In your bank app, choose Excel or CSV.
        </p>
        <details className="mt-1 text-sm">
          <summary className="cursor-pointer py-1 font-medium text-plum">Try an invented sample</summary>
          <ul className="grid grid-cols-2 gap-x-3">
            {([
              ['personal-2026.csv', 'Personal'],
              ['business-2026.xlsx', 'Business'],
              ['opay-two-accounts-2026.xlsx', 'OPay wallet and savings'],
              ['opay-style-2026.csv', 'OPay-style'],
              ['palmpay-consumer.csv', 'PalmPay'],
              ['palmpay-business.csv', 'PalmPay Business'],
              ['moniepoint-standard.csv', 'Moniepoint standard'],
              ['moniepoint-extended.csv', 'Moniepoint extended'],
              ['moniepoint-terminal.csv', 'Moniepoint terminal'],
              ['moniepoint-summary.csv', 'Moniepoint summary'],
              ['kuda-style.csv', 'Kuda'],
              ['gtbank-style.csv', 'GTBank-style'],
              ['access-style.csv', 'Access-style'],
              ['uba-style.csv', 'UBA-style'],
            ] as const).map(([file, name]) => (
              <li key={file}><a className="block py-1 font-medium text-plum underline" href={`/samples/${file}`} download>{name}</a></li>
            ))}
          </ul>
        </details>
        {busy && <p role="status" className="mt-3">Working…</p>}
        {error && <p role="alert" className="mt-3 text-money-out">{error}</p>}
        {done && <p role="status" className="mt-3 font-medium text-money-in">{done}</p>}
      </section>

      {file && mapping && (
        <section ref={bringIntoView} className={`${card} scroll-mt-16`}>
          <h2 className="truncate text-lg font-semibold">Check the columns: {file.name}</h2>
          {imported && (
            <p role="alert" className="mt-3 rounded-xl bg-lilac p-3 text-sm font-medium">
              Some of these lines were imported earlier without account details. Delete that file under
              Imported files below, then save this one.
            </p>
          )}
          {doubts.length > 0 && !!chosen.length && (
            <div className="mt-3 rounded-2xl border border-rose p-3 text-sm">
              <ul>{doubts.map((d) => <li key={d}>{d}</li>)}</ul>
              <label className="mt-2 flex items-center gap-3 py-1 font-medium">
                <input type="checkbox" className="size-5 shrink-0 accent-plum" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                I have checked the columns and want to save anyway
              </label>
            </div>
          )}
          {/* Stays in reach while the columns below are checked; sits under the music button. */}
          <div hidden={summary} className="sticky top-16 z-10 -mx-2 mt-2 rounded-2xl bg-white/95 p-2 shadow-md">
            <button className={primary} disabled={busy || !chosen.length || imported || (doubts.length > 0 && !confirmed)} onClick={save}>
              Save {chosen.length || ''} transactions
            </button>
          </div>
          {file.sheets.length > 1 && (
            <div className="mt-3 rounded-2xl bg-lilac p-3 text-sm">
              <p className="font-medium">{file.sheets.length} sheets found, all will be saved together</p>
              <ul className="mt-1">
                {read.map((r, i) => (
                  <li key={i}>{r.name}: {r.problem ? `not read. ${r.problem}` : copies.includes(i) ? 'left out, it repeats another sheet' : `${r.rows.length} rows`}</li>
                ))}
              </ul>
              <label className="mt-2 block font-medium">
                Show columns for
                <select className={field} value={shown} onChange={(e) => setShown(Number(e.target.value))}>
                  {file.sheets.map((s, i) => <option key={i} value={i}>{s.name}</option>)}
                </select>
              </label>
            </div>
          )}
          <label className="mt-3 block text-sm font-medium">
            Statement from
            <select className={field} value={bank} onChange={(e) => { setBank(e.target.value as Bank); setConfirmed(false); setFlipped(new Set()) }}>
              <option value="opay">OPay</option>
              <option value="palmpay">PalmPay</option>
              <option value="palmpay-business">PalmPay Business</option>
              <option value="moniepoint">Moniepoint</option>
              <option value="kuda">Kuda</option>
              <option value="other">GTBank, UBA, Access, Zenith, First Bank or other</option>
            </select>
          </label>
          {institution && <p className="mt-2 text-sm font-medium">Bank detected: {institution}</p>}
          {opay && (
            <dl className="mt-3 rounded-2xl bg-lilac p-3 text-sm">
              {([
                ['Institution', 'OPay'],
                ['Accounts detected', found.accounts.map((a) => a.name).join(', ') || 'None yet'],
                ['Savings account detected', found.savings ? 'Yes' : 'No'],
                ['AutoSave detected', found.autoSave ? `Yes, ${found.autoSave} lines` : 'No'],
                ['Transactions to import', String(chosen.length)],
                ...accounts.map((a) => [`${a.name} check`, a.check.status.startsWith('reconciled') ? 'Reconciled ✓' : a.check.status === 'mismatch' ? 'Does not reconcile' : 'Not verified']),
              ] as string[][]).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 py-0.5">
                  <dt>{label}</dt>
                  <dd className="text-right font-medium">{value}</dd>
                </div>
              ))}
              {found.savings && !found.wallet && <p className="mt-2">The wallet side is not in this file.</p>}
            </dl>
          )}
          {bank === 'moniepoint' && (
            <div className="mt-3 rounded-2xl bg-lilac p-3 text-sm">
              <label className="block font-medium">
                Report type{moniepoint.sure ? '' : ' (please confirm)'}
                <select className={field} value={moniepoint.report} onChange={(e) => { setMoniepoint({ report: e.target.value as Report, sure: true }); setFlipped(new Set()) }}>
                  {Object.entries(REPORTS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <p className="mt-2">
                {summary
                  ? 'This report holds totals, not individual transactions, so nothing will be imported. Download a Standard or Extended statement instead.'
                  : `${categorise(profile.mode, chosen, []).filter((r) => r.category === 'To confirm').length} lines will wait for you to say what they are. Please check the preview.`}
              </p>
            </div>
          )}
          {bank === 'kuda' && (
            <p className="mt-3 rounded-2xl bg-lilac p-3 text-sm">
              {categorise(profile.mode, chosen, []).filter((r) => r.category === 'To confirm').length} lines will wait for you to
              say what they are. Please check the preview.
            </p>
          )}
          {palmpay && (
            <p className="mt-3 rounded-2xl bg-lilac p-3 text-sm">
              {categorise(profile.mode, chosen, []).filter((r) => r.category === 'To confirm').length} lines will wait for you to
              say what they are. Until then they are not counted as income or spending. Please check the preview.
            </p>
          )}
          {!summary && (<>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              Headings are on row
              <input type="number" min={1} max={sheet!.rows.length} className={field} value={mapping.headerRow + 1}
                onChange={(e) => {
                  const row = Math.min(Math.max(Number(e.target.value) || 1, 1), sheet!.rows.length) - 1
                  changeMapping(detectMapping(sheet!.rows, row))
                }} />
            </label>
            <label className="block text-sm font-medium">
              Date style
              <select className={field} value={mapping.dateOrder} onChange={(e) => changeMapping({ ...mapping, dateOrder: e.target.value as DateOrder })}>
                <option value="dmy">Day/Month/Year</option>
                <option value="mdy">Month/Day/Year</option>
              </select>
            </label>
            {columnSelect('date', 'Date')}
            {columnSelect('description', 'Description')}
            <label className="block text-sm font-medium">
              How are amounts shown?
              <select className={field} value={mapping.mode} onChange={(e) => changeMapping({ ...mapping, mode: e.target.value as AmountMode })}>
                <option value="split">Separate debit and credit columns</option>
                <option value="signed">One column, minus means money out</option>
                <option value="typed">Amount plus a debit/credit column</option>
              </select>
            </label>
            {mapping.mode === 'split' ? (
              <>
                {columnSelect('debit', 'Money out (debit)')}
                {columnSelect('credit', 'Money in (credit)')}
              </>
            ) : columnSelect('amount', 'Amount')}
            {mapping.mode === 'typed' && columnSelect('type', 'Debit or credit')}
            {columnSelect('balance', 'Balance (optional)')}
          </div>

          {problem && <p role="alert" className="mt-4 text-money-out">{problem}</p>}
          {result && (
            <div className="mt-4">
              <p className="font-medium">{result.valid.length} rows ready, {result.skipped.length} skipped</p>
              {result.valid.length === 0 && (
                <p role="alert" className="mt-1 text-money-out">No rows can be read. Check the heading row and columns above.</p>
              )}
              {mapping.mode === 'signed' && result.valid.length > 0 && result.valid.every((r) => r.direction === 'in') && (
                <p role="alert" className="mt-1 text-money-out">
                  Every row counts as money in. If that is wrong, change how amounts are shown.
                </p>
              )}
              {accounts.map((a) => (
                <p key={a.name} className={`mt-1 text-sm ${a.check.status === 'mismatch' ? 'text-money-out' : ''}`}>
                  {a.name}: {a.check.note}
                </p>
              ))}
              {[...new Set(readable.flatMap((r) => (r.account?.check.status.startsWith('reconciled') ? [] : fileWarnings(r.rows, today))))].map((w) => (
                <p key={w} role="alert" className="mt-2 rounded-xl bg-lilac p-3 text-sm">{w}</p>
              ))}
              {flagged.length > 0 && (
                <div className="mt-3 rounded-2xl border border-rose p-3">
                  <h3 className="font-semibold">{flagged.length} possible duplicates</h3>
                  <p className="mt-1 text-sm text-ink/70">
                    Ticked rows will be saved. Rows you already saved start unticked. Repeats inside this file start ticked, as they may be real.
                  </p>
                  <div className="flex gap-4 text-sm font-medium text-plum">
                    <button className="py-2" onClick={() => include(flagged, true)}>Tick all</button>
                    <button className="py-2" onClick={() => include(flagged, false)}>Untick all</button>
                  </div>
                  <ul className="max-h-72 divide-y divide-lilac overflow-y-auto">
                    {flagged.map((i) => {
                      const r = result.valid[i]
                      return (
                        <li key={i}>
                          <label className="flex items-center gap-3 py-2 text-sm">
                            <input type="checkbox" className="size-5 shrink-0 accent-plum" checked={included(i)}
                              onChange={(e) => include([i], e.target.checked)} />
                            <span className="min-w-0 flex-1">
                              <span className="block break-words">{r.description}</span>
                              <span className="block text-ink/70">
                                {formatDate(r.date)} · {duplicates![i] === 'saved' ? 'already saved' : 'repeated in file'}
                              </span>
                            </span>
                            <span>{r.direction === 'in' ? '+' : '−'}{money(r.amountMinor)}</span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
              <h3 className="mt-3 text-sm font-semibold">Preview</h3>
              <ul className="mt-1 divide-y divide-lilac">
                {result.valid.slice(0, 5).map((r, i) => (
                  <li key={i} className="flex items-center gap-3 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{r.description}</p>
                      <p className="text-ink/70">{formatDate(r.date)}</p>
                    </div>
                    <span className={r.direction === 'in' ? 'font-medium text-money-in' : 'font-medium text-money-out'}>
                      {r.direction === 'in' ? '+' : '−'}{money(r.amountMinor)}
                    </span>
                  </li>
                ))}
              </ul>
              {result.skipped.length > 0 && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer py-1 font-medium text-plum">See skipped rows</summary>
                  <ul className="mt-1">
                    {result.skipped.slice(0, 50).map((s) => <li key={s.line}>Row {s.line}: {s.reason}</li>)}
                  </ul>
                  {result.skipped.length > 50 && <p>and {result.skipped.length - 50} more</p>}
                </details>
              )}
            </div>
          )}
          </>)}
          <button className="mt-2 w-full py-2 text-ink/70" onClick={reset}>Cancel</button>
        </section>
      )}

      {!!imports?.length && (
        <section className={card}>
          <h2 className="text-lg font-semibold">Imported files</h2>
          <ul className="mt-2 divide-y divide-lilac">
            {imports.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{i.fileName}</p>
                  <p className="text-sm text-ink/70">{i.rowCount} transactions</p>
                </div>
                <button className="px-2 py-2 font-medium text-money-out" aria-label={`Delete ${i.fileName}`}
                  onClick={() => {
                    if (confirm(`Delete the ${i.rowCount} transactions from "${i.fileName}"?`))
                      deleteImport(i.id).catch(() => setError('Could not delete. Please reload and try again.'))
                  }}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
