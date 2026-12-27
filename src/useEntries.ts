import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { categorise } from './categories'
import { readRules, readTransactions, type Profile } from './db'

/** The profile's transactions with categories applied; undefined while loading. */
export function useEntries(profile: Profile) {
  const stored = useLiveQuery(async () => ({
    rows: await readTransactions(profile.id),
    rules: await readRules(profile.id),
  }), [profile.id])
  return useMemo(() => stored && categorise(profile.mode, stored.rows, stored.rules), [stored, profile.mode])
}
