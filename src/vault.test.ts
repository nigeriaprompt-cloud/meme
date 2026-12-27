import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { makeBackup, openBackup, restoreBackup } from './backup'
import * as store from './db'
import { detectMapping } from './import/parse'

const raw = async () =>
  JSON.stringify(await Promise.all([store.db.profiles, store.db.imports, store.db.transactions, store.db.rules].map((t) => t.toArray())))

describe('passcode and backup', () => {
  it('encrypts, unlocks, backs up, restores and removes the passcode', { timeout: 30_000 }, async () => {
    await store.createProfile({ name: 'Secret Ada', mode: 'personal', currency: 'NGN' })
    const [profile] = await store.readProfiles()
    const row = { date: '2026-01-01', description: 'SECRET PAYEE', amountMinor: 100, direction: 'out' as const }
    await store.saveImport(profile.id, 'secret.csv', detectMapping([['Date']]), [row])

    await store.enablePasscode('correct horse')
    expect(await raw()).not.toMatch(/secret/i)
    const [saved] = await store.readTransactions(profile.id)
    expect(saved.description).toBe('SECRET PAYEE')

    await store.setCategory(saved, 'Health', true)
    await store.setCategory(saved, 'Loans', false)
    await store.saveImport(profile.id, 'secret2.csv', detectMapping([['Date']]), [row])
    expect(await raw()).not.toMatch(/secret|health|loans/i)
    expect((await store.readRules(profile.id))[0].category).toBe('Health')
    expect((await store.readTransactions(profile.id))[0].category).toBe('Loans')

    const meta = (await store.getVaultMeta())!
    expect(await store.unlock('wrong pass')).toBe(false)
    expect(await store.unlock('correct horse')).toBe(true)
    expect(store.isUnlocked(meta)).toBe(true)

    const file = await makeBackup('backup pass')
    await expect(openBackup(file, 'nope nope')).rejects.toThrow('Wrong password')
    await expect(openBackup(new Blob(['hello']), 'x')).rejects.toThrow('not a MEME backup')
    const snapshot = await openBackup(file, 'backup pass')
    await store.deleteProfile(profile.id)
    await restoreBackup(snapshot)
    expect(await store.readTransactions(profile.id)).toHaveLength(2)
    expect(await raw()).not.toMatch(/secret/i)

    expect(await store.disablePasscode('wrong pass')).toBe(false)
    expect(await store.disablePasscode('correct horse')).toBe(true)
    expect(await raw()).toMatch(/SECRET PAYEE/)
  })
})
