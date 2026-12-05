// Criptografia E2E (zero-knowledge) — spec 01 §3.7/§3.8, spec 03 §5.1.
// - AES-256-GCM (Web Crypto) por campo/anexo.
// - Chave-mestra (KEK) derivada de frase-senha com Argon2id (@noble/hashes).
// - Nunca expõe chaves; o cloud recebe apenas ciphertext.

import { argon2id } from '@noble/hashes/argon2'
import { sha256 } from '@noble/hashes/sha2'
import { randomBytes, bytesToHex } from '@noble/hashes/utils'

const enc = new TextEncoder()
const dec = new TextDecoder()

export function toB64(u8: Uint8Array): string {
  let s = ''
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i])
  return btoa(s)
}
export function fromB64(b64: string): Uint8Array {
  const s = atob(b64)
  const u8 = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i)
  return u8
}

export function sha256Hex(parts: string[]): string {
  return bytesToHex(sha256(enc.encode(parts.join('|'))))
}

/** Interface mínima de criptografia usada pelo event store (permite injetar fake em testes). */
export interface CryptoLike {
  encryptJSON(obj: unknown): Promise<{ data: string; iv: string }>
  decryptJSON<T>(data: string, iv: string): Promise<T>
  encryptBytes(data: Uint8Array): Promise<{ data: string; iv: string }>
  decryptBytes(data: string, iv: string): Promise<Uint8Array>
}

export interface ArgonParams {
  t: number
  m: number // KiB
  p: number
}

const DEFAULT_ARGON: ArgonParams = { t: 3, m: 65536, p: 4 } // OWASP-ish (64 MiB)
const VERIFIER = 'PEP-GO-VERIFIER-1'

export interface LockerRecord {
  saltB64: string
  verifierB64: string
  verifierIvB64: string
  argon: ArgonParams
}

async function importAesKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

export class CryptoService implements CryptoLike {
  private kek: CryptoKey | null = null
  private argon: ArgonParams = DEFAULT_ARGON
  unlocked = false

  constructor(argon: ArgonParams = DEFAULT_ARGON) {
    this.argon = argon
  }

  private async deriveKek(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
    const raw = argon2id(enc.encode(passphrase), salt, {
      t: this.argon.t,
      m: this.argon.m,
      p: this.argon.p,
      dkLen: 32,
    })
    return importAesKey(raw)
  }

  /** Cria a chave-mestra a partir de uma frase-senha (primeira execução). */
  async createMaster(passphrase: string): Promise<LockerRecord> {
    const salt = randomBytes(16)
    this.kek = await this.deriveKek(passphrase, salt)
    const { iv, ct } = await this._encrypt(enc.encode(VERIFIER))
    this.unlocked = true
    return {
      saltB64: toB64(salt),
      verifierB64: toB64(ct),
      verifierIvB64: toB64(iv),
      argon: this.argon,
    }
  }

  async unlock(passphrase: string, locker: LockerRecord): Promise<boolean> {
    const salt = fromB64(locker.saltB64)
    this.argon = locker.argon ?? this.argon
    const key = await this.deriveKek(passphrase, salt)
    try {
      const pt = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: fromB64(locker.verifierIvB64) },
        key,
        fromB64(locker.verifierB64),
      )
      if (dec.decode(pt) !== VERIFIER) return false
      this.kek = key
      this.unlocked = true
      return true
    } catch {
      return false
    }
  }

  lock(): void {
    this.kek = null
    this.unlocked = false
  }

  private async _encrypt(data: Uint8Array): Promise<{ iv: Uint8Array; ct: Uint8Array }> {
    if (!this.kek) throw new Error('Cofre bloqueado — desbloqueie com a frase-senha')
    const iv = randomBytes(12)
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.kek, data)
    return { iv, ct: new Uint8Array(ct) }
  }

  private async _decrypt(iv: Uint8Array, ct: Uint8Array): Promise<Uint8Array> {
    if (!this.kek) throw new Error('Cofre bloqueado')
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, this.kek, ct)
    return new Uint8Array(pt)
  }

  async encryptJSON(obj: unknown): Promise<{ data: string; iv: string }> {
    const { iv, ct } = await this._encrypt(enc.encode(JSON.stringify(obj)))
    return { data: toB64(ct), iv: toB64(iv) }
  }

  async decryptJSON<T>(data: string, iv: string): Promise<T> {
    const pt = await this._decrypt(fromB64(iv), fromB64(data))
    return JSON.parse(dec.decode(pt)) as T
  }

  async encryptBytes(data: Uint8Array): Promise<{ data: string; iv: string }> {
    const { iv, ct } = await this._encrypt(data)
    return { data: toB64(ct), iv: toB64(iv) }
  }

  async decryptBytes(data: string, iv: string): Promise<Uint8Array> {
    return this._decrypt(fromB64(iv), fromB64(data))
  }
}
