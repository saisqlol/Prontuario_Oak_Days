// Orquestrador central (serviço + estado) — fonte de verdade local.
// Liga criptografia, event store, auditoria, projeções, backup e assinatura.

import type {
  Actor, Attachment, AttachmentType, AuditEntry, DoctorProfile, Encounter, EncounterBody,
  GestationalEpisode, MedicalDocument, DocumentBody, Mode, Patient, PatientGoData, PatientGeraisData,
  PatientLegalData, PriorObstetric, DeliveryRecord,
} from '../types'
import { CryptoService } from './crypto'
import type { LockerRecord } from './crypto'
import { EventStore } from './eventStore'
import { AuditLog } from './audit'
import { storage } from '../lib/storage'
import { projectEvents } from './projectors'
import type { Projection, DecryptedEvent, Addendum } from './projectors'
import { LocalOnlySync } from './sync'
import type { SyncAdapter, SyncStatus } from './sync'
import { exportBackup, importBackup } from './backup'
import type { BackupFile, AttachmentBlobRecord } from './backup'
import { createSignProvider } from '../documents/signature'
import type { SignProvider, RemoteSignConfig } from '../documents/signature'
import { generateDocumentPdf } from '../documents/pdf'
import { buildDocumentText } from '../documents/documentFactory'
import type { DocumentRenderInput } from '../documents/documentFactory'
import { generatePatientCopyPdf } from '../documents/patientCopy'
import type { PatientCopyInput } from '../documents/patientCopy'
import { randomId, nowIso } from '../lib/utils'

const LOCKER_KEY = 'master'
const ACTOR_KEY = 'actor-id'
const MODE_KEY = 'app.mode'
const DEMO_KEY = 'app.isDemo'

export interface AppSnapshot {
  unlocked: boolean
  lockerExists: boolean
  mode: Mode
  isDemo: boolean
  profile: DoctorProfile | null
  patients: Patient[]
  episodes: GestationalEpisode[]
  encounters: Encounter[]
  addendums: Addendum[]
  documents: MedicalDocument[]
  attachments: Attachment[]
  auditEntries: AuditEntry[]
  chainValid: boolean
  syncStatus: SyncStatus
}

export class PepStore {
  private cipher = new CryptoService()
  private events: EventStore
  private audit: AuditLog
  private sync: SyncAdapter = new LocalOnlySync()
  private signProvider: SignProvider = createSignProvider()
  private projection: Projection = emptyProjection()
  private auditEntries: AuditEntry[] = []
  private _unlocked = false
  private _lockerExists = false
  private _mode: Mode = 'go'
  private _isDemo = false
  private _chainValid = true
  private _syncStatus: SyncStatus = { savedLocal: true, synced: false, pendingCount: 0, note: 'Nuvem a configurar (Supabase)' }
  private listeners = new Set<() => void>()

  constructor() {
    this.events = new EventStore(this.cipher, storage)
    this.audit = new AuditLog(this.cipher, storage)
  }

  async init(): Promise<void> {
    await this.events.init()
    this._lockerExists = (await storage.get<LockerRecord>('locker', LOCKER_KEY)) != null
    this._mode = (await storage.get<Mode>('kv', MODE_KEY)) ?? 'go'
    this._isDemo = (await storage.get<boolean>('kv', DEMO_KEY)) ?? false
    this._syncStatus = await this.sync.status()
    this.notify()
  }

  getMode(): Mode {
    return this._mode
  }

  async setMode(mode: Mode): Promise<void> {
    if (mode === this._mode) return
    this._mode = mode
    await storage.put('kv', MODE_KEY, mode)
    this.notify()
  }

  async setIsDemo(v: boolean): Promise<void> {
    this._isDemo = v
    await storage.put('kv', DEMO_KEY, v)
    this.notify()
  }

  async resetVault(): Promise<void> {
    await storage.clear('events')
    await storage.clear('audit')
    await storage.clear('attachments')
    await storage.clear('kv')
    await storage.clear('locker')
  }

  get snapshot(): AppSnapshot {
    return {
      unlocked: this._unlocked,
      lockerExists: this._lockerExists,
      mode: this._mode,
      isDemo: this._isDemo,
      profile: this.projection.profile,
      patients: [...this.projection.patients.values()].sort((a, b) => a.legal.name.localeCompare(b.legal.name)),
      episodes: [...this.projection.episodes.values()],
      encounters: [...this.projection.encounters.values()],
      addendums: [...this.projection.addendums.values()],
      documents: [...this.projection.documents.values()],
      attachments: [...this.projection.attachments.values()],
      auditEntries: this.auditEntries,
      chainValid: this._chainValid,
      syncStatus: this._syncStatus,
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    for (const l of this.listeners) l()
  }

  private async actor(): Promise<Actor> {
    const profile = this.projection.profile
    if (!profile) throw new Error('Perfil da médica não configurado')
    let id = await storage.get<string>('kv', ACTOR_KEY)
    if (!id) {
      id = randomId()
      await storage.put('kv', ACTOR_KEY, id)
    }
    return { id, name: profile.name, crm: profile.crm, rqe: profile.rqe, role: 'medica' }
  }

  private async rebuild(): Promise<void> {
    const raw = await this.events.all()
    const decrypted: DecryptedEvent[] = []
    for (const ev of raw) {
      try {
        const payload = await this.cipher.decryptJSON<Record<string, unknown>>(ev.payloadEnc, ev.iv)
        decrypted.push({ ...ev, payload })
      } catch {
        // evento ilegível (chave errada / corrompido) — preservado, não quebra o replay
      }
    }
    this.projection = projectEvents(decrypted)
    this.auditEntries = await this.audit.all()
    this._chainValid = (await this.events.verifyChain()).valid
    this._syncStatus = await this.sync.status()
    this.notify()
  }

  // ---------- Autenticação / chave-mestra ----------

  async createMaster(passphrase: string, profile: DoctorProfile): Promise<void> {
    const locker = await this.cipher.createMaster(passphrase)
    await storage.put('locker', LOCKER_KEY, locker)
    this._lockerExists = true
    this._unlocked = true
    // gera/recupera o actor-id antes de existir projeção de perfil
    let id = await storage.get<string>('kv', ACTOR_KEY)
    if (!id) {
      id = randomId()
      await storage.put('kv', ACTOR_KEY, id)
    }
    const act: Actor = { id, name: profile.name, crm: profile.crm, rqe: profile.rqe, role: 'medica' }
    await this.events.append({
      aggregateType: 'profile',
      aggregateId: 'doctor',
      eventType: 'profile.updated',
      payload: profile,
      actor: act,
    })
    await this.audit.record('auth.master_created', 'profile:doctor', act)
    await this.rebuild()
  }

  async unlock(passphrase: string): Promise<boolean> {
    const locker = await storage.get<LockerRecord>('locker', LOCKER_KEY)
    if (!locker) return false
    const ok = await this.cipher.unlock(passphrase, locker)
    if (!ok) {
      await this.audit.record('auth.unlock_failed', 'session', { id: 'unknown', name: 'unknown', crm: '', role: 'medica' })
      return false
    }
    this._unlocked = true
    await this.rebuild()
    await this.audit.record('auth.unlock', 'session', await this.actor())
    return true
  }

  async lock(): Promise<void> {
    this.cipher.lock()
    this._unlocked = false
    this.projection = emptyProjection()
    this.auditEntries = []
    this.notify()
  }

  // ---------- Perfil ----------

  async updateProfile(profile: DoctorProfile): Promise<void> {
    const act = await this.actor()
    await this.events.append({ aggregateType: 'profile', aggregateId: 'doctor', eventType: 'profile.updated', payload: profile, actor: act })
    await this.audit.record('profile.updated', 'profile:doctor', act)
    await this.rebuild()
  }

  // ---------- Paciente ----------

  async createPatient(legal: PatientLegalData, go: PatientGoData, mode: Mode = 'go', geral?: PatientGeraisData): Promise<Patient> {
    const act = await this.actor()
    const id = randomId()
    const patient: Patient = { id, mode, legal, go, geral, priorObstetrics: [], createdAt: nowIso() }
    await this.events.append({ aggregateType: 'patient', aggregateId: id, eventType: 'patient.created', payload: patient, actor: act })
    await this.audit.record('patient.created', `patient:${id}`, act, { mode })
    await this.rebuild()
    return patient
  }

  async updatePatient(patient: Patient): Promise<void> {
    const act = await this.actor()
    await this.events.append({ aggregateType: 'patient', aggregateId: patient.id, eventType: 'patient.updated', payload: patient, actor: act })
    await this.audit.record('patient.updated', `patient:${patient.id}`, act)
    await this.rebuild()
  }

  async addPriorObstetric(patientId: string, prior: Omit<PriorObstetric, 'id'>): Promise<void> {
    const patient = this.projection.patients.get(patientId)
    if (!patient) throw new Error('Paciente não encontrada')
    const updated: Patient = { ...patient, priorObstetrics: [...patient.priorObstetrics, { ...prior, id: randomId() }] }
    await this.updatePatient(updated)
  }

  async recordAccess(patientId: string): Promise<void> {
    if (!this._unlocked || !this.projection.profile) return
    await this.audit.record('read.patient', `patient:${patientId}`, await this.actor())
    this.auditEntries = await this.audit.all()
    this.notify()
  }

  // ---------- Episódio gestacional ----------

  async createEpisode(patientId: string, data: Partial<GestationalEpisode>): Promise<GestationalEpisode> {
    const act = await this.actor()
    const id = randomId()
    const ep: GestationalEpisode = {
      id,
      patientId,
      dum: data.dum ?? '',
      reference: 'dum',
      risk: data.risk ?? 'habitual',
      riskFactor: data.riskFactor,
      bloodType: data.bloodType,
      rhNegative: data.rhNegative,
      closed: false,
    }
    await this.events.append({ aggregateType: 'episode', aggregateId: id, eventType: 'episode.created', payload: ep, actor: act })
    await this.audit.record('episode.created', `episode:${id}`, act)
    await this.rebuild()
    return ep
  }

  async correctEpisode(episodeId: string, correctedDum: string, note: string): Promise<void> {
    const act = await this.actor()
    await this.events.append({
      aggregateType: 'episode',
      aggregateId: episodeId,
      eventType: 'episode.corrected',
      payload: { id: episodeId, correctedDum, correctionNote: note, correctionBy: act.name, correctionAt: nowIso() },
      actor: act,
    })
    await this.audit.record('episode.corrected', `episode:${episodeId}`, act)
    await this.rebuild()
  }

  async closeEpisode(episodeId: string, delivery: DeliveryRecord): Promise<void> {
    const act = await this.actor()
    await this.events.append({
      aggregateType: 'episode',
      aggregateId: episodeId,
      eventType: 'episode.closed',
      payload: { id: episodeId, closedAt: nowIso(), delivery },
      actor: act,
    })
    await this.audit.record('episode.closed', `episode:${episodeId}`, act)
    await this.rebuild()
  }

  // ---------- Consulta / Evolução (append-only) ----------

  async createEncounter(patientId: string, body: EncounterBody): Promise<Encounter> {
    const act = await this.actor()
    const patient = this.projection.patients.get(patientId)
    const id = randomId()
    const fullBody: EncounterBody = { ...body, mode: body.mode ?? patient?.mode ?? 'go' }
    const enc: Encounter = { id, patientId, episodeId: body.episodeId, body: fullBody, status: 'draft', author: act, recordedAt: nowIso() }
    await this.events.append({ aggregateType: 'encounter', aggregateId: id, eventType: 'encounter.created', payload: enc, actor: act })
    await this.audit.record('encounter.created', `encounter:${id}`, act, { mode: fullBody.mode })
    await this.rebuild()
    return enc
  }

  async updateEncounterDraft(encounterId: string, body: EncounterBody): Promise<void> {
    const act = await this.actor()
    const existing = this.projection.encounters.get(encounterId)
    if (!existing) throw new Error('Evolução não encontrada')
    if (existing.status === 'finalized') throw new Error('Evolução lacrada é imutável — use adendo/errata')
    const patient = this.projection.patients.get(existing.patientId)
    const enc: Encounter = { ...existing, body: { ...body, mode: body.mode ?? patient?.mode ?? 'go' }, recordedAt: existing.recordedAt }
    await this.events.append({ aggregateType: 'encounter', aggregateId: encounterId, eventType: 'encounter.updated', payload: enc, actor: act })
    await this.audit.record('encounter.draft_saved', `encounter:${encounterId}`, act)
    await this.rebuild()
  }

  async finalizeEncounter(encounterId: string): Promise<void> {
    const act = await this.actor()
    const enc = this.projection.encounters.get(encounterId)
    if (!enc) throw new Error('Evolução não encontrada')
    if (!enc.recordedAt || !enc.author) throw new Error('Data/hora e autor são obrigatórios (Res. CFM 1.638/2002)')
    await this.events.append({
      aggregateType: 'encounter',
      aggregateId: encounterId,
      eventType: 'encounter.finalized',
      payload: { id: encounterId, finalizedAt: nowIso() },
      actor: act,
    })
    await this.audit.record('encounter.finalized', `encounter:${encounterId}`, act)
    await this.rebuild()
  }

  async addAddendum(patientId: string, targetEncounterId: string, note: string): Promise<void> {
    const act = await this.actor()
    const id = randomId()
    const addendum: Addendum = { id, patientId, targetEncounterId, note, author: act, recordedAt: nowIso() }
    await this.events.append({ aggregateType: 'encounter', aggregateId: id, eventType: 'encounter.addendum', payload: addendum, actor: act })
    await this.audit.record('encounter.addendum', `encounter:${targetEncounterId}`, act)
    await this.rebuild()
  }

  // ---------- Documentos ----------

  async createDocument(patientId: string, body: DocumentBody): Promise<MedicalDocument> {
    const act = await this.actor()
    const id = randomId()
    const doc: MedicalDocument = { id, patientId, body, status: 'draft', author: act, recordedAt: nowIso() }
    await this.events.append({ aggregateType: 'document', aggregateId: id, eventType: 'document.created', payload: doc, actor: act })
    await this.audit.record('document.created', `document:${id}`, act)
    await this.rebuild()
    return doc
  }

  async signDocument(documentId: string): Promise<MedicalDocument> {
    const act = await this.actor()
    const doc = this.projection.documents.get(documentId)
    const patient = doc ? this.projection.patients.get(doc.patientId) : undefined
    const profile = this.projection.profile
    if (!doc || !patient || !profile) throw new Error('Documento, paciente ou perfil ausente')

    const input: DocumentRenderInput = { doc, patient, profile }
    const pdfBytes = generateDocumentPdf(input)
    const signInfo = await this.signProvider.sign(pdfBytes, act)

    // Armazena o PDF assinado (cifrado) para preservação por 20 anos.
    const signedPdfId = `signedpdf:${documentId}`
    const { data, iv } = await this.cipher.encryptBytes(pdfBytes)
    await storage.put('attachments', signedPdfId, { id: signedPdfId, data, iv, mimeType: 'application/pdf' } as AttachmentBlobRecord)

    await this.events.append({
      aggregateType: 'document',
      aggregateId: documentId,
      eventType: 'document.signed',
      payload: { id: documentId, signedAt: nowIso(), signInfo, status: 'signed', signedPdfId },
      actor: act,
    })
    await this.audit.record('document.signed', `document:${documentId}`, act, { provider: signInfo.provider, real: signInfo.real })
    await this.rebuild()
    const signed = this.projection.documents.get(documentId)
    if (!signed) throw new Error('Falha ao assinar documento')
    return signed
  }

  configureSigning(config: RemoteSignConfig | null): void {
    this.signProvider = createSignProvider(config)
  }

  // ---------- Anexos ----------

  async addAttachment(
    patientId: string,
    episodeId: string | undefined,
    type: AttachmentType,
    examDate: string | undefined,
    file: File,
  ): Promise<Attachment> {
    const act = await this.actor()
    const id = randomId()
    const buf = new Uint8Array(await file.arrayBuffer())
    const { data, iv } = await this.cipher.encryptBytes(buf)
    await storage.put('attachments', id, { id, data, iv, mimeType: file.type || 'application/octet-stream' } as AttachmentBlobRecord)

    const att: Attachment = {
      id, patientId, episodeId, type, examDate, fileName: file.name, mimeType: file.type, sizeBytes: file.size,
      recordedAt: nowIso(), actor: act,
    }
    await this.events.append({ aggregateType: 'attachment', aggregateId: id, eventType: 'attachment.added', payload: att, actor: act })
    await this.audit.record('attachment.added', `attachment:${id}`, act)
    await this.rebuild()
    return att
  }

  async getAttachmentBlob(id: string): Promise<{ data: Uint8Array; mimeType: string }> {
    const rec = await storage.get<AttachmentBlobRecord>('attachments', id)
    if (!rec) throw new Error('Anexo não encontrado')
    const data = await this.cipher.decryptBytes(rec.data, rec.iv)
    await this.audit.record('read.attachment', `attachment:${id}`, await this.actor())
    return { data, mimeType: rec.mimeType }
  }

  async getSignedPdf(documentId: string): Promise<Uint8Array> {
    const rec = await storage.get<AttachmentBlobRecord>('attachments', `signedpdf:${documentId}`)
    if (!rec) throw new Error('PDF assinado não encontrado')
    return this.cipher.decryptBytes(rec.data, rec.iv)
  }

  // ---------- Cópia ao paciente (LGPD) ----------

  async exportPatientCopy(patientId: string): Promise<string> {
    const patient = this.projection.patients.get(patientId)
    if (!patient) throw new Error('Paciente não encontrada')
    const payload = {
      format: 'pep-go-patient-copy',
      exportedAt: nowIso(),
      patient,
      episodes: [...this.projection.episodes.values()].filter((e) => e.patientId === patientId),
      encounters: [...this.projection.encounters.values()].filter((e) => e.patientId === patientId),
      addendums: [...this.projection.addendums.values()].filter((a) => a.patientId === patientId),
      documents: [...this.projection.documents.values()].filter((d) => d.patientId === patientId),
      attachments: [...this.projection.attachments.values()].filter((a) => a.patientId === patientId),
    }
    await this.audit.record('export.copy', `patient:${patientId}`, await this.actor(), { scope: 'full' })
    this.auditEntries = await this.audit.all()
    this.notify()
    return JSON.stringify(payload, null, 2)
  }

  async exportPatientCopyPdf(patientId: string): Promise<Uint8Array> {
    const patient = this.projection.patients.get(patientId)
    if (!patient) throw new Error('Paciente não encontrada')
    const profile = this.projection.profile
    if (!profile) throw new Error('Perfil não configurado')
    const input: PatientCopyInput = {
      patient,
      profile,
      episodes: [...this.projection.episodes.values()].filter((e) => e.patientId === patientId),
      encounters: [...this.projection.encounters.values()].filter((e) => e.patientId === patientId),
      addendums: [...this.projection.addendums.values()].filter((a) => a.patientId === patientId),
      documents: [...this.projection.documents.values()].filter((d) => d.patientId === patientId),
      attachments: [...this.projection.attachments.values()].filter((a) => a.patientId === patientId),
    }
    await this.audit.record('export.copy', `patient:${patientId}`, await this.actor(), { scope: 'full' })
    this.auditEntries = await this.audit.all()
    this.notify()
    return generatePatientCopyPdf(input)
  }

  // ---------- Backup ----------

  async exportBackupFile(): Promise<BackupFile> {
    const backup = await exportBackup(storage)
    await this.audit.record('backup.export', 'system', await this.actor())
    return backup
  }

  async importBackupFile(file: BackupFile): Promise<void> {
    await importBackup(storage, file)
    await this.rebuild()
  }

  async verifyChains(): Promise<{ events: boolean; audit: boolean }> {
    const ev = await this.events.verifyChain()
    const au = await this.audit.verifyChain()
    this._chainValid = ev.valid && au.valid
    this.notify()
    return { events: ev.valid, audit: au.valid }
  }

  // ---------- Busca ----------

  searchPatients(q: string, mode?: Mode): Patient[] {
    const term = q.trim().toLowerCase()
    const byMode = mode ? this.snapshot.patients.filter((p) => p.mode === mode) : this.snapshot.patients
    if (!term) return byMode
    return byMode.filter(
      (p) =>
        p.legal.name.toLowerCase().includes(term) ||
        p.legal.cpf.replace(/\D/g, '').includes(term.replace(/\D/g, '')),
    )
  }
}

function emptyProjection(): Projection {
  return {
    patients: new Map(),
    episodes: new Map(),
    encounters: new Map(),
    addendums: new Map(),
    documents: new Map(),
    attachments: new Map(),
    profile: null,
  }
}

export const pepStore = new PepStore()

export function documentTextFor(doc: MedicalDocument, patient: Patient, profile: DoctorProfile): string {
  return buildDocumentText({ doc, patient, profile })
}
