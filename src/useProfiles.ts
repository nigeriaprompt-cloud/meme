import { useLiveQuery } from 'dexie-react-hooks'
import { db, readProfiles } from './db'

export function useProfiles() {
  return useLiveQuery(async () => {
    try {
      const profiles = await readProfiles()
      const saved = await db.settings.get('activeProfile')
      const active = profiles.find((p) => p.id === saved?.value) ?? profiles[0]
      return { profiles, active, failed: false }
    } catch {
      return { profiles: [], active: undefined, failed: true }
    }
  })
}
