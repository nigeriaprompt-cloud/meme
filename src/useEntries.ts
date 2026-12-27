import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { categorise } from './categories'
import { db, type Profile } from './db'

/** The profile's transactions with categories applied; undefined while loading. */
export function useEntries(profile: Profile) {
  const stored = useLiveQuery(async () => ({
    rows: await db.transactions.where('profileId').equals(profile.id).toArray(),
    rules: await db.rules.where('profileId').equals(profile.id).toArray(),
  }), [profile.id])
  return useMemo(() => stored && categorise(profile.mode, stored.rows, stored.rules), [stored, profile.mode])
}
