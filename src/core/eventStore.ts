// Event store append-only com hash chain — spec 01 §3.8, spec 03 §2.
// Toda mutação é um EVENTO imutável. Nunca UPDATE/DELETE destrutivo em
// registro clínico finalizado: correção é um novo evento (adendo/errata).

import type { Actor, EventRecord } from '../types'
import type { CryptoLike } from './crypto'
import { sha256Hex } from './crypto'
import { randomId, nowIso } from '../lib/utils'
import type { StorageAdapter } from '../lib/storage'

export type AggregateType = EventRecord['aggregateType']

export interface AppendInput {
  aggregateType: AggregateType
  aggregateId: string
  eventType: string
  payload: unknown
  actor: Actor
}

function canonical(event: Omit<EventRecord, 'hash'>): string {
  return [
    event.prevHash,
    event.aggregateType,
    event.aggregateId,
    String(event.seq),
    event.eventType,
    event.occurredAt,
    event.deviceId,
    event.actorId,
    event.payloadEnc,
    event.iv,
  ].join('|')
}

const deviceIdCache = { value: '' }

export class EventStore {
  constructor(private crypto: CryptoLike, private storage: StorageAdapter) {}

  async init(): Promise<void> {
    await this.storage.init()
  }

  async append(input: AppendInput): Promise<EventRecord> {
    const all = await this.storage.getAll<EventRecord>('events')
    const sameAggregate = all.filter((e) => e.aggregateId === input.aggregateId && e.aggregateType === input.aggregateType)
    const seq = sameAggregate.reduce((m, e) => Math.max(m, e.seq), 0) + 1
    const prev = sameAggregate.sort((a, b) => a.seq - b.seq).at(-1)
    const prevHash = prev ? prev.hash : 'GENESIS'

    const { data, iv } = await this.crypto.encryptJSON(input.payload)
    const event: EventRecord = {
      id: randomId(),
      aggregateType: input.aggregateType,
      aggregateId: input.aggregateId,
      seq,
      eventType: input.eventType,
      occurredAt: nowIso(),
      deviceId: this.deviceId(),
      actorId: input.actor.id,
      actorCrm: input.actor.crm,
      actorName: input.actor.name,
      payloadEnc: data,
      iv,
      prevHash,
      hash: '',
    }
    event.hash = sha256Hex([canonical(event)])
    await this.storage.put('events', event.id, event)
    return event
  }

  async all(): Promise<EventRecord[]> {
    const events = await this.storage.getAll<EventRecord>('events')
    return events.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.seq - b.seq)
  }

  async byAggregate(aggregateId: string): Promise<EventRecord[]> {
    const events = await this.all()
    return events.filter((e) => e.aggregateId === aggregateId)
  }

  /** Verifica a integridade da cadeia (detecção de adulteração). */
  async verifyChain(): Promise<{ valid: boolean; broken: EventRecord[] }> {
    const events = await this.all()
    const broken: EventRecord[] = []
    const lastHashByAggregate = new Map<string, string>()
    for (const e of events.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.seq - b.seq)) {
      const key = `${e.aggregateType}:${e.aggregateId}`
      const expectedPrev = lastHashByAggregate.get(key) ?? 'GENESIS'
      if (e.prevHash !== expectedPrev) {
        broken.push(e)
        continue
      }
      const recomputed = sha256Hex([canonical(e)])
      if (recomputed !== e.hash) broken.push(e)
      lastHashByAggregate.set(key, e.hash)
    }
    return { valid: broken.length === 0, broken }
  }

  async count(): Promise<number> {
    return (await this.storage.getAll<EventRecord>('events')).length
  }

  private deviceId(): string {
    const K = 'pep-go-device-id'
    if (typeof localStorage !== 'undefined') {
      let id = localStorage.getItem(K)
      if (!id) {
        id = randomId()
        localStorage.setItem(K, id)
      }
      return id
    }
    if (!deviceIdCache.value) deviceIdCache.value = randomId()
    return deviceIdCache.value
  }
}
