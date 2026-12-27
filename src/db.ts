import Dexie, { type EntityTable } from 'dexie'
import { randomBytes } from '@noble/ciphers/utils.js'
import { payeeKey, type UserRule } from './categories'
import type { Account } from './import/accounts'
import type { Mapping, ParsedRow } from './import/parse'
import { decrypt, deriveKey, encrypt, ITERATIONS } from './vault'

export type Mode = 'personal' | 'business'

export const currencies = {
  NGN: 'Naira (₦)',
  USD: 'US dollar ($)',
  GBP: 'British pound (£)',
  EUR: 'Euro (€)',
  GHS: 'Ghana cedi (GH₵)',
  KES: 'Kenyan shilling (KSh)',
  ZAR: 'South African rand (R)',
} as const

export type Currency = keyof typeof currencies

export interface Profile {
  id: number
  name: string
  mode: Mode
  currency: Currency
  createdAt: number
}

export interface ImportRecord {
  id: number
  profileId: number
  fileName: string
  importedAt: number
  rowCount: number
  columnMapping: Mapping
  accounts?: Account[]
}

export interface Transaction extends ParsedRow {
  id: number
  profileId: number
  importId: number
  category?: string // set only when the user chooses one for this transaction
}

export type Rule = UserRule & { id: number; profileId: number }

export interface VaultMeta {
  salt: Uint8Array
  iterations: number
  check: Uint8Array
}

export const db = new Dexie('meme') as Dexie & {
  profiles: EntityTable<Profile, 'id'>
  settings: EntityTable<{ key: string; value: unknown }, 'key'>
  imports: EntityTable<ImportRecord, 'id'>
  transactions: EntityTable<Transaction, 'id'>
  rules: EntityTable<Rule, 'id'>
}

// Add tables or indexes in a new version() block; never edit a released one.
db.version(1).stores({ profiles: '++id', settings: 'key' })
db.version(2).stores({ imports: '++id, profileId', transactions: '++id, profileId, importId' })
db.version(3).stores({ rules: '++id, profileId' })

const dataTables = () => [db.profiles, db.imports, db.transactions, db.rules] as unknown as Dexie.Table<object, number>[]
const allTables = () => [...dataTables(), db.settings]

// ---------- Passcode ----------
// With a passcode on, rows keep only their index fields in the clear; the rest is in `sealed`.
// Always read and write data rows through the functions in this file.

const CLEAR = ['id', 'profileId', 'importId']
let unlocked: { key: Uint8Array; salt: string } | undefined

export const getVaultMeta = async () => (await db.settings.get('vault'))?.value as VaultMeta | undefined
export const isUnlocked = (meta: VaultMeta) => unlocked?.salt === meta.salt.join()

function seal<T extends object>(row: T, key: Uint8Array | undefined): T {
  if (!key) return row
  const clear: Record<string, unknown> = {}
  const secret: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(row)) (CLEAR.includes(k) ? clear : secret)[k] = v
  return { ...clear, sealed: encrypt(key, secret) } as T
}

function open<T extends object>(row: T): T {
  const { sealed, ...clear } = row as T & { sealed?: Uint8Array }
  if (!sealed) return row
  if (!unlocked) throw new Error('MEME is locked.')
  return { ...decrypt<object>(unlocked.key, sealed), ...clear } as T
}

/** The key to write with. Call inside a transaction that includes db.settings. */
async function writeKey() {
  const meta = await getVaultMeta()
  if (!meta) return undefined
  if (!isUnlocked(meta)) throw new Error('MEME is locked. Reload the page.')
  return unlocked!.key
}

export async function unlock(passcode: string) {
  const meta = await getVaultMeta()
  if (!meta) return true
  const key = await deriveKey(passcode, meta.salt, meta.iterations)
  try {
    decrypt(key, meta.check)
  } catch {
    return false
  }
  unlocked = { key, salt: meta.salt.join() }
  return true
}

export async function enablePasscode(passcode: string) {
  const salt = randomBytes(16)
  const key = await deriveKey(passcode, salt)
  unlocked = { key, salt: salt.join() }
  try {
    await db.transaction('rw', allTables(), async () => {
      if (await getVaultMeta()) throw new Error('A passcode is already set.')
      for (const table of dataTables()) {
        await table.bulkPut((await table.toArray()).map((row) => seal(row, key)))
      }
      await db.settings.put({ key: 'vault', value: { salt, iterations: ITERATIONS, check: encrypt(key, 'meme') } })
    })
  } catch (error) {
    unlocked = undefined
    throw error
  }
}

/** Returns false if the passcode is wrong. */
export async function disablePasscode(passcode: string) {
  if (!(await unlock(passcode))) return false
  await db.transaction('rw', allTables(), async () => {
    for (const table of dataTables()) {
      await table.bulkPut((await table.toArray()).map(open))
    }
    await db.settings.delete('vault')
  })
  unlocked = undefined
  return true
}

// ---------- Reading ----------

export const readProfiles = async () => (await db.profiles.toArray()).map(open)
export const readImports = async (profileId: number) =>
  (await db.imports.where('profileId').equals(profileId).toArray()).map(open)
export const readTransactions = async (profileId: number) =>
  (await db.transactions.where('profileId').equals(profileId).toArray()).map(open)
export const readRules = async (profileId: number) =>
  (await db.rules.where('profileId').equals(profileId).toArray()).map(open)

// ---------- Writing ----------

export function saveImport(profileId: number, fileName: string, columnMapping: Mapping, rows: ParsedRow[], accounts: Account[] = []) {
  return db.transaction('rw', [db.imports, db.transactions, db.settings], async () => {
    const key = await writeKey()
    const record = { profileId, fileName, columnMapping, importedAt: Date.now(), rowCount: rows.length, ...(accounts.length ? { accounts } : {}) }
    const importId = await db.imports.add(seal(record, key))
    await db.transactions.bulkAdd(rows.map((r) => seal({ ...r, profileId, importId }, key)))
  })
}

export const deleteImport = (id: number) =>
  db.transaction('rw', db.imports, db.transactions, async () => {
    await db.transactions.where('importId').equals(id).delete()
    await db.imports.delete(id)
  })

export function createProfile(data: Pick<Profile, 'name' | 'mode' | 'currency'>) {
  return db.transaction('rw', db.profiles, db.settings, async () => {
    const key = await writeKey()
    const id = await db.profiles.add(seal({ ...data, createdAt: Date.now() }, key) as Profile)
    await db.settings.put({ key: 'activeProfile', value: id })
  })
}

export const switchProfile = (id: number) => db.settings.put({ key: 'activeProfile', value: id })

export const deleteProfile = (id: number) =>
  db.transaction('rw', dataTables(), async () => {
    await db.rules.where('profileId').equals(id).delete()
    await db.transactions.where('profileId').equals(id).delete()
    await db.imports.where('profileId').equals(id).delete()
    await db.profiles.delete(id)
  })

/** Saves a correction for one transaction, or for every similar one including future imports. */
export function setCategory(t: Transaction, category: string, allSimilar: boolean) {
  return db.transaction('rw', [db.transactions, db.rules, db.settings], async () => {
    const key = await writeKey()
    if (!allSimilar) {
      const row = await db.transactions.get(t.id)
      if (row) await db.transactions.put(seal({ ...open(row), category }, key))
      return
    }
    const match = payeeKey(t.description)
    const same = (r: { direction: string }) => r.direction === t.direction
    const old = (await readRules(t.profileId)).filter((r) => same(r) && r.match === match)
    await db.rules.bulkDelete(old.map((r) => r.id))
    await db.rules.add(seal({ profileId: t.profileId, match, direction: t.direction, category }, key) as Rule)
    // Older one-off choices on these rows would otherwise override the new rule.
    const chosen = (await readTransactions(t.profileId))
      .filter((r) => r.category !== undefined && same(r) && payeeKey(r.description) === match)
    for (const row of chosen) delete row.category
    await db.transactions.bulkPut(chosen.map((r) => seal(r, key)))
  })
}

// ---------- Everything at once (backup and delete) ----------

export interface Snapshot {
  profiles: Profile[]
  imports: ImportRecord[]
  transactions: Transaction[]
  rules: Rule[]
}

export const readSnapshot = (): Promise<Snapshot> =>
  db.transaction('r', allTables(), async () => ({
    profiles: (await db.profiles.toArray()).map(open),
    imports: (await db.imports.toArray()).map(open),
    transactions: (await db.transactions.toArray()).map(open),
    rules: (await db.rules.toArray()).map(open),
  }))

/** Replaces all data on this device. The current passcode, if any, stays. */
export const replaceAll = (data: Snapshot) =>
  db.transaction('rw', allTables(), async () => {
    const key = await writeKey()
    for (const table of dataTables()) await table.clear()
    await db.profiles.bulkAdd(data.profiles.map((r) => seal(r, key)))
    await db.imports.bulkAdd(data.imports.map((r) => seal(r, key)))
    await db.transactions.bulkAdd(data.transactions.map((r) => seal(r, key)))
    await db.rules.bulkAdd(data.rules.map((r) => seal(r, key)))
    await db.settings.delete('activeProfile')
  })

export async function deleteAllData() {
  await db.delete()
  unlocked = undefined
  await db.open()
}
