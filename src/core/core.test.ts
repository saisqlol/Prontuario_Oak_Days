// Testes das funções puras (calculadoras) e do núcleo de integridade (event store).

import { describe, it, expect } from 'vitest'
import { dueDateNaegele, gestationalAge, computeGpa, computeImc, shouldCorrectByUsg } from '../clinical/calculators'
import { CryptoService } from './crypto'
import type { CryptoLike } from './crypto'
import { EventStore } from './eventStore'
import type { StorageAdapter } from '../lib/storage'
import { projectEvents } from './projectors'
import type { DecryptedEvent } from './projectors'
import { exportBackup, importBackup } from './backup'

describe('calculadoras obstétricas', () => {
  it('DPP por Naegele — DUM 10/01 → 17/10 do mesmo ano', () => {
    expect(dueDateNaegele('2026-01-10')).toBe('2026-10-17')
  })

  it('DPP por Naegele — DUM 15/11 → 22/08 do ano seguinte', () => {
    expect(dueDateNaegele('2026-11-15')).toBe('2027-08-22')
  })

  it('Idade gestacional em semanas + dias', () => {
    const ref = new Date(2026, 11, 25) // 25/12/2026
    const ig = gestationalAge('2026-10-14', ref) // 72 dias = 10s 2d
    expect(ig.weeks).toBe(10)
    expect(ig.days).toBe(2)
    expect(ig.label).toBe('10s 2d')
  })

  it('GPA — G2 P1 A0 com uma gestação atual', () => {
    const gpa = computeGpa([{ outcome: 'parto_vaginal' }], true)
    expect(gpa.label).toBe('G2 P1 A0')
  })

  it('GPA — aborto conta como A', () => {
    const gpa = computeGpa([{ outcome: 'parto_vaginal' }, { outcome: 'aborto' }], false)
    expect(gpa.label).toBe('G2 P1 A1')
  })

  it('IMC — 65kg / 1.65m = 23.9 (adequado)', () => {
    const r = computeImc(65, 165)
    expect(r.imc).toBe(23.9)
    expect(r.classification).toBe('adequado')
  })

  it('Critério de correção por USG (diferença > 5 dias até 9s)', () => {
    // DUM 49 dias vs CCN 8 semanas (56 dias) → diferença 7 > 5 → corrigir
    expect(shouldCorrectByUsg(49, 8)).toBe(true)
    // diferença 0 → não corrigir
    expect(shouldCorrectByUsg(49, 7)).toBe(false)
  })
})

// ---------- Helpers de teste ----------

function memStorage(): StorageAdapter {
  const m = new Map<string, Map<string, unknown>>()
  return {
    async init() {},
    async put(s: string, k: string, v: unknown) {
      if (!m.has(s)) m.set(s, new Map())
      m.get(s)!.set(k, v)
    },
    async get<T>(s: string, k: string) {
      return m.get(s)?.get(k) as T | undefined
    },
    async getAll<T>(s: string) {
      return [...(m.get(s)?.values() ?? [])] as T[]
    },
    async delete(s: string, k: string) {
      m.get(s)?.delete(k)
    },
    async clear(s: string) {
      m.set(s, new Map())
    },
  }
}

function fakeCrypto(): CryptoLike {
  return {
    async encryptJSON(obj: unknown) {
      return { data: btoa(JSON.stringify(obj)), iv: 'iv' }
    },
    async decryptJSON<T>(data: string) {
      return JSON.parse(atob(data)) as T
    },
    async encryptBytes(d: Uint8Array) {
      let s = ''
      for (const b of d) s += String.fromCharCode(b)
      return { data: btoa(s), iv: 'iv' }
    },
    async decryptBytes(data: string) {
      const s = atob(data)
      const out = new Uint8Array(s.length)
      for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
      return out
    },
  }
}

const actor = { id: 'a1', name: 'Dra. Teste', crm: 'CRM-SP 1', role: 'medica' as const }

describe('event store append-only + hash chain', () => {
  it('encadeia eventos e detecta adulteração', async () => {
    const storage = memStorage()
    const store = new EventStore(fakeCrypto(), storage)
    await store.init()
    const e1 = await store.append({ aggregateType: 'patient', aggregateId: 'p1', eventType: 'patient.created', payload: { name: 'Ana' }, actor })
    const e2 = await store.append({ aggregateType: 'patient', aggregateId: 'p1', eventType: 'patient.updated', payload: { name: 'Ana B.' }, actor })

    expect(e1.prevHash).toBe('GENESIS')
    expect(e2.prevHash).toBe(e1.hash)

    let verify = await store.verifyChain()
    expect(verify.valid).toBe(true)

    // adultera o payload armazenado de e1 → quebra a cadeia
    await storage.put('events', e1.id, { ...e1, payloadEnc: 'tampered' })
    verify = await store.verifyChain()
    expect(verify.valid).toBe(false)
    expect(verify.broken.length).toBeGreaterThan(0)
  })

  it('mantém sequência (seq) por agregado sem UPDATE destrutivo', async () => {
    const store = new EventStore(fakeCrypto(), memStorage())
    await store.init()
    await store.append({ aggregateType: 'encounter', aggregateId: 'e1', eventType: 'encounter.created', payload: { status: 'draft' }, actor })
    await store.append({ aggregateType: 'encounter', aggregateId: 'e1', eventType: 'encounter.finalized', payload: {}, actor })
    const byAgg = await store.byAggregate('e1')
    expect(byAgg.map((e) => e.seq)).toEqual([1, 2])
  })
})

describe('criptografia E2E (round-trip)', () => {
  it('deriva KEK, cifra e decifra JSON; chave errada não desbloqueia', async () => {
    const svc = new CryptoService({ t: 2, m: 19456, p: 1 })
    const locker = await svc.createMaster('frase-senha-teste-123')
    const { data, iv } = await svc.encryptJSON({ paciente: 'segredo' })
    const dec = await svc.decryptJSON<{ paciente: string }>(data, iv)
    expect(dec.paciente).toBe('segredo')
    expect(svc.unlocked).toBe(true)

    const svc2 = new CryptoService({ t: 2, m: 19456, p: 1 })
    expect(await svc2.unlock('senha-errada', locker)).toBe(false)
  })
})

// ---------- Modo (retrocompatibilidade e segregação) ----------

function decEvt(eventType: string, aggregateId: string, payload: Record<string, unknown>, occurredAt = '2026-01-01T00:00:00Z'): DecryptedEvent {
  return {
    id: Math.random().toString(36).slice(2),
    aggregateType: 'patient',
    aggregateId,
    seq: 1,
    eventType,
    occurredAt,
    deviceId: 'd',
    actorId: 'a',
    actorCrm: 'CRM',
    actorName: 'Dr',
    payloadEnc: '',
    iv: '',
    prevHash: 'GENESIS',
    hash: 'h',
    payload,
  }
}

function geralData(overrides: Record<string, unknown> = {}) {
  return {
    comorbidities: [],
    medications: [],
    allergies: [],
    familyHistory: [],
    habits: [],
    vaccinations: [],
    ...overrides,
  }
}

describe('modo (retrocompatibilidade e segregação)', () => {
  it('paciente legado sem mode vira "go" na projeção', () => {
    const events: DecryptedEvent[] = [
      decEvt('patient.created', 'p1', { id: 'p1', legal: {}, go: {}, priorObstetrics: [] }),
    ]
    const proj = projectEvents(events)
    expect(proj.patients.get('p1')?.mode).toBe('go')
  })

  it('paciente geral carrega mode e bloco geral', () => {
    const events: DecryptedEvent[] = [
      decEvt('patient.created', 'p2', {
        id: 'p2', mode: 'geral', legal: {}, go: {}, priorObstetrics: [],
        geral: geralData({ comorbidities: [{ id: 'c1', condition: 'HAS', status: 'ativo' }] }),
      }),
    ]
    const proj = projectEvents(events)
    const p = proj.patients.get('p2')!
    expect(p.mode).toBe('geral')
    expect(p.geral?.comorbidities).toHaveLength(1)
  })

  it('merge de geral preserva campos em patient.updated', () => {
    const events: DecryptedEvent[] = [
      decEvt('patient.created', 'p3', {
        id: 'p3', mode: 'geral', legal: {}, go: {}, priorObstetrics: [],
        geral: geralData({ comorbidities: [{ id: 'c1', condition: 'HAS', status: 'ativo' }] }),
      }, '2026-01-01T00:00:00Z'),
      decEvt('patient.updated', 'p3', {
        id: 'p3', mode: 'geral', legal: {}, go: {}, priorObstetrics: [],
        geral: geralData({ medications: [{ id: 'm1', name: 'Losartana', dose: '50 mg', frequency: '1x/dia', active: true }] }),
      }, '2026-01-02T00:00:00Z'),
    ]
    const proj = projectEvents(events)
    const p = proj.patients.get('p3')!
    expect(p.geral?.medications).toHaveLength(1)
  })
})

describe('backup (kv opcional, retrocompatível)', () => {
  it('exporta e importa preservando kv (modo)', async () => {
    const storage = memStorage()
    await storage.put('kv', 'app.mode', 'geral')
    const backup = await exportBackup(storage)
    expect(backup.kv).toEqual({ 'app.mode': 'geral' })

    const storage2 = memStorage()
    await importBackup(storage2, backup)
    expect(await storage2.get('kv', 'app.mode')).toBe('geral')
  })

  it('importa backup antigo sem kv sem quebrar', async () => {
    const storage2 = memStorage()
    await importBackup(storage2, {
      format: 'pep-go-backup', version: 1, exportedAt: 'x', deviceId: 'd',
      events: [], audit: [], attachments: [], locker: null,
    })
    expect(await storage2.get('kv', 'app.mode')).toBeUndefined()
  })
})
