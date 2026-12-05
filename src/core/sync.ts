// Camada de sincronização (Local ↔ Nuvem) — spec 03 §1.4.
// v1 roda 100% local. Esta interface isola o transporte para plugar o
// Supabase Free Tier (região São Paulo) sem tocar no domínio. O cloud recebe
// apenas ciphertext (eventos já cifrados pelo event store).

import type { EventRecord } from '../types'

export interface SyncStatus {
  savedLocal: boolean
  synced: boolean
  pendingCount: number
  lastSyncAt?: string
  note: string
}

export interface SyncAdapter {
  name: string
  status(): Promise<SyncStatus>
  push(events: EventRecord[]): Promise<void>
  pull(): Promise<EventRecord[]>
}

/** v1: somente local. Mantém o contrato para o adaptador Supabase (próxima etapa). */
export class LocalOnlySync implements SyncAdapter {
  name = 'local-only'
  async status(): Promise<SyncStatus> {
    return {
      savedLocal: true,
      synced: false,
      pendingCount: 0,
      note: 'Nuvem a configurar (Supabase) — dados preservados apenas neste dispositivo',
    }
  }
  async push(): Promise<void> {
    // Sem transporte na v1.
  }
  async pull(): Promise<EventRecord[]> {
    return []
  }
}
