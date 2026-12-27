import Dexie, { type EntityTable } from 'dexie'
import { payeeKey, type UserRule } from './categories'
import type { Mapping, ParsedRow } from './import/parse'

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
}

export interface Transaction extends ParsedRow {
  id: number
  profileId: number
  importId: number
  category?: string // set only when the user chooses one for this transaction
}

export const db = new Dexie('meme') as Dexie & {
  profiles: EntityTable<Profile, 'id'>
  settings: EntityTable<{ key: string; value: number }, 'key'>
  imports: EntityTable<ImportRecord, 'id'>
  transactions: EntityTable<Transaction, 'id'>
  rules: EntityTable<UserRule & { id: number; profileId: number }, 'id'>
}

// Add tables or indexes in a new version() block; never edit a released one.
db.version(1).stores({ profiles: '++id', settings: 'key' })
db.version(2).stores({ imports: '++id, profileId', transactions: '++id, profileId, importId' })
db.version(3).stores({ rules: '++id, profileId' })

/** Saves a correction for one transaction, or for every similar one including future imports. */
export function setCategory(t: Transaction, category: string, allSimilar: boolean) {
  return db.transaction('rw', db.transactions, db.rules, async () => {
    if (!allSimilar) return void (await db.transactions.update(t.id, { category }))
    const match = payeeKey(t.description)
    const same = (r: { direction: string }) => r.direction === t.direction
    await db.rules.where('profileId').equals(t.profileId).filter((r) => same(r) && r.match === match).delete()
    await db.rules.add({ profileId: t.profileId, match, direction: t.direction, category })
    // Older one-off choices on these rows would otherwise override the new rule.
    await db.transactions.where('profileId').equals(t.profileId)
      .filter((r) => same(r) && payeeKey(r.description) === match)
      .modify((r) => { delete r.category })
  })
}

export function saveImport(profileId: number, fileName: string, columnMapping: Mapping, rows: ParsedRow[]) {
  return db.transaction('rw', db.imports, db.transactions, async () => {
    const importId = await db.imports.add({
      profileId, fileName, columnMapping, importedAt: Date.now(), rowCount: rows.length,
    })
    await db.transactions.bulkAdd(rows.map((r) => ({ ...r, profileId, importId })))
  })
}

export const deleteImport = (id: number) =>
  db.transaction('rw', db.imports, db.transactions, async () => {
    await db.transactions.where('importId').equals(id).delete()
    await db.imports.delete(id)
  })

export async function createProfile(data: Pick<Profile, 'name' | 'mode' | 'currency'>) {
  await db.transaction('rw', db.profiles, db.settings, async () => {
    const id = await db.profiles.add({ ...data, createdAt: Date.now() })
    await db.settings.put({ key: 'activeProfile', value: id })
  })
}

export const switchProfile = (id: number) => db.settings.put({ key: 'activeProfile', value: id })

export const deleteProfile = (id: number) =>
  db.transaction('rw', [db.profiles, db.imports, db.transactions, db.rules], async () => {
    await db.rules.where('profileId').equals(id).delete()
    await db.transactions.where('profileId').equals(id).delete()
    await db.imports.where('profileId').equals(id).delete()
    await db.profiles.delete(id)
  })

export async function deleteAllData() {
  await db.delete()
  await db.open()
}
