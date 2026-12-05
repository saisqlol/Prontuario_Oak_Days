// Trilha de auditoria imutável (mutação E acesso) — spec 01 §3.8, spec 03 §2.2.
// Registra leituras, exportações, mutações e assinaturas com hash chain própria.

import type { Actor, AuditEntry } from '../types'
import type { CryptoLike } from './crypto'
import { sha256Hex } from './crypto'
import { randomId, nowIso } from '../lib/utils'
import type { StorageAdapter } from '../lib/storage'

export class AuditLog {
  constructor(private crypto: CryptoLike, private storage: StorageAdapter) {}

  async record(action: string, target: string, actor: Actor, meta: Record<string, unknown> = {}): Promise<AuditEntry> {
    const all = await this.storage.getAll<AuditEntry>('audit')
    const prev = all.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt)).at(-1)
    const prevHash = prev ? prev.hash : 'GENESIS'
    const { data, iv } = await this.crypto.encryptJSON(meta)
    const entry: AuditEntry = {
      id: randomId(),
      occurredAt: nowIso(),
      actorId: actor.id,
      actorCrm: actor.crm,
      actorName: actor.name,
      action,
      target,
      metaEnc: data,
      iv,
      prevHash,
      hash: '',
    }
    entry.hash = sha256Hex([prevHash, entry.occurredAt, entry.actorId, entry.action, entry.target, entry.metaEnc, entry.iv])
    await this.storage.put('audit', entry.id, entry)
    return entry
  }

  async all(): Promise<AuditEntry[]> {
    const entries = await this.storage.getAll<AuditEntry>('audit')
    return entries.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
  }

  async verifyChain(): Promise<{ valid: boolean; broken: AuditEntry[] }> {
    const entries = (await this.storage.getAll<AuditEntry>('audit')).sort((a, b) =>
      a.occurredAt.localeCompare(b.occurredAt),
    )
    const broken: AuditEntry[] = []
    let prevHash = 'GENESIS'
    for (const e of entries) {
      const recomputed = sha256Hex([prevHash, e.occurredAt, e.actorId, e.action, e.target, e.metaEnc, e.iv])
      if (e.prevHash !== prevHash || e.hash !== recomputed) broken.push(e)
      prevHash = e.hash
    }
    return { valid: broken.length === 0, broken }
  }
}
