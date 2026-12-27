import Dexie, { type EntityTable } from 'dexie'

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

export const db = new Dexie('meme') as Dexie & {
  profiles: EntityTable<Profile, 'id'>
  settings: EntityTable<{ key: string; value: number }, 'key'>
}

// Later steps add their tables in a new version() block.
db.version(1).stores({ profiles: '++id', settings: 'key' })

export async function createProfile(data: Pick<Profile, 'name' | 'mode' | 'currency'>) {
  await db.transaction('rw', db.profiles, db.settings, async () => {
    const id = await db.profiles.add({ ...data, createdAt: Date.now() })
    await db.settings.put({ key: 'activeProfile', value: id })
  })
}

export const switchProfile = (id: number) => db.settings.put({ key: 'activeProfile', value: id })

// When transactions arrive, their rows must be removed here too.
export const deleteProfile = (id: number) => db.profiles.delete(id)

export async function deleteAllData() {
  await db.delete()
  await db.open()
}
