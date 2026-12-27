import { randomBytes } from '@noble/ciphers/utils.js'
import { readSnapshot, replaceAll, type Snapshot } from './db'
import { decrypt, deriveKey, encrypt, ITERATIONS } from './vault'

// File layout: "MEME1" | 16 byte salt | 12 byte nonce + ciphertext
const MAGIC = 'MEME1'

export async function makeBackup(password: string) {
  const salt = randomBytes(16)
  const key = await deriveKey(password, salt, ITERATIONS)
  const body = encrypt(key, await readSnapshot())
  return new Blob([MAGIC, salt as BlobPart, body as BlobPart], { type: 'application/octet-stream' })
}

export async function openBackup(file: Blob, password: string): Promise<Snapshot> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes.length < 50 || new TextDecoder().decode(bytes.slice(0, 5)) !== MAGIC) {
    throw new Error('This is not a MEME backup file.')
  }
  const key = await deriveKey(password, bytes.slice(5, 21), ITERATIONS)
  let data: Snapshot
  try {
    data = decrypt<Snapshot>(key, bytes.slice(21))
  } catch {
    throw new Error('Wrong password, or the file is damaged.')
  }
  if (![data.profiles, data.imports, data.transactions, data.rules].every(Array.isArray)) {
    throw new Error('This backup is incomplete.')
  }
  return data
}

export const restoreBackup = replaceAll
