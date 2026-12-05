// Backup e restauração testável (NGS2) — spec 01 §3.2, spec 03 §3.3.
// Exporta apenas ciphertext (E2E preservado): o backup é inútil sem a frase-senha.

import type { AuditEntry, EventRecord } from '../types'
import type { LockerRecord } from '../core/crypto'
import type { StorageAdapter } from '../lib/storage'
import { nowIso } from '../lib/utils'

export interface AttachmentBlobRecord {
  id: string
  data: string
  iv: string
  mimeType: string
}

export interface BackupFile {
  format: 'pep-go-backup'
  version: 1
  exportedAt: string
  deviceId: string
  events: EventRecord[]
  audit: AuditEntry[]
  attachments: AttachmentBlobRecord[]
  locker: LockerRecord | null
  kv?: Record<string, unknown> // NOVO — preferências locais (ex.: app.mode), retrocompatível
}

export async function exportBackup(storage: StorageAdapter): Promise<BackupFile> {
  await storage.init()
  const [events, audit, attachments, locker, appMode] = await Promise.all([
    storage.getAll<EventRecord>('events'),
    storage.getAll<AuditEntry>('audit'),
    storage.getAll<AttachmentBlobRecord>('attachments'),
    storage.get<LockerRecord>('locker', 'master'),
    storage.get<unknown>('kv', 'app.mode'),
  ])
  return {
    format: 'pep-go-backup',
    version: 1,
    exportedAt: nowIso(),
    deviceId: (typeof localStorage !== 'undefined' ? localStorage.getItem('pep-go-device-id') : null) ?? 'unknown',
    events,
    audit,
    attachments,
    locker: locker ?? null,
    kv: appMode !== undefined ? { 'app.mode': appMode } : undefined,
  }
}

export async function importBackup(storage: StorageAdapter, file: BackupFile): Promise<{ events: number; audit: number; attachments: number }> {
  if (file?.format !== 'pep-go-backup') throw new Error('Arquivo de backup inválido')
  await storage.init()
  await storage.clear('events')
  await storage.clear('audit')
  await storage.clear('attachments')
  for (const e of file.events ?? []) await storage.put('events', e.id, e)
  for (const a of file.audit ?? []) await storage.put('audit', a.id, a)
  for (const a of file.attachments ?? []) await storage.put('attachments', a.id, a)
  if (file.locker) await storage.put('locker', 'master', file.locker)
  for (const [k, v] of Object.entries(file.kv ?? {})) await storage.put('kv', k, v)
  return { events: file.events?.length ?? 0, audit: file.audit?.length ?? 0, attachments: file.attachments?.length ?? 0 }
}

export function downloadJson(obj: unknown, fileName: string): void {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}
