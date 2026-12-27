/**
 * Encryption for data at rest and for backup files. AES-256-GCM (@noble/ciphers, synchronous
 * so it can run inside database transactions) with a PBKDF2-SHA256 key from the passcode.
 * The key lives only in memory.
 */
import { gcm } from '@noble/ciphers/aes.js'
import { randomBytes } from '@noble/ciphers/utils.js'

export const ITERATIONS = 600_000
export const MIN_PASSCODE = 6

export async function deriveKey(passcode: string, salt: Uint8Array, iterations = ITERATIONS) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, material, 256)
  return new Uint8Array(bits)
}

export function encrypt(key: Uint8Array, value: unknown) {
  const nonce = randomBytes(12)
  const body = gcm(key, nonce).encrypt(new TextEncoder().encode(JSON.stringify(value)))
  const out = new Uint8Array(nonce.length + body.length)
  out.set(nonce)
  out.set(body, nonce.length)
  return out
}

/** Throws if the key is wrong or the data was changed. */
export function decrypt<T>(key: Uint8Array, data: Uint8Array): T {
  return JSON.parse(new TextDecoder().decode(gcm(key, data.slice(0, 12)).decrypt(data.slice(12))))
}
