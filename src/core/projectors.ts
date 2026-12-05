// Projeções (somente leitura, reconstruíveis por replay) — spec 03 §2.3.
// Derivam o estado atual do event log. Nunca são fonte de verdade.

import type {
  Actor, Attachment, DoctorProfile, Encounter, EventRecord, GestationalEpisode,
  MedicalDocument, Patient,
} from '../types'

export interface Addendum {
  id: string
  patientId: string
  targetEncounterId: string
  note: string
  author: Actor
  recordedAt: string
}

export interface DecryptedEvent extends EventRecord {
  payload: Record<string, unknown>
}

export interface Projection {
  patients: Map<string, Patient>
  episodes: Map<string, GestationalEpisode>
  encounters: Map<string, Encounter>
  addendums: Map<string, Addendum>
  documents: Map<string, MedicalDocument>
  attachments: Map<string, Attachment>
  profile: DoctorProfile | null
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

export function projectEvents(events: DecryptedEvent[]): Projection {
  const proj = emptyProjection()
  const sorted = [...events].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.seq - b.seq)

  for (const ev of sorted) {
    const p = ev.payload
    switch (ev.eventType) {
      case 'patient.created':
      case 'patient.updated': {
        const patient = p as unknown as Patient
        const existing = proj.patients.get(patient.id)
        proj.patients.set(patient.id, {
          ...(existing ?? ({} as Patient)),
          ...patient,
          mode: patient.mode ?? existing?.mode ?? 'go', // default retroativo (v1 era GO)
          legal: { ...(existing?.legal ?? {}), ...patient.legal },
          go: { ...(existing?.go ?? {}), ...patient.go },
          geral: {
            comorbidities: patient.geral?.comorbidities ?? existing?.geral?.comorbidities ?? [],
            medications: patient.geral?.medications ?? existing?.geral?.medications ?? [],
            allergies: patient.geral?.allergies ?? existing?.geral?.allergies ?? [],
            familyHistory: patient.geral?.familyHistory ?? existing?.geral?.familyHistory ?? [],
            habits: patient.geral?.habits ?? existing?.geral?.habits ?? [],
            vaccinations: patient.geral?.vaccinations ?? existing?.geral?.vaccinations ?? [],
          },
          priorObstetrics: patient.priorObstetrics ?? existing?.priorObstetrics ?? [],
        })
        break
      }
      case 'episode.created': {
        const ep = p as unknown as GestationalEpisode
        proj.episodes.set(ep.id, ep)
        break
      }
      case 'episode.corrected': {
        const { id, correctedDum, correctionNote, correctionBy, correctionAt } = p as Record<string, string>
        const ep = proj.episodes.get(id)
        if (ep) proj.episodes.set(id, { ...ep, correctedDum, correctionNote, correctionBy, correctionAt, reference: 'usg' })
        break
      }
      case 'episode.closed': {
        const { id, closedAt, delivery } = p as { id: string; closedAt: string; delivery: GestationalEpisode['delivery'] }
        const ep = proj.episodes.get(id)
        if (ep) proj.episodes.set(id, { ...ep, closed: true, closedAt, delivery })
        break
      }
      case 'encounter.created': {
        const enc = p as unknown as Encounter
        proj.encounters.set(enc.id, { ...enc, body: { ...enc.body, mode: enc.body.mode ?? 'go' } })
        break
      }
      case 'encounter.updated': {
        const enc = p as unknown as Encounter
        proj.encounters.set(enc.id, { ...enc, body: { ...enc.body, mode: enc.body.mode ?? 'go' } }) // rascunho: mantém o estado mais recente
        break
      }
      case 'encounter.finalized': {
        const { id, finalizedAt } = p as { id: string; finalizedAt: string }
        const enc = proj.encounters.get(id)
        if (enc) proj.encounters.set(id, { ...enc, status: 'finalized', finalizedAt })
        break
      }
      case 'encounter.addendum': {
        const a = p as unknown as Addendum
        proj.addendums.set(a.id, a)
        break
      }
      case 'document.created': {
        const doc = p as unknown as MedicalDocument
        proj.documents.set(doc.id, doc)
        break
      }
      case 'document.signed': {
        const { id, signedAt, signInfo, status } = p as {
          id: string; signedAt: string; signInfo: MedicalDocument['signInfo']; status: MedicalDocument['status']
        }
        const doc = proj.documents.get(id)
        if (doc) proj.documents.set(id, { ...doc, signedAt, signInfo, status })
        break
      }
      case 'attachment.added': {
        const att = p as unknown as Attachment
        proj.attachments.set(att.id, att)
        break
      }
      case 'profile.updated': {
        proj.profile = p as unknown as DoctorProfile
        break
      }
      default:
        break
    }
  }

  return proj
}
